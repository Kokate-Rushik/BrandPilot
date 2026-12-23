import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { requireAuth, requireCsrf, requireRole } from '../auth.js';
import { createSimulatedCheckout } from '../services/paymentAdapter.js';

export function createCustomerRouter() {
  const router = express.Router();

  // Services catalogue is readable by any authenticated user
  router.get('/services', requireAuth, (_req, res) => {
    const services = db.prepare(`
      SELECT id, title, category, delivery_type, description,
             whats_included, required_inputs, deliverable_summary, revision_allowance,
             price_cents, turnaround_days
      FROM services
      WHERE is_active = 1
      ORDER BY id ASC
    `).all();
    res.json({ services });
  });

  // Customer-scoped routes (also accessible to platform_admin for demo inspection)
  const allowCustomer = requireRole('business_customer', 'platform_admin');

  router.get('/customer/overview', allowCustomer, (req, res) => {
    const uid = req.user.id;
    const activeCampaigns = db.prepare(`SELECT COUNT(*) AS c FROM campaigns WHERE customer_id = ?`).get(uid).c;
    const openOrders = db.prepare(`SELECT COUNT(*) AS c FROM service_orders WHERE customer_id = ? AND status NOT IN ('Completed')`).get(uid).c;
    const totalSpendCents = db.prepare(`SELECT COALESCE(SUM(amount_cents), 0) AS s FROM invoices WHERE customer_id = ?`).get(uid).s;
    const connectedAccounts = db.prepare(`SELECT COUNT(*) AS c FROM social_accounts WHERE customer_id = ?`).get(uid).c;

    const recentOrders = db.prepare(`
      SELECT o.id, s.title AS title, o.status, o.created_at, 'order' AS kind
      FROM service_orders o
      JOIN services s ON s.id = o.service_id
      WHERE o.customer_id = ?
      ORDER BY o.id DESC LIMIT 5
    `).all(uid);

    const recentInvoices = db.prepare(`
      SELECT id, invoice_number AS title, status, created_at, 'invoice' AS kind
      FROM invoices
      WHERE customer_id = ?
      ORDER BY id DESC LIMIT 5
    `).all(uid);

    const activity = [...recentOrders, ...recentInvoices]
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
      .slice(0, 6);

    res.json({
      kpis: { activeCampaigns, openOrders, totalSpendCents, connectedAccounts },
      activity
    });
  });

  router.get('/customer/profile', allowCustomer, (req, res) => {
    res.json({ profile: req.user });
  });

  router.patch('/customer/profile', allowCustomer, requireCsrf, (req, res) => {
    const { displayName, businessName } = req.body || {};
    if (!displayName || !String(displayName).trim()) {
      return res.status(400).json({ error: 'Display name is required.' });
    }
    const cleanDisplay = String(displayName).trim();
    const cleanBiz = String(businessName || '').trim();

    db.prepare(`UPDATE users SET display_name = ?, business_name = ? WHERE id = ?`)
      .run(cleanDisplay, cleanBiz, req.user.id);

    res.json({
      profile: {
        ...req.user,
        displayName: cleanDisplay,
        businessName: cleanBiz
      }
    });
  });

  router.post('/customer/account/password', allowCustomer, requireCsrf, (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    const row = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.user.id);
    if (!row || !bcrypt.compareSync(String(currentPassword), row.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const nextHash = bcrypt.hashSync(String(newPassword), 10);
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(nextHash, req.user.id);
    res.json({ ok: true });
  });

  router.get('/customer/orders', allowCustomer, (req, res) => {
    const orders = db.prepare(`
      SELECT o.id, o.service_id, s.title AS service_title, s.delivery_type, s.price_cents,
             o.intake_brief, o.status, o.deliverable_note, o.deliverable_path,
             o.revision_count, o.max_revisions, o.created_at
      FROM service_orders o
      JOIN services s ON s.id = o.service_id
      WHERE o.customer_id = ?
      ORDER BY o.id DESC
    `).all(req.user.id);

    const delivStmt = db.prepare(`
      SELECT d.id, d.version, d.note, d.file_path, d.review_status, d.review_comment, d.created_at, d.reviewed_at,
             u.display_name AS submitted_by_name
      FROM order_deliverables d
      LEFT JOIN users u ON u.id = d.submitted_by
      WHERE d.order_id = ?
      ORDER BY d.version DESC
    `);
    const eventStmt = db.prepare(`
      SELECT e.id, e.event_type, e.summary, e.created_at, u.display_name AS actor_name
      FROM order_events e
      LEFT JOIN users u ON u.id = e.actor_id
      WHERE e.order_id = ?
      ORDER BY e.id DESC
    `);

    const enriched = orders.map(o => ({
      ...o,
      deliverables: delivStmt.all(o.id),
      events: eventStmt.all(o.id)
    }));
    res.json({ orders: enriched });
  });

  router.post('/customer/orders', allowCustomer, requireCsrf, (req, res) => {
    const { serviceId, intakeBrief } = req.body || {};
    const service = db.prepare(`
      SELECT id, title, price_cents, delivery_type, revision_allowance
      FROM services WHERE id = ? AND is_active = 1
    `).get(Number(serviceId));
    if (!service) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    if (!intakeBrief || !String(intakeBrief.goal || '').trim()) {
      return res.status(400).json({ error: 'Intake brief must include a campaign/service goal.' });
    }

    const briefJson = JSON.stringify({
      goal: String(intakeBrief.goal).trim(),
      audience: String(intakeBrief.audience || '').trim(),
      tone: String(intakeBrief.tone || '').trim(),
      notes: String(intakeBrief.notes || '').trim()
    });

    const teamUser = service.delivery_type === 'Managed'
      ? db.prepare(`SELECT id FROM users WHERE role = 'internal_team' ORDER BY id ASC LIMIT 1`).get()
      : null;

    const initialStatus = service.delivery_type === 'Self-Service' ? 'Completed' : 'Pending';

    db.exec('BEGIN');
    try {
      const orderRes = db.prepare(`
        INSERT INTO service_orders (customer_id, service_id, assigned_to, intake_brief, status, max_revisions)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        req.user.id,
        service.id,
        teamUser ? teamUser.id : null,
        briefJson,
        initialStatus,
        Number(service.revision_allowance ?? 1)
      );

      const orderId = Number(orderRes.lastInsertRowid);
      db.prepare(`
        INSERT INTO order_events (order_id, actor_id, event_type, summary)
        VALUES (?, ?, 'order_created', ?)
      `).run(orderId, req.user.id, `Order created (${service.delivery_type}) with intake brief.`);

      const invoice = createSimulatedCheckout({
        customerId: req.user.id,
        orderId,
        amountCents: service.price_cents
      });

      db.exec('COMMIT');

      res.status(201).json({
        order: {
          id: orderId,
          serviceId: service.id,
          serviceTitle: service.title,
          deliveryType: service.delivery_type,
          status: initialStatus,
          maxRevisions: Number(service.revision_allowance ?? 1)
        },
        invoice
      });
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to create order and simulated invoice.', details: err.message });
    }
  });

  router.post('/customer/orders/:id/review', allowCustomer, requireCsrf, (req, res) => {
    const orderId = Number(req.params.id);
    const { action, comment } = req.body || {};
    if (!['approve', 'request_revision'].includes(action)) {
      return res.status(400).json({ error: 'Action must be "approve" or "request_revision".' });
    }

    const order = db.prepare(`
      SELECT id, customer_id, status, revision_count, max_revisions
      FROM service_orders WHERE id = ?
    `).get(orderId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (order.customer_id !== req.user.id && req.user.role !== 'platform_admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    if (order.status !== 'In Review') {
      return res.status(400).json({ error: 'Only orders currently In Review can be approved or sent for revision.' });
    }

    const latestDeliv = db.prepare(`
      SELECT id, version FROM order_deliverables WHERE order_id = ? ORDER BY version DESC LIMIT 1
    `).get(orderId);

    if (action === 'approve') {
      db.exec('BEGIN');
      try {
        if (latestDeliv) {
          db.prepare(`
            UPDATE order_deliverables
            SET review_status = 'Approved', review_comment = ?, reviewed_at = datetime('now')
            WHERE id = ?
          `).run(String(comment || '').trim(), latestDeliv.id);
        }
        db.prepare(`UPDATE service_orders SET status = 'Completed' WHERE id = ?`).run(orderId);
        db.prepare(`
          INSERT INTO order_events (order_id, actor_id, event_type, summary)
          VALUES (?, ?, 'deliverable_approved', ?)
        `).run(orderId, req.user.id, `Customer approved deliverable${latestDeliv ? ` v${latestDeliv.version}` : ''}. Order marked Completed.`);
        db.exec('COMMIT');
        return res.json({ ok: true, status: 'Completed' });
      } catch (err) {
        db.exec('ROLLBACK');
        return res.status(500).json({ error: 'Failed to approve deliverable.', details: err.message });
      }
    }

    // request_revision
    const cleanComment = String(comment || '').trim();
    if (!cleanComment) {
      return res.status(400).json({ error: 'Revision feedback comment is required.' });
    }
    if (order.revision_count >= order.max_revisions) {
      return res.status(400).json({ error: `Revision allowance exhausted (${order.revision_count}/${order.max_revisions}).` });
    }

    db.exec('BEGIN');
    try {
      if (latestDeliv) {
        db.prepare(`
          UPDATE order_deliverables
          SET review_status = 'Revision Requested', review_comment = ?, reviewed_at = datetime('now')
          WHERE id = ?
        `).run(cleanComment, latestDeliv.id);
      }
      const nextRev = order.revision_count + 1;
      db.prepare(`
        UPDATE service_orders SET status = 'Revision Requested', revision_count = ? WHERE id = ?
      `).run(nextRev, orderId);
      db.prepare(`
        INSERT INTO order_events (order_id, actor_id, event_type, summary)
        VALUES (?, ?, 'revision_requested', ?)
      `).run(orderId, req.user.id, `Revision #${nextRev} requested: ${cleanComment}`);
      db.exec('COMMIT');
      return res.json({ ok: true, status: 'Revision Requested', revisionCount: nextRev });
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ error: 'Failed to request revision.', details: err.message });
    }
  });

  router.get('/customer/invoices', allowCustomer, (req, res) => {
    const invoices = db.prepare(`
      SELECT i.id, i.order_id, i.invoice_number, i.amount_cents, i.status, i.mode, i.created_at,
             s.title AS service_title
      FROM invoices i
      LEFT JOIN service_orders o ON o.id = i.order_id
      LEFT JOIN services s ON s.id = o.service_id
      WHERE i.customer_id = ?
      ORDER BY i.id DESC
    `).all(req.user.id);
    res.json({ invoices });
  });

  return router;
}
