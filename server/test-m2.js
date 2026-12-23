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
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, setCookie };
}

async function run() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Login as Business Customer
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(login.status, 200);
    const cookie = login.setCookie.split(';')[0];
    const csrf = login.json.csrfToken;

    // 2. Fetch Overview & Services
    const ovBefore = await request(baseUrl, '/api/customer/overview', { cookie });
    assert.equal(ovBefore.status, 200);

    const svcRes = await request(baseUrl, '/api/services', { cookie });
    assert.equal(svcRes.status, 200);
    assert.ok(svcRes.json.services.length >= 3);
    const managedSvc = svcRes.json.services.find(s => s.delivery_type === 'Managed');
    assert.ok(managedSvc);

    // 3. Update Business Profile
    const profRes = await request(baseUrl, '/api/customer/profile', {
      method: 'PATCH',
      cookie,
      csrf,
      body: { displayName: 'Maya Lin', businessName: 'Acme Roasters Demo Co.' }
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.json.profile.businessName, 'Acme Roasters Demo Co.');

    // 4. Create Service Order + Intake Brief -> Simulated Invoice
    const orderRes = await request(baseUrl, '/api/customer/orders', {
      method: 'POST',
      cookie,
      csrf,
      body: {
        serviceId: managedSvc.id,
        intakeBrief: {
          goal: 'Q2 Cold Brew Launch',
          audience: 'Urban commuters 22-40',
          tone: 'Energetic and crisp'
        }
      }
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.json.order.deliveryType, 'Managed');
    assert.equal(orderRes.json.invoice.status, 'Paid (Simulated)');
    assert.equal(orderRes.json.invoice.mode, 'simulated');

    // 5. Verify Order & Invoice appear in lists and Overview spend increased
    const ordersList = await request(baseUrl, '/api/customer/orders', { cookie });
    assert.equal(ordersList.status, 200);
    assert.ok(ordersList.json.orders.some(o => o.id === orderRes.json.order.id));

    const invList = await request(baseUrl, '/api/customer/invoices', { cookie });
    assert.equal(invList.status, 200);
    assert.ok(invList.json.invoices.some(i => i.invoice_number === orderRes.json.invoice.invoiceNumber));

    const ovAfter = await request(baseUrl, '/api/customer/overview', { cookie });
    assert.equal(ovAfter.json.kpis.totalSpendCents, ovBefore.json.kpis.totalSpendCents + managedSvc.price_cents);

    console.log('ALL MILESTONE 2 CHECKS PASSED (Overview, Profile, Marketplace Order, Simulated Invoice).');
  } finally {
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 2 test failed:', err);
  process.exit(1);
});
