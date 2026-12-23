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
    const custLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(custLogin.status, 200);
    const custCookie = custLogin.setCookie.split(';')[0];
    const custCsrf = custLogin.json.csrfToken;

    // 2. Create a Marketing Campaign (Business Objective)
    const campRes = await request(baseUrl, '/api/customer/campaigns', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: {
        title: 'Pune Residential Project Launch',
        objective: 'Lead Generation & Brand Awareness',
        description: 'Multi-channel organic launch campaign.',
        targetAudience: 'Homebuyers 28-45',
        startDate: '2026-12-25',
        endDate: '2027-01-20',
        targetPlatforms: ['Facebook Pages', 'Instagram Business']
      }
    });
    assert.equal(campRes.status, 201);
    const campaignId = campRes.json.campaign.id;

    // 3. Get connected social accounts
    const socRes = await request(baseUrl, '/api/customer/social-accounts', { cookie: custCookie });
    const fbAcc = socRes.json.accounts.find(a => a.platform === 'Facebook Pages');
    const igAcc = socRes.json.accounts.find(a => a.platform === 'Instagram Business');
    assert.ok(fbAcc && igAcc);

    // 4. Media upload validation & per-destination caption customization
    const badMedia = await request(baseUrl, '/api/customer/media', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { mimeType: 'text/html', dataBase64: Buffer.from('<h1>x</h1>').toString('base64') }
    });
    assert.equal(badMedia.status, 400);

    const goodMedia = await request(baseUrl, '/api/customer/media', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { mimeType: 'image/jpeg', dataBase64: Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64') }
    });
    assert.equal(goodMedia.status, 201);
    assert.ok(goodMedia.json.mediaPath.startsWith('/media/'));

    // Create Draft post & Scheduled multi-destination post via Unified Composer
    const draftRes = await request(baseUrl, '/api/customer/posts', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: {
        caption: 'Teaser draft for Pune launch.',
        campaignId,
        action: 'draft',
        destinations: [{ socialAccountId: fbAcc.id, targetPlatform: 'Facebook Pages', platformOptions: { format: 'Standard Post' } }]
      }
    });
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.json.posts[0].status, 'Draft');

    const schedRes = await request(baseUrl, '/api/customer/posts', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: {
        caption: 'Welcome to our Pune Residential Project Launch! #RealEstate',
        mediaPath: goodMedia.json.mediaPath,
        plannedPublishAt: '2026-12-28T10:00',
        campaignId,
        action: 'schedule',
        destinations: [
          { socialAccountId: fbAcc.id, targetPlatform: 'Facebook Pages', platformOptions: { format: 'Link Share', cta: 'Learn More' } },
          { socialAccountId: igAcc.id, targetPlatform: 'Instagram Business', caption: 'IG custom caption #PuneHomes', platformOptions: { format: 'Carousel', firstComment: '#PuneHomes' } }
        ]
      }
    });
    assert.equal(schedRes.status, 201);
    assert.equal(schedRes.json.posts.length, 2);
    const [fbPost, igPost] = schedRes.json.posts;
    assert.equal(fbPost.postGroupId, igPost.postGroupId);

    // 5. Verify Instagram 2,200-char validation
    const tooLongIg = await request(baseUrl, '/api/customer/posts', {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: {
        caption: 'X'.repeat(2250),
        action: 'draft',
        destinations: [{ socialAccountId: igAcc.id, targetPlatform: 'Instagram Business' }]
      }
    });
    assert.equal(tooLongIg.status, 400);

    // 6. Verify Calendar & List shared records + filtering
    const listAll = await request(baseUrl, `/api/customer/posts?campaignId=${campaignId}`, { cookie: custCookie });
    assert.equal(listAll.status, 200);
    assert.equal(listAll.json.posts.length, 3);

    // 7. Verify independent destination statuses & partial failure handling
    const pubFb = await request(baseUrl, `/api/customer/posts/${fbPost.id}/publish`, {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { simulateFailure: false }
    });
    assert.equal(pubFb.status, 200);
    assert.equal(pubFb.json.status, 'Published');

    const failIg = await request(baseUrl, `/api/customer/posts/${igPost.id}/publish`, {
      method: 'POST',
      cookie: custCookie,
      csrf: custCsrf,
      body: { simulateFailure: true }
    });
    assert.equal(failIg.status, 200);
    assert.equal(failIg.json.status, 'Failed');

    const afterPublish = await request(baseUrl, `/api/customer/posts?campaignId=${campaignId}`, { cookie: custCookie });
    const fbRow = afterPublish.json.posts.find(p => p.id === fbPost.id);
    const igRow = afterPublish.json.posts.find(p => p.id === igPost.id);
    assert.equal(fbRow.status, 'Published');
    assert.equal(igRow.status, 'Failed');
    assert.ok(igRow.error_message.length > 0);

    // 8. Verify Customer vs. Internal vs. Admin permissions
    assert.equal((await request(baseUrl, '/api/internal/posts', { cookie: custCookie })).status, 403);

    const teamLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'team@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    const teamCookie = teamLogin.setCookie.split(';')[0];
    const teamPosts = await request(baseUrl, '/api/internal/posts', { cookie: teamCookie });
    assert.equal(teamPosts.status, 200);
    assert.ok(teamPosts.json.posts.some(p => p.id === fbPost.id));

    // Cross-customer isolation on post publish
    const otherReg = await request(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: `m6-other-${Date.now()}@demo.example`, password: 'DemoUser123!', displayName: 'Other' }
    });
    const otherCookie = otherReg.setCookie.split(';')[0];
    const otherCsrf = otherReg.json.csrfToken;
    assert.equal((await request(baseUrl, `/api/customer/posts/${fbPost.id}/publish`, { method: 'POST', cookie: otherCookie, csrf: otherCsrf })).status, 403);

    // 9. Password change in BrandPilot Account Settings
    const pwdChange = await request(baseUrl, '/api/customer/account/password', {
      method: 'POST',
      cookie: otherCookie,
      csrf: otherCsrf,
      body: { currentPassword: 'DemoUser123!', newPassword: 'NewDemoPass123!' }
    });
    assert.equal(pwdChange.status, 200);

    console.log('ALL MILESTONE 6 CHECKS PASSED (Campaigns vs Posts Separation, Unified Composer, Multi-Destination, Partial Failure, RBAC, Password Change).');
  } finally {
    server.close();
    cleanupTestEnv();
  }
}

run().catch((err) => {
  console.error('Milestone 6 test failed:', err);
  process.exit(1);
});
