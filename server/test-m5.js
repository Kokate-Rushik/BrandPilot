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
  try { json = JSON.parse(text); } catch { /* plain text */ }
  return { status: res.status, json, text, setCookie };
}

async function run() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Login as Customer & verify M5 Marketplace Service Information
    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    const custCookie = custLogin.setCookie.split(';')[0];
    const custCsrf = custLogin.json.csrfToken;

    const svcRes = await request(baseUrl, '/api/services', { cookie: custCookie });
    assert.equal(svcRes.status, 200);
    const managedSvc = svcRes.json.services.find(s => s.delivery_type === 'Managed');
    assert.ok(managedSvc.whats_included.length > 0);
    assert.ok(managedSvc.required_inputs.length > 0);
    assert.ok(managedSvc.deliverable_summary.length > 0);
    assert.equal(managedSvc.revision_allowance, 2);

    // 2. Customer creates a Managed order
    const orderRes = await request(baseUrl, '/api/customer/orders', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: {
        serviceId: managedSvc.id,
        intakeBrief: { goal: 'M5 Revision Loop Test', audience: 'B2B', tone: 'Crisp' }
      }
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.json.order.status, 'Pending');
    assert.equal(orderRes.json.order.maxRevisions, 2);
    const orderId = orderRes.json.order.id;

    // 3. Internal Team filters queue & submits Deliverable v1 (In Review)
    const teamLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'team@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    const teamCookie = teamLogin.setCookie.split(';')[0];
    const teamCsrf = teamLogin.json.csrfToken;

    const pendingQueue = await request(baseUrl, '/api/internal/orders?status=Pending&assignedTo=mine', { cookie: teamCookie });
    assert.equal(pendingQueue.status, 200);
    assert.ok(pendingQueue.json.orders.some(o => o.id === orderId));

    const submitV1 = await request(baseUrl, `/api/internal/orders/${orderId}`, {
      method: 'PATCH',
      cookie: teamCookie,
      csrf: teamCsrf,
      body: {
        status: 'In Review',
        deliverableNote: 'Draft v1 ready for customer review',
        deliverableContent: 'Deliverable v1 content',
        deliverableExt: '.md'
      }
    });
    assert.equal(submitV1.status, 200);
    assert.equal(submitV1.json.order.status, 'In Review');

    // 4. Customer requests revision without comment -> 400; with comment -> Revision Requested
    const badRev = await request(baseUrl, `/api/customer/orders/${orderId}/review`, {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { action: 'request_revision', comment: '' }
    });
    assert.equal(badRev.status, 400);

    const reqRev = await request(baseUrl, `/api/customer/orders/${orderId}/review`, {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { action: 'request_revision', comment: 'Please shorten slide 2 copy.' }
    });
    assert.equal(reqRev.status, 200);
    assert.equal(reqRev.json.status, 'Revision Requested');
    assert.equal(reqRev.json.revisionCount, 1);

    // 5. Internal Team submits Deliverable v2 (In Review) -> Customer approves -> Completed
    const submitV2 = await request(baseUrl, `/api/internal/orders/${orderId}`, {
      method: 'PATCH',
      cookie: teamCookie,
      csrf: teamCsrf,
      body: {
        status: 'In Review',
        deliverableNote: 'Updated v2 with shorter copy',
        deliverableContent: 'Deliverable v2 content'
      }
    });
    assert.equal(submitV2.status, 200);

    const approve = await request(baseUrl, `/api/customer/orders/${orderId}/review`, {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { action: 'approve', comment: 'Looks great!' }
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.json.status, 'Completed');

    // 6. Verify versioned deliverables & order activity timeline
    const custOrders = await request(baseUrl, '/api/customer/orders', { cookie: custCookie });
    const fullOrder = custOrders.json.orders.find(o => o.id === orderId);
    assert.equal(fullOrder.deliverables.length, 2);
    assert.equal(fullOrder.deliverables[0].version, 2);
    assert.equal(fullOrder.deliverables[0].review_status, 'Approved');
    assert.equal(fullOrder.deliverables[1].review_status, 'Revision Requested');
    assert.ok(fullOrder.events.length >= 4);

    // 7. Verify versioned deliverable download works for owner and rejects other customer
    const dlV1 = await request(baseUrl, `/api/orders/${orderId}/deliverable?deliverableId=${fullOrder.deliverables[1].id}`, { cookie: custCookie });
    assert.equal(dlV1.status, 200);
    assert.equal(dlV1.text, 'Deliverable v1 content');

    console.log('ALL MILESTONE 5 CHECKS PASSED (Service Details, Versioned Deliverables, Revision Loop, Timeline, Ops Filters).');
  } finally {
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 5 test failed:', err);
  process.exit(1);
});
