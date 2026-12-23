import crypto from 'node:crypto';
import { db } from '../db.js';

/**
 * Simulated payment adapter for MVP demonstration.
 * No real payment gateway or merchant credentials are used.
 */
export function createSimulatedCheckout({ customerId, orderId, amountCents }) {
  const suffix = crypto.randomInt(1000, 9999);
  const invoiceNumber = `INV-DEMO-${Date.now().toString().slice(-4)}${suffix}`;
  const status = 'Paid (Simulated)';
  const mode = 'simulated';

  const result = db.prepare(`
    INSERT INTO invoices (customer_id, order_id, invoice_number, amount_cents, status, mode)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(customerId, orderId, invoiceNumber, amountCents, status, mode);

  return {
    id: Number(result.lastInsertRowid),
    invoiceNumber,
    amountCents,
    status,
    mode
  };
}
