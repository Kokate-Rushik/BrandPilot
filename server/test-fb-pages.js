import { cleanupTestEnv } from './test-env.js';
import assert from 'node:assert/strict';
import http from 'node:http';
import { db } from './db.js';
import { createMetaGraphAdapter } from './services/metaGraphAdapter.js';
import { createApp } from './index.js';

async function request(baseUrl, path, { method = 'GET', body = null, cookie = '', csrf = '' } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (cookie) headers['Cookie'] = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual'
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* redirect or text */ }
  return { status: res.status, json, text, setCookie: res.headers.get('set-cookie'), location: res.headers.get('location') };
}

async function run() {
  process.env.TOKEN_ENCRYPTION_KEY = 'test-secret-key-for-fb1-unit-check';
  process.env.META_APP_ID = 'test_app_id';
  process.env.META_APP_SECRET = 'test_app_secret';
  process.env.META_CONFIG_ID = 'ig_only_config_123';
  delete process.env.META_FB_CONFIG_ID;

  const futureEpoch = Math.floor(Date.now() / 1000) + 86400 * 60;
  let syncTokenError = false;

  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('/oauth/access_token')) {
      return new Response(JSON.stringify({ access_token: 'mock_fb_user_token', expires_in: 5184000 }), { status: 200 });
    }
    if (u.includes('/debug_token')) {
      return new Response(JSON.stringify({
        data: {
          is_valid: true,
          type: 'PAGE',
          expires_at: futureEpoch,
          scopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts']
        }
      }), { status: 200 });
    }
    if (u.includes('/me/accounts')) {
      return new Response(JSON.stringify({
        data: [
          {
            id: 'page_eligible_1',
            name: 'BrandPilot Bakery',
            category: 'Bakery',
            tasks: ['ANALYZE', 'CREATE_CONTENT', 'MODERATE'],
            access_token: 'mock_page_token_eligible'
          },
          {
            id: 'page_manage_only_2',
            name: 'Read Only Page',
            category: 'Media',
            tasks: ['MANAGE', 'ANALYZE'], // Intentionally lacks CREATE_CONTENT
            access_token: 'mock_page_token_ineligible'
          }
        ]
      }), { status: 200 });
    }
    if (u.includes('/page_eligible_1/insights')) {
      if (syncTokenError) {
        return new Response(JSON.stringify({ error: { message: 'Token revoked', code: 190 } }), { status: 401 });
      }
      return new Response(JSON.stringify({
        data: [
          { name: 'page_impressions', values: [{ value: 1200 }] },
          { name: 'page_post_engagements', values: [{ value: 85 }] }
        ]
      }), { status: 200 });
    }
    if (u.includes('/me/permissions')) {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  const metaAdapter = createMetaGraphAdapter(mockFetch);
  const app = createApp({ metaAdapter });
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    const cookie = login.setCookie.split(';')[0];
    const csrf = login.json.csrfToken;

    // 1. Without META_FB_CONFIG_ID, flow=facebook uses FB_PAGE_SCOPES (and NEVER META_CONFIG_ID)
    const startClassic = await request(baseUrl, '/api/oauth/meta/start?flow=facebook', { cookie });
    assert.equal(startClassic.status, 200);
    const classicUrl = new URL(startClassic.json.authUrl);
    assert.equal(classicUrl.searchParams.get('config_id'), null);
    assert.ok(classicUrl.searchParams.get('scope').includes('pages_manage_posts'));

    // 2. With META_FB_CONFIG_ID set, flow=facebook uses META_FB_CONFIG_ID while flow=instagram keeps META_CONFIG_ID
    process.env.META_FB_CONFIG_ID = 'fb_pages_config_456';
    const startFbBiz = await request(baseUrl, '/api/oauth/meta/start?flow=facebook', { cookie });
    const fbBizUrl = new URL(startFbBiz.json.authUrl);
    assert.equal(fbBizUrl.searchParams.get('config_id'), 'fb_pages_config_456');
    assert.equal(fbBizUrl.searchParams.get('override_default_response_type'), 'true');
    assert.equal(fbBizUrl.searchParams.get('scope'), null);

    const startIg = await request(baseUrl, '/api/oauth/meta/start?flow=instagram', { cookie });
    assert.equal(new URL(startIg.json.authUrl).searchParams.get('config_id'), 'ig_only_config_123');

    // 3. Callback & Page discovery with strict CREATE_CONTENT validation
    const fbState = fbBizUrl.searchParams.get('state');
    const cb = await request(baseUrl, `/api/oauth/meta/callback?code=mock_fb_code&state=${fbState}`, { cookie });
    assert.equal(cb.status, 302);
    const selectionId = new URL(`http://localhost${cb.location}`).searchParams.get('meta_select');

    const pending = await request(baseUrl, `/api/oauth/meta/pending/${selectionId}`, { cookie });
    assert.equal(pending.status, 200);
    assert.equal(pending.text.includes('mock_page_token'), false);
    const eligible = pending.json.accounts.find(a => a.externalAccountId === 'page_eligible_1');
    const manageOnly = pending.json.accounts.find(a => a.externalAccountId === 'page_manage_only_2');
    assert.equal(eligible.canPublish, true);
    assert.equal(manageOnly.canPublish, false, 'MANAGE without CREATE_CONTENT must NOT be eligible for publishing');

    // 4. Attempting to connect Page without CREATE_CONTENT -> 400
    const badConnect = await request(baseUrl, '/api/oauth/meta/connect', {
      method: 'POST',
      cookie,
      csrf,
      body: { selectionId, selectedExternalIds: ['page_manage_only_2'] }
    });
    assert.equal(badConnect.status, 400);
    assert.ok(badConnect.json.error.includes('CREATE_CONTENT'));

    // 5. Connect eligible Page -> 201 + token_expires_at persisted
    const goodConnect = await request(baseUrl, '/api/oauth/meta/connect', {
      method: 'POST',
      cookie,
      csrf,
      body: { selectionId, selectedExternalIds: ['page_eligible_1'] }
    });
    assert.equal(goodConnect.status, 201);
    const accRes = await request(baseUrl, '/api/customer/social-accounts', { cookie });
    const savedPage = accRes.json.accounts.find(a => a.external_account_id === 'page_eligible_1');
    assert.ok(savedPage);
    assert.ok(savedPage.token_expires_at);
    assert.equal(accRes.text.includes('mock_page_token_eligible'), false);

    // 6. Revoked token (190) marks reauth_required, expired token returns 401
    syncTokenError = true;
    const syncFail = await request(baseUrl, `/api/customer/social-accounts/${savedPage.id}/sync`, {
      method: 'POST',
      cookie,
      csrf
    });
    assert.equal(syncFail.status, 502);
    assert.equal(syncFail.json.reauthRequired, true);
    assert.equal(db.prepare('SELECT token_status FROM social_accounts WHERE id = ?').get(savedPage.id).token_status, 'reauth_required');

    db.prepare(`UPDATE social_accounts SET token_expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?`).run(savedPage.id);
    const expiredSync = await request(baseUrl, `/api/customer/social-accounts/${savedPage.id}/sync`, {
      method: 'POST',
      cookie,
      csrf
    });
    assert.equal(expiredSync.status, 401);
    assert.equal(expiredSync.json.reauthRequired, true);

    console.log('ALL FACEBOOK PAGES FB-1 CHECKS PASSED (META_FB_CONFIG_ID isolation, CREATE_CONTENT validation, Token lifecycle).');
  } finally {
    delete process.env.META_APP_ID;
    delete process.env.META_APP_SECRET;
    delete process.env.META_CONFIG_ID;
    delete process.env.META_FB_CONFIG_ID;
    delete process.env.TOKEN_ENCRYPTION_KEY;
    server.close();
    cleanupTestEnv();
  }
}

run().catch(err => {
  console.error('Facebook Pages FB-1 test failed:', err);
  process.exit(1);
});
