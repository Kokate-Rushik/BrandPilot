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
    // 1. Health & Brand Config
    const health = await request(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);

    const brand = await request(baseUrl, '/api/brand');
    assert.equal(brand.status, 200);
    assert.equal(brand.json.appName, 'BrandPilot');
    assert.equal(brand.json.primaryColor, '#A6533D');

    // 2. Unauthenticated check
    const unauth = await request(baseUrl, '/api/auth/me');
    assert.equal(unauth.status, 401);

    // 3. Login as Business Customer
    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(custLogin.status, 200);
    assert.equal(custLogin.json.user.role, 'business_customer');
    assert.ok(custLogin.setCookie && custLogin.setCookie.includes('HttpOnly'));
    const custCookie = custLogin.setCookie.split(';')[0];
    const custCsrf = custLogin.json.csrfToken;

    // 4. RBAC Enforcement for Business Customer
    assert.equal((await request(baseUrl, '/api/customer/summary', { cookie: custCookie })).status, 200);
    assert.equal((await request(baseUrl, '/api/internal/queue-preview', { cookie: custCookie })).status, 403);
    assert.equal((await request(baseUrl, '/api/admin/settings-preview', { cookie: custCookie })).status, 403);

    // 5. CSRF Enforcement on Logout
    const badLogout = await request(baseUrl, '/api/auth/logout', { method: 'POST', cookie: custCookie });
    assert.equal(badLogout.status, 403);
    const goodLogout = await request(baseUrl, '/api/auth/logout', { method: 'POST', cookie: custCookie, csrf: custCsrf });
    assert.equal(goodLogout.status, 200);

    // 6. Login as Internal Team & check RBAC
    const teamLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'team@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(teamLogin.status, 200);
    const teamCookie = teamLogin.setCookie.split(';')[0];
    assert.equal((await request(baseUrl, '/api/internal/queue-preview', { cookie: teamCookie })).status, 200);
    assert.equal((await request(baseUrl, '/api/admin/settings-preview', { cookie: teamCookie })).status, 403);

    // 7. Login as Platform Admin & check RBAC
    const adminLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.setCookie.split(';')[0];
    assert.equal((await request(baseUrl, '/api/admin/settings-preview', { cookie: adminCookie })).status, 200);

    console.log('ALL MILESTONE 1 CHECKS PASSED (DB init, brand config, session cookie, CSRF, RBAC).');
  } finally {
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 1 test failed:', err);
  process.exit(1);
});
