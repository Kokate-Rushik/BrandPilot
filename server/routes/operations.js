import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../db.js';
import { requireAuth, requireCsrf, requireRole } from '../auth.js';
import { getActiveBrandConfig } from '../brand.js';
import { isImageKitConfigured, uploadToImageKit } from '../services/imagekitService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(__dirname, '..', '..', 'uploads');

const VALID_ORDER_STATUSES = ['Pending', 'In Progress', 'In Review', 'Revision Requested', 'Completed'];
const VALID_DELIVERY_TYPES = ['Self-Service', 'Managed', 'Automated'];
const MAX_DELIVERABLE_BYTES = 64 * 1024; // 64 KB text/markdown/json limit
const ALLOWED_DELIVERABLE_EXTS = new Map([
  ['.txt', 'text/plain; charset=utf-8'],
  ['.md', 'text/markdown; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8']
]);

function resolveSafeUploadPath(filename) {
  const safeName = path.basename(String(filename || ''));
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return { safeName, resolved };
}

export function createOperationsRouter() {
  const router = express.Router();
  const allowInternal = requireRole('internal_team', 'platform_admin');
  const allowAdmin = requireRole('platform_admin');

  router.get('/internal/staff', allowInternal, (_req, res) => {
    const staff = db.prepare(`
      SELECT id, display_name, email, role
      FROM users
      WHERE role IN ('internal_team', 'platform_admin')
      ORDER BY id ASC
    `).all();
    res.json({ staff });
  });

  router.get('/internal/orders', allowInternal, (req, res) => {
    const { status, assignedTo } = req.query || {};
    const where = [];
    const params = [];

    if (status && status !== 'All') {
      where.push('o.status = ?');
      params.push(String(status));
    }
    if (assignedTo === 'unassigned') {
      where.push('o.assigned_to IS NULL');
    } else if (assignedTo === 'mine') {
      where.push('o.assigned_to = ?');
      params.push(req.user.id);
    } else if (assignedTo && assignedTo !== 'All') {
      where.push('o.assigned_to = ?');
      params.push(Number(assignedTo));
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orders = db.prepare(`
      SELECT o.id, o.customer_id, o.service_id, o.assigned_to, o.intake_brief,
             o.status, o.deliverable_note, o.deliverable_path, o.revision_count, o.max_revisions, o.created_at,
             s.title AS service_title, s.delivery_type,
             c.display_name AS customer_name, c.business_name AS customer_business, c.email AS customer_email,
             a.display_name AS assigned_name
      FROM service_orders o
      JOIN services s ON s.id = o.service_id
      JOIN users c ON c.id = o.customer_id
      LEFT JOIN users a ON a.id = o.assigned_to
      ${whereSql}
      ORDER BY o.id DESC
    `).all(...params);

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

  router.patch('/internal/orders/:id', allowInternal, requireCsrf, async (req, res) => {
    const orderId = Number(req.params.id);
    const existing = db.prepare(`
      SELECT id, customer_id, status, assigned_to, deliverable_note, deliverable_path
      FROM service_orders WHERE id = ?
    `).get(orderId);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const { status, assignedTo, deliverableNote, deliverableContent, deliverableExt } = req.body || {};
    const nextStatus = status !== undefined ? status : existing.status;
    if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: `Invalid order status. Must be one of: ${VALID_ORDER_STATUSES.join(', ')}` });
    }

    const nextAssigned = assignedTo !== undefined ? (assignedTo ? Number(assignedTo) : null) : existing.assigned_to;
    const nextNote = deliverableNote !== undefined ? String(deliverableNote).trim() : existing.deliverable_note;
    let nextPath = existing.deliverable_path;

    const hasContent = deliverableContent !== undefined && String(deliverableContent).trim() !== '';
    const maxVersionRow = db.prepare(`SELECT COALESCE(MAX(version), 0) AS v FROM order_deliverables WHERE order_id = ?`).get(orderId);
    const nextVersion = Number(maxVersionRow.v) + 1;

    if (hasContent) {
      const contentStr = String(deliverableContent);
      if (Buffer.byteLength(contentStr, 'utf8') > MAX_DELIVERABLE_BYTES) {
        return res.status(413).json({ error: `Deliverable exceeds maximum allowed size of ${MAX_DELIVERABLE_BYTES} bytes.` });
      }
      const ext = deliverableExt ? String(deliverableExt).toLowerCase() : '.txt';
      if (!ALLOWED_DELIVERABLE_EXTS.has(ext)) {
        return res.status(400).json({ error: `Unsupported deliverable file type "${ext}". Allowed: ${[...ALLOWED_DELIVERABLE_EXTS.keys()].join(', ')}` });
      }
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }

      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const target = resolveSafeUploadPath(`order-${orderId}-v${nextVersion}-deliverable${ext}`);
      if (!target) {
        return res.status(400).json({ error: 'Invalid deliverable path.' });
      }
      fs.writeFileSync(target.resolved, contentStr, 'utf8');
      nextPath = target.safeName;
    }

    let uploadedDeliverable = null;
    if (hasContent && isImageKitConfigured()) {
      try {
        const ext = deliverableExt ? String(deliverableExt).toLowerCase() : '.txt';
        const mime = (ALLOWED_DELIVERABLE_EXTS.get(ext) || 'text/plain').split(';')[0];
        uploadedDeliverable = await uploadToImageKit({
          buffer: Buffer.from(String(deliverableContent), 'utf8'),
          fileName: nextPath,
          mimeType: mime,
          purpose: 'deliverables'
        });
      } catch (err) {
        return res.status(502).json({ error: `Deliverable ImageKit upload failed: ${err.message}` });
      }
    }

    db.exec('BEGIN');
    try {
      db.prepare(`
        UPDATE service_orders
        SET status = ?, assigned_to = ?, deliverable_note = ?, deliverable_path = ?
        WHERE id = ?
      `).run(nextStatus, nextAssigned, nextNote, nextPath, orderId);

      const isSubmission = hasContent || (nextStatus === 'In Review' && existing.status !== 'In Review');
      if (isSubmission) {
        db.prepare(`
          INSERT INTO order_deliverables (
            order_id, version, submitted_by, note, file_path, deliverable_url, imagekit_file_id, review_status
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending Review')
        `).run(
          orderId,
          nextVersion,
          req.user.id,
          nextNote,
          hasContent ? nextPath : '',
          uploadedDeliverable?.url || '',
          uploadedDeliverable?.fileId || ''
        );

        if (uploadedDeliverable) {
          db.prepare(`
            INSERT INTO media_assets (
              customer_id, purpose, entity_id, storage_provider, imagekit_file_id,
              url, file_path, file_name, file_size, mime_type
            )
            VALUES (?, 'deliverables', ?, 'imagekit', ?, ?, ?, ?, ?, ?)
          `).run(
            existing.customer_id,
            orderId,
            uploadedDeliverable.fileId,
            uploadedDeliverable.url,
            uploadedDeliverable.filePath,
            uploadedDeliverable.name,
            uploadedDeliverable.size,
            uploadedDeliverable.mimeType
          );
        }

        db.prepare(`
          INSERT INTO order_events (order_id, actor_id, event_type, summary)
          VALUES (?, ?, 'deliverable_submitted', ?)
        `).run(orderId, req.user.id, `Submitted deliverable v${nextVersion}${nextNote ? `: ${nextNote}` : '.'}`);
      } else if (nextStatus !== existing.status || nextAssigned !== existing.assigned_to) {
        db.prepare(`
          INSERT INTO order_events (order_id, actor_id, event_type, summary)
          VALUES (?, ?, 'order_updated', ?)
        `).run(orderId, req.user.id, `Updated order status to ${nextStatus}.`);
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ error: 'Failed to update order.', details: err.message });
    }

    res.json({
      order: {
        id: orderId,
        status: nextStatus,
        assigned_to: nextAssigned,
        deliverable_note: nextNote,
        deliverable_path: nextPath
      }
    });
  });

  router.get('/orders/:id/deliverable', requireAuth, (req, res) => {
    const orderId = Number(req.params.id);
    const deliverableId = req.query.deliverableId ? Number(req.query.deliverableId) : null;
    const order = db.prepare(`SELECT id, customer_id, deliverable_path FROM service_orders WHERE id = ?`).get(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Deliverable file not found.' });
    }
    const isStaff = ['internal_team', 'platform_admin'].includes(req.user.role);
    if (!isStaff && order.customer_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden.' });
    }

    let filePath = order.deliverable_path;
    let deliverableUrl = '';
    if (deliverableId) {
      const deliv = db.prepare(`SELECT file_path, deliverable_url FROM order_deliverables WHERE id = ? AND order_id = ?`).get(deliverableId, orderId);
      if (!deliv || (!deliv.file_path && !deliv.deliverable_url)) {
        return res.status(404).json({ error: 'Deliverable file not found.' });
      }
      filePath = deliv.file_path;
      deliverableUrl = deliv.deliverable_url || '';
    }

    const target = filePath ? resolveSafeUploadPath(filePath) : null;
    if (target && fs.existsSync(target.resolved)) {
      const ext = path.extname(target.safeName).toLowerCase();
      const mime = ALLOWED_DELIVERABLE_EXTS.get(ext) || 'application/octet-stream';
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `attachment; filename="${target.safeName}"`);
      return res.type(mime).send(fs.readFileSync(target.resolved, 'utf8'));
    }

    if (deliverableUrl) {
      return res.redirect(deliverableUrl);
    }

    return res.status(404).json({ error: 'Deliverable file not found.' });
  });

  // Admin: Service Catalogue Management
  router.get('/admin/services', allowAdmin, (_req, res) => {
    const services = db.prepare(`SELECT * FROM services ORDER BY id ASC`).all();
    res.json({ services });
  });

  router.post('/admin/services', allowAdmin, requireCsrf, (req, res) => {
    const {
      title, category, deliveryType, description,
      whatsIncluded, requiredInputs, deliverableSummary, revisionAllowance,
      priceCents, turnaroundDays
    } = req.body || {};
    if (!title || !category || !VALID_DELIVERY_TYPES.includes(deliveryType)) {
      return res.status(400).json({ error: 'Valid title, category, and deliveryType are required.' });
    }
    const result = db.prepare(`
      INSERT INTO services (title, category, delivery_type, description, whats_included, required_inputs, deliverable_summary, revision_allowance, price_cents, turnaround_days, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      String(title).trim(),
      String(category).trim(),
      deliveryType,
      String(description || '').trim(),
      String(whatsIncluded || '').trim(),
      String(requiredInputs || '').trim(),
      String(deliverableSummary || '').trim(),
      Math.max(0, Number(revisionAllowance ?? 1)),
      Math.max(0, Number(priceCents || 0)),
      Math.max(1, Number(turnaroundDays || 3))
    );
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.patch('/admin/services/:id', allowAdmin, requireCsrf, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM services WHERE id = ?`).get(id);
    if (!existing) return res.status(404).json({ error: 'Service not found.' });

    const { priceCents, isActive, description, whatsIncluded, requiredInputs, deliverableSummary, revisionAllowance } = req.body || {};
    db.prepare(`
      UPDATE services
      SET price_cents = ?, is_active = ?, description = ?,
          whats_included = ?, required_inputs = ?, deliverable_summary = ?, revision_allowance = ?
      WHERE id = ?
    `).run(
      priceCents !== undefined ? Math.max(0, Number(priceCents)) : existing.price_cents,
      isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active,
      description !== undefined ? String(description).trim() : existing.description,
      whatsIncluded !== undefined ? String(whatsIncluded).trim() : existing.whats_included,
      requiredInputs !== undefined ? String(requiredInputs).trim() : existing.required_inputs,
      deliverableSummary !== undefined ? String(deliverableSummary).trim() : existing.deliverable_summary,
      revisionAllowance !== undefined ? Math.max(0, Number(revisionAllowance)) : existing.revision_allowance,
      id
    );
    res.json({ ok: true });
  });

  // Admin: Centralized White-Label Branding Configuration
  router.patch('/admin/brand', allowAdmin, requireCsrf, (req, res) => {
    const current = getActiveBrandConfig();
    const { appName, tagline, primaryColor, logoPath, supportEmail } = req.body || {};
    const next = {
      appName: appName ? String(appName).trim() : current.appName,
      tagline: tagline ? String(tagline).trim() : current.tagline,
      primaryColor: primaryColor ? String(primaryColor).trim() : current.primaryColor,
      logoPath: logoPath ? String(logoPath).trim() : current.logoPath,
      supportEmail: supportEmail ? String(supportEmail).trim() : current.supportEmail
    };

    db.prepare(`
      UPDATE brand_settings
      SET app_name = ?, tagline = ?, primary_color = ?, logo_path = ?, support_email = ?, updated_at = datetime('now')
      WHERE id = 1
    `).run(next.appName, next.tagline, next.primaryColor, next.logoPath, next.supportEmail);

    res.json({ brand: next });
  });

  return router;
}
