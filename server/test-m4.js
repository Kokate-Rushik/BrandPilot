import { cleanupTestEnv } from './test-env.js';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from './index.js';

async function request(baseUrl, path, { method = 'GET', body = null, cookie = '', csrf = '' } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers['Cookie'] = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const setCookie = res.headers.get('set-cookie');
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* plain text response */ }
  return { status: res.status, json, text, setCookie };
}

async function run() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Customer orders a Managed Service
    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    const custCookie = custLogin.setCookie.split(';')[0];
    const custCsrf = custLogin.json.csrfToken;

    const svcRes = await request(baseUrl, '/api/services', { cookie: custCookie });
    const managedSvc = svcRes.json.services.find(s => s.delivery_type === 'Managed');

    const orderRes = await request(baseUrl, '/api/customer/orders', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: {
        serviceId: managedSvc.id,
        intakeBrief: { goal: 'M4 Hybrid Fulfillment Test' }
      }
    });
    assert.equal(orderRes.status, 201);
    const orderId = orderRes.json.order.id;

    // 2. Internal Team fulfills order & uploads local deliverable
    const teamLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'team@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    const teamCookie = teamLogin.setCookie.split(';')[0];
    const teamCsrf = teamLogin.json.csrfToken;

    const queue = await request(baseUrl, '/api/internal/orders', { cookie: teamCookie });
    assert.equal(queue.status, 200);
    assert.ok(queue.json.orders.some(o => o.id === orderId));

    const fulfill = await request(baseUrl, `/api/internal/orders/${orderId}`, {
      method: 'PATCH',
      cookie: teamCookie,
      csrf: teamCsrf,
      body: {
        status: 'Completed',
        deliverableNote: 'Completed social calendar & creative brief.',
        deliverableContent: 'Deliverable Summary for Order #' + orderId
      }
    });
    assert.equal(fulfill.status, 200);
    assert.equal(fulfill.json.order.status, 'Completed');

    // 2b. Deliverable file type & size validation checks
    const badExt = await request(baseUrl, `/api/internal/orders/${orderId}`, {
      method: 'PATCH',
      cookie: teamCookie,
      csrf: teamCsrf,
      body: { deliverableContent: '<script>alert(1)</script>', deliverableExt: '.html' }
    });
    assert.equal(badExt.status, 400);

    const oversized = await request(baseUrl, `/api/internal/orders/${orderId}`, {
      method: 'PATCH',
      cookie: teamCookie,
      csrf: teamCsrf,
      body: { deliverableContent: 'A'.repeat(70 * 1024), deliverableExt: '.txt' }
    });
    assert.equal(oversized.status, 413);

    // 3. Customer verifies completed status and reads deliverable file
    const custOrders = await request(baseUrl, '/api/customer/orders', { cookie: custCookie });
    const updatedOrder = custOrders.json.orders.find(o => o.id === orderId);
    assert.equal(updatedOrder.status, 'Completed');
    assert.equal(updatedOrder.deliverable_note, 'Completed social calendar & creative brief.');

    const delivFile = await request(baseUrl, `/api/orders/${orderId}/deliverable`, { cookie: custCookie });
    assert.equal(delivFile.status, 200);
    assert.ok(delivFile.text.includes('Deliverable Summary'));

    // 3b. Ownership & storage access controls on download
    const unauthDownload = await request(baseUrl, `/api/orders/${orderId}/deliverable`);
    assert.equal(unauthDownload.status, 401);

    const directStatic = await request(baseUrl, `/uploads/order-${orderId}-v1-deliverable.txt`);
    assert.equal(directStatic.status, 404);

    // Register a second customer and verify they cannot download another customer's deliverable
    const otherEmail = `other-${Date.now()}@demo.example`;
    const otherReg = await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: otherEmail, password: 'DemoUser123!', displayName: 'Other Customer' }
    });
    assert.equal(otherReg.status, 201);
    const otherCookie = otherReg.setCookie.split(';')[0];
    const forbiddenDownload = await request(baseUrl, `/api/orders/${orderId}/deliverable`, { cookie: otherCookie });
    assert.equal(forbiddenDownload.status, 403);

    // 4. Platform Admin updates white-label brand config live, then restores defaults
    const adminLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    const adminCookie = adminLogin.setCookie.split(';')[0];
    const adminCsrf = adminLogin.json.csrfToken;

    const rebrand = await request(baseUrl, '/api/admin/brand', {
      method: 'PATCH',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { appName: 'NovaAgency Portal', primaryColor: '#1E40AF' }
    });
    assert.equal(rebrand.status, 200);
    assert.equal((await request(baseUrl, '/api/brand')).json.appName, 'NovaAgency Portal');

    // Restore default BrandPilot branding
    await request(baseUrl, '/api/admin/brand', {
      method: 'PATCH',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { appName: 'BrandPilot', primaryColor: '#A6533D' }
    });

    // 5. Platform Admin creates a new service
    const newSvc = await request(baseUrl, '/api/admin/services', {
      method: 'POST',
      cookie: adminCookie,
      csrf: adminCsrf,
      body: {
        title: 'Monthly Reels Strategy',
        category: 'Video Content',
        deliveryType: 'Managed',
        description: '4 short-form video scripts per month.',
        priceCents: 19900,
        turnaroundDays: 4
      }
    });
    assert.equal(newSvc.status, 201);

    console.log('ALL MILESTONE 4 CHECKS PASSED (Hybrid Order->Fulfillment->Deliverable, White-Label Rebrand, Admin Service Management).');
  } finally {
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 4 test failed:', err);
  process.exit(1);
});
