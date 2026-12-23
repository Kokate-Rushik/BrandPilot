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
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(login.status, 200);
    const cookie = login.setCookie.split(';')[0];
    const csrf = login.json.csrfToken;

    // 1. Create Campaign
    const created = await request(baseUrl, '/api/customer/campaigns', {
      method: 'POST',
      cookie,
      csrf,
      body: {
        title: 'Autumn Espresso Promo',
        targetPlatforms: ['Instagram Business', 'LinkedIn'],
        scheduleWindow: '2026-09-01 to 2026-09-14',
        displayBudgetCents: 35000,
        deliverables: '4 carousel posts (Simulated)'
      }
    });
    assert.equal(created.status, 201);
    assert.equal(created.json.campaign.mode, 'simulated');

    // 2. Transition Status Draft -> Scheduled -> Active
    const sched = await request(baseUrl, `/api/customer/campaigns/${created.json.campaign.id}/status`, {
      method: 'PATCH',
      cookie,
      csrf,
      body: { status: 'Scheduled' }
    });
    assert.equal(sched.status, 200);
    assert.equal(sched.json.status, 'Scheduled');

    // 3. Fetch Sample Analytics
    const analytics = await request(baseUrl, `/api/customer/campaigns/${created.json.campaign.id}/analytics`, { cookie });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.json.isSample, true);
    assert.ok(analytics.json.snapshots.length === 5);
    assert.ok(analytics.json.totals.reach > 0);

    // 4. Connect Simulated Social Account & Reject Planned Platform
    const badSocial = await request(baseUrl, '/api/customer/social-accounts', {
      method: 'POST',
      cookie,
      csrf,
      body: { platform: 'TikTok', handle: '@acme_tiktok' }
    });
    assert.equal(badSocial.status, 400);

    const goodSocial = await request(baseUrl, '/api/customer/social-accounts', {
      method: 'POST',
      cookie,
      csrf,
      body: { platform: 'LinkedIn', handle: 'Acme Roasters Showcase' }
    });
    assert.equal(goodSocial.status, 201);
    assert.equal(goodSocial.json.account.status, 'Simulated Connected');

    const delSocial = await request(baseUrl, `/api/customer/social-accounts/${goodSocial.json.account.id}`, {
      method: 'DELETE',
      cookie,
      csrf
    });
    assert.equal(delSocial.status, 200);

    console.log('ALL MILESTONE 3 CHECKS PASSED (Campaigns, Lifecycle, Sample Analytics, Simulated Social Accounts).');
  } finally {
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 3 test failed:', err);
  process.exit(1);
});
