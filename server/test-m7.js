import { cleanupTestEnv } from './test-env.js';
import assert from 'node:assert/strict';
import http from 'node:http';
import { encryptToken, decryptToken } from './services/tokenCrypto.js';
import { createMetaGraphAdapter, validateLiveMediaForPlatform } from './services/metaGraphAdapter.js';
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
  const setCookie = res.headers.get('set-cookie');
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* redirect or text */ }
  return { status: res.status, json, text, setCookie, location: res.headers.get('location') };
}

async function run() {
  // 1. Unit tests: AES-256-GCM token encryption & key validation
  delete process.env.TOKEN_ENCRYPTION_KEY;
  assert.throws(() => encryptToken('secret'), /TOKEN_ENCRYPTION_KEY/);
  process.env.TOKEN_ENCRYPTION_KEY = 'short';
  assert.throws(() => encryptToken('secret'), /minimum 16 characters/);
  process.env.TOKEN_ENCRYPTION_KEY = 'test-secret-key-for-m7-unit-check';
  const cipher = encryptToken('EAAB_test_meta_token_123');
  assert.ok(!cipher.includes('EAAB_test_meta_token_123'));
  assert.equal(decryptToken(cipher), 'EAAB_test_meta_token_123');

  // 2. Unit tests: Instagram live media URL validation
  assert.ok(validateLiveMediaForPlatform('Instagram Business', 'http://localhost:3001/img.jpg'));
  assert.ok(validateLiveMediaForPlatform('Instagram Business', 'https://cdn.example.com/photo.png'));
  assert.equal(validateLiveMediaForPlatform('Instagram Business', 'https://cdn.example.com/photo.jpg'), null);

  // 3. Mocked Meta Graph Adapter supporting BOTH Unified Login (/me/assigned_instagram_accounts) & Facebook Pages (/me/accounts)
  process.env.META_APP_ID = 'test_app_id';
  process.env.META_APP_SECRET = 'test_app_secret';
  process.env.META_CONFIG_ID = 'test_unified_config_999';

  let tokenErrorNext = false;
  let fbPublishCalls = 0;
  let revokeCalls = 0;
  let sawCodeVerifier = false;
  const seenGraphVersions = new Set();
  const futureEpoch = Math.floor(Date.now() / 1000) + 86400 * 30;

  const mockFetch = async (url, options = {}) => {
    const u = String(url);
    const vMatch = u.match(/graph\.facebook\.com\/(v\d+\.\d+)\//);
    if (vMatch) seenGraphVersions.add(vMatch[1]);

    if (u.includes('/oauth/access_token')) {
      if (u.includes('code_verifier=')) sawCodeVerifier = true;
      return new Response(JSON.stringify({ access_token: 'mock_system_or_user_token', expires_in: 5184000 }), { status: 200 });
    }
    if (u.includes('/me/permissions') && options?.method === 'DELETE') {
      revokeCalls += 1;
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    if (u.includes('/debug_token')) {
      return new Response(JSON.stringify({
        data: {
          is_valid: true,
          expires_at: futureEpoch,
          granular_scopes: [
            { scope: 'instagram_business_basic' },
            { scope: 'instagram_business_content_publish' },
            { scope: 'instagram_business_manage_insights' }
          ]
        }
      }), { status: 200 });
    }
    // Unified Login standalone Instagram discovery (no Facebook Page required, multiple IG accounts)
    if (u.includes('/me/assigned_instagram_accounts')) {
      return new Response(JSON.stringify({
        data: [
          { id: 'ig_200', username: 'acmeroasters.live' },
          { id: 'ig_201', username: 'acmeroasters.studio' }
        ]
      }), { status: 200 });
    }
    // Separate Facebook Pages discovery
    if (u.includes('/me/accounts')) {
      return new Response(JSON.stringify({
        data: [{
          id: 'page_100',
          name: 'Acme Roasters Page',
          category: 'Coffee Shop',
          tasks: ['CREATE_CONTENT', 'ANALYZE'],
          access_token: 'mock_page_token_secret'
        }]
      }), { status: 200 });
    }
    if (u.includes('/page_100/feed') || u.includes('/page_100/photos')) {
      fbPublishCalls += 1;
      return new Response(JSON.stringify({ id: 'page_100_post_999' }), { status: 200 });
    }
    if (u.includes('/ig_200/media_publish')) {
      return new Response(JSON.stringify({ id: 'ig_200_post_888' }), { status: 200 });
    }
    if (u.includes('/ig_200/media')) {
      if (tokenErrorNext) {
        return new Response(JSON.stringify({ error: { message: 'Session expired', code: 190 } }), { status: 401 });
      }
      return new Response(JSON.stringify({ id: 'ig_container_1' }), { status: 200 });
    }
    if (u.includes('/ig_container_1')) {
      return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 });
    }
    if (u.includes('/page_100/insights')) {
      return new Response(JSON.stringify({
        data: [
          { name: 'page_impressions', values: [{ value: 4200 }] },
          { name: 'page_post_engagements', values: [{ value: 315 }] }
        ]
      }), { status: 200 });
    }
    if (u.includes('/ig_200/insights')) {
      return new Response(JSON.stringify({
        data: [
          { name: 'reach', values: [{ value: 1850 }] },
          { name: 'impressions', values: [{ value: 2400 }] }
        ]
      }), { status: 200 });
    }
    if (u.includes('cdn.example.com/roast.jpg')) {
      return new Response('', {
        status: 200,
        headers: { 'content-type': 'image/jpeg', 'content-length': '102400' }
      });
    }
    return new Response(JSON.stringify({}), { status: 404 });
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

    // 4. Meta OAuth status: Unified Login (config_id) + FB Pages, no ads_read/ads_management
    const statusRes = await request(baseUrl, '/api/oauth/meta/status', { cookie });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.json.configured, true);
    assert.equal(statusRes.json.unifiedLoginConfigured, true);
    assert.equal(statusRes.json.graphVersion, 'v24.0');
    assert.ok(!statusRes.json.fbPagePermissions.includes('ads_read'));
    assert.ok(!statusRes.json.fbPagePermissions.includes('ads_management'));
    assert.equal(statusRes.text.includes('test_app_secret'), false);

    // 5. Instagram Unified Login start URL uses config_id, PKCE & override_default_response_type=true (no manual scope)
    const igStart = await request(baseUrl, '/api/oauth/meta/start?flow=instagram', { cookie });
    assert.equal(igStart.status, 200);
    const igAuthUrl = new URL(igStart.json.authUrl);
    assert.ok(igStart.json.authUrl.includes('/v24.0/dialog/oauth'));
    assert.equal(igAuthUrl.searchParams.get('config_id'), 'test_unified_config_999');
    assert.equal(igAuthUrl.searchParams.get('override_default_response_type'), 'true');
    assert.equal(igAuthUrl.searchParams.get('code_challenge_method'), 'S256');
    assert.ok(igAuthUrl.searchParams.get('code_challenge'));
    assert.equal(igAuthUrl.searchParams.get('scope'), null);
    const igState = igAuthUrl.searchParams.get('state');

    // Security: unauthenticated -> 401, wrong user -> 403
    assert.equal((await request(baseUrl, `/api/oauth/meta/callback?code=mock_code&state=${igState}`)).status, 401);

    const otherReg = await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: `m7-other-${Date.now()}@demo.example`, password: 'DemoUser123!', displayName: 'Other M7' }
    });
    const otherCookie = otherReg.setCookie.split(';')[0];
    assert.equal((await request(baseUrl, `/api/oauth/meta/callback?code=mock_code&state=${igState}`, { cookie: otherCookie })).status, 403);

    // OAuth denial/cancellation redirects cleanly with meta_error and invalidates state
    const cancelStart = await request(baseUrl, '/api/oauth/meta/start?flow=instagram', { cookie });
    const cancelState = new URL(cancelStart.json.authUrl).searchParams.get('state');
    const cancelCb = await request(baseUrl, `/api/oauth/meta/callback?error=access_denied&error_description=User+denied&state=${cancelState}`, { cookie });
    assert.equal(cancelCb.status, 302);
    assert.ok(cancelCb.location.startsWith('/?meta_error='));
    assert.equal((await request(baseUrl, `/api/oauth/meta/callback?code=mock_code&state=${cancelState}`, { cookie })).status, 400);

    // Valid Unified Login callback discovers multiple standalone IG accounts and returns pending selection
    const igStart2 = await request(baseUrl, '/api/oauth/meta/start?flow=instagram', { cookie });
    const igState2 = new URL(igStart2.json.authUrl).searchParams.get('state');
    const igCb = await request(baseUrl, `/api/oauth/meta/callback?code=mock_code&state=${igState2}`, { cookie });
    assert.equal(igCb.status, 302);
    assert.ok(igCb.location.startsWith('/?meta_select='));
    const igSelectionId = new URL(`http://localhost${igCb.location}`).searchParams.get('meta_select');
    assert.ok(sawCodeVerifier, 'PKCE code_verifier must be sent during token exchange');

    // Replay state -> 400 (API) or frontend redirect (browser HTML)
    assert.equal((await request(baseUrl, `/api/oauth/meta/callback?code=mock_code&state=${igState2}`, { cookie })).status, 400);
    const getWithHost = (reqPath, headers = {}) => new Promise((resolve, reject) => {
      const target = new URL(`${baseUrl}${reqPath}`);
      const req = http.request({
        hostname: target.hostname,
        port: target.port,
        path: `${target.pathname}${target.search}`,
        method: 'GET',
        headers: { Host: 'localhost:3001', ...headers }
      }, (res) => {
        res.resume();
        resolve({ status: res.statusCode, location: res.headers.location });
      });
      req.on('error', reject);
      req.end();
    });
    const htmlReplayRes = await getWithHost(`/api/oauth/meta/callback?code=mock_code&state=${igState2}`, {
      Cookie: cookie,
      Accept: 'text/html'
    });
    assert.equal(htmlReplayRes.status, 302);
    assert.ok(htmlReplayRes.location.startsWith('http://localhost:5173/?meta_error='));

    // Host :3001 direct callback redirects to :5173 frontend (fixes Cannot GET / on port 3001)
    const directPortStart = await request(baseUrl, '/api/oauth/meta/start?flow=instagram', { cookie });
    const directPortState = new URL(directPortStart.json.authUrl).searchParams.get('state');
    const directPortCb = await getWithHost(`/api/oauth/meta/callback?code=mock_code&state=${directPortState}`, {
      Cookie: cookie,
      Accept: 'text/html'
    });
    assert.equal(directPortCb.status, 302);
    assert.ok(directPortCb.location.startsWith('http://localhost:5173/?meta_select='));

    // Cloudflare HTTPS tunnel Host (proxied by Vite :5173 -> :3001) preserves single tunnel origin
    const tunnelStart = await request(baseUrl, '/api/oauth/meta/start?flow=instagram', { cookie });
    const tunnelState = new URL(tunnelStart.json.authUrl).searchParams.get('state');
    const tunnelCb = await getWithHost(`/api/oauth/meta/callback?code=mock_code&state=${tunnelState}`, {
      Host: 'demo-tunnel.trycloudflare.com',
      'X-Forwarded-Proto': 'https',
      Cookie: cookie,
      Accept: 'text/html'
    });
    assert.equal(tunnelCb.status, 302);
    assert.ok(tunnelCb.location.startsWith('/?meta_select='));

    // Pending selection ownership isolation & no tokens exposed
    assert.equal((await request(baseUrl, `/api/oauth/meta/pending/${igSelectionId}`, { cookie: otherCookie })).status, 403);
    const pendingIg = await request(baseUrl, `/api/oauth/meta/pending/${igSelectionId}`, { cookie });
    assert.equal(pendingIg.status, 200);
    assert.equal(pendingIg.json.accounts.length, 2);
    assert.equal(pendingIg.text.includes('mock_system_or_user_token'), false);

    // Selective connect: connect only ig_200 first, verify ig_201 is NOT connected
    const connectIg = await request(baseUrl, '/api/oauth/meta/connect', {
      method: 'POST',
      cookie,
      csrf,
      body: { selectionId: igSelectionId, selectedExternalIds: ['ig_200'] }
    });
    assert.equal(connectIg.status, 201);
    assert.equal(connectIg.json.connectedCount, 1);
    // Single-use selectionId -> replay returns 404
    assert.equal((await request(baseUrl, '/api/oauth/meta/connect', {
      method: 'POST',
      cookie,
      csrf,
      body: { selectionId: igSelectionId, selectedExternalIds: ['ig_201'] }
    })).status, 404);

    // 6. Separate Facebook Pages OAuth flow + account selection
    const fbStart = await request(baseUrl, '/api/oauth/meta/start?flow=facebook', { cookie });
    assert.equal(fbStart.status, 200);
    const fbAuthUrl = new URL(fbStart.json.authUrl);
    assert.equal(fbAuthUrl.searchParams.get('config_id'), null);
    assert.ok(fbAuthUrl.searchParams.get('scope').includes('pages_manage_posts'));
    const fbState = fbAuthUrl.searchParams.get('state');
    const fbCb = await request(baseUrl, `/api/oauth/meta/callback?code=mock_code&state=${fbState}`, { cookie });
    assert.equal(fbCb.status, 302);
    assert.ok(fbCb.location.startsWith('/?meta_select='));
    const fbSelectionId = new URL(`http://localhost${fbCb.location}`).searchParams.get('meta_select');
    const connectFb = await request(baseUrl, '/api/oauth/meta/connect', {
      method: 'POST',
      cookie,
      csrf,
      body: { selectionId: fbSelectionId, selectedExternalIds: ['page_100'] }
    });
    assert.equal(connectFb.status, 201);

    // Verify only the 2 selected live accounts are stored (ig_200 + page_100), ig_201 unselected, tokens never exposed
    const accRes = await request(baseUrl, '/api/customer/social-accounts', { cookie });
    assert.equal(accRes.status, 200);
    assert.equal(accRes.text.includes('mock_page_token_secret'), false);
    assert.equal(accRes.text.includes('mock_system_or_user_token'), false);
    const liveFb = accRes.json.accounts.find(a => a.mode === 'live' && a.platform === 'Facebook Pages');
    const liveIg1 = accRes.json.accounts.find(a => a.mode === 'live' && a.external_account_id === 'ig_200');
    const liveIg2 = accRes.json.accounts.find(a => a.mode === 'live' && a.external_account_id === 'ig_201');
    assert.ok(liveFb && liveIg1);
    assert.equal(liveIg2, undefined, 'Unselected account ig_201 must not be connected');
    assert.ok(liveIg1.token_expires_at, 'Token expiration from debug_token must be stored');

    // 7. Live publish + idempotency replay
    const postCreate = await request(baseUrl, '/api/customer/posts', {
      method: 'POST',
      cookie,
      csrf,
      body: {
        caption: 'Live Meta test post',
        mediaPath: 'https://cdn.example.com/roast.jpg',
        action: 'draft',
        destinations: [
          { socialAccountId: liveFb.id, targetPlatform: 'Facebook Pages' },
          { socialAccountId: liveIg1.id, targetPlatform: 'Instagram Business' }
        ]
      }
    });
    assert.equal(postCreate.status, 201);
    const [fbPost, igPost] = postCreate.json.posts;

    const pubFb1 = await request(baseUrl, `/api/customer/posts/${fbPost.id}/publish`, {
      method: 'POST',
      cookie,
      csrf,
      body: { idempotencyKey: 'idem-fb-1' }
    });
    assert.equal(pubFb1.status, 200);
    assert.equal(pubFb1.json.externalPostId, 'page_100_post_999');

    const pubFbReplay = await request(baseUrl, `/api/customer/posts/${fbPost.id}/publish`, {
      method: 'POST',
      cookie,
      csrf,
      body: {}
    });
    assert.equal(pubFbReplay.status, 200);
    assert.equal(pubFbReplay.json.idempotentReplay, true);
    assert.equal(fbPublishCalls, 1);

    const pubIg = await request(baseUrl, `/api/customer/posts/${igPost.id}/publish`, {
      method: 'POST',
      cookie,
      csrf,
      body: { idempotencyKey: 'idem-ig-1' }
    });
    assert.equal(pubIg.status, 200);
    assert.equal(pubIg.json.externalPostId, 'ig_200_post_888');

    // 8. Live Insights Sync (both FB Page and standalone Unified Login IG) & Analytics/Reports separation
    assert.equal((await request(baseUrl, `/api/customer/social-accounts/${liveFb.id}/sync`, {
      method: 'POST',
      cookie: otherCookie,
      csrf: otherReg.json.csrfToken
    })).status, 403);

    const syncFb = await request(baseUrl, `/api/customer/social-accounts/${liveFb.id}/sync`, { method: 'POST', cookie, csrf });
    assert.equal(syncFb.status, 200);
    assert.equal(syncFb.json.insights.impressions, 4200);
    assert.equal(syncFb.json.insights.reach, null);

    const syncIg = await request(baseUrl, `/api/customer/social-accounts/${liveIg1.id}/sync`, { method: 'POST', cookie, csrf });
    assert.equal(syncIg.status, 200);
    assert.equal(syncIg.json.insights.reach, 1850);
    assert.equal(syncIg.json.insights.impressions, 2400);

    const liveAnalytics = await request(baseUrl, '/api/customer/analytics?source=live&platform=Facebook%20Pages', { cookie });
    assert.equal(liveAnalytics.status, 200);
    assert.equal(liveAnalytics.json.totals.impressions, 4200);
    assert.equal(liveAnalytics.json.totals.reach, null);

    const sampleAnalytics = await request(baseUrl, '/api/customer/analytics?source=sample', { cookie });
    assert.equal(sampleAnalytics.status, 200);
    assert.equal(sampleAnalytics.json.lastSyncedAt, null);

    const liveReport = await request(baseUrl, '/api/customer/reports?source=live', { cookie });
    assert.equal(liveReport.status, 200);
    assert.equal(liveReport.json.platformBreakdown.length, 2);

    // 9. Token revocation error (Meta code 190) marks account reauth_required
    tokenErrorNext = true;
    const igFailCreate = await request(baseUrl, '/api/customer/posts', {
      method: 'POST',
      cookie,
      csrf,
      body: {
        caption: 'Expired token test',
        mediaPath: 'https://cdn.example.com/roast.jpg',
        action: 'draft',
        destinations: [{ socialAccountId: liveIg1.id, targetPlatform: 'Instagram Business' }]
      }
    });
    const igFailPub = await request(baseUrl, `/api/customer/posts/${igFailCreate.json.posts[0].id}/publish`, {
      method: 'POST',
      cookie,
      csrf,
      body: {}
    });
    assert.equal(igFailPub.status, 502);
    const accAfter = await request(baseUrl, '/api/customer/social-accounts', { cookie });
    assert.equal(accAfter.json.accounts.find(a => a.id === liveIg1.id).token_status, 'reauth_required');

    // 10. Disconnect & revocation handling + tenant isolation
    assert.equal((await request(baseUrl, `/api/customer/social-accounts/${liveFb.id}`, {
      method: 'DELETE',
      cookie: otherCookie
    })).status, 403);
    const delLive = await request(baseUrl, `/api/customer/social-accounts/${liveFb.id}`, {
      method: 'DELETE',
      cookie,
      csrf
    });
    assert.equal(delLive.status, 200);
    assert.equal(delLive.json.revokedRemotely, true);
    assert.equal(revokeCalls, 1);

    assert.deepEqual([...seenGraphVersions], ['v24.0']);

    console.log('ALL MILESTONE 7 CHECKS PASSED (PKCE, OAuth Denial, Account Selection, Standalone IG, Separate FB Pages, Revocation).');
  } finally {
    delete process.env.META_APP_ID;
    delete process.env.META_APP_SECRET;
    delete process.env.META_CONFIG_ID;
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 7 test failed:', err);
  process.exit(1);
});
