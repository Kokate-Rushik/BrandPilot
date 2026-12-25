import { cleanupTestEnv } from './test-env.js';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { db } from './db.js';
import { encryptToken } from './services/tokenCrypto.js';
import { createMetaGraphAdapter } from './services/metaGraphAdapter.js';
import { createApp } from './index.js';

async function request(baseUrl, path, { method = 'POST', body = {}, cookie = '', csrf = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers['Cookie'] = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, setCookie: res.headers.get('set-cookie') };
}

async function run() {
  process.env.TOKEN_ENCRYPTION_KEY = 'test-secret-key-for-ig-polling-tests';

  let virtualNow = 1_000_000;
  let containerCreateCalls = 0;
  let mediaPublishCalls = 0;
  let statusQueue = [];
  let publishDelayMs = 0;
  let mockQuotaUsage = 0;

  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('cdn.example.com/roast.jpg')) {
      return new Response('', { status: 200, headers: { 'content-type': 'image/jpeg', 'content-length': '120000' } });
    }
    if (u.includes('/ig_poll_acc/content_publishing_limit')) {
      return new Response(JSON.stringify({
        data: [{ quota_usage: mockQuotaUsage, config: { quota_total: 100, quota_duration: 86400 } }]
      }), { status: 200 });
    }
    if (u.includes('/ig_poll_acc/media_publish')) {
      if (publishDelayMs > 0) await new Promise(r => setTimeout(r, publishDelayMs));
      mediaPublishCalls += 1;
      return new Response(JSON.stringify({ id: `ig_published_${mediaPublishCalls}` }), { status: 200 });
    }
    if (u.includes('/ig_poll_acc/media')) {
      containerCreateCalls += 1;
      return new Response(JSON.stringify({ id: `ig_container_${containerCreateCalls}` }), { status: 200 });
    }
    if (u.includes('/ig_container_')) {
      const next = statusQueue.shift() || { status_code: 'FINISHED' };
      if (next.throwTimeout) {
        const err = new Error('Simulated network timeout');
        err.name = 'AbortError';
        throw err;
      }
      return new Response(JSON.stringify(next), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  const metaAdapter = createMetaGraphAdapter(mockFetch, {
    pollIntervalMs: 60_000,
    maxPollDurationMs: 5 * 60 * 1000,
    sleepImpl: async (ms) => { virtualNow += ms; },
    nowImpl: () => virtualNow
  });

  const app = createApp({ metaAdapter });
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const login = await request(baseUrl, '/api/auth/login', {
      body: { email: 'customer@acme-demo.example', password: 'DemoUser123!' }
    });
    const cookie = login.setCookie.split(';')[0];
    const csrf = login.json.csrfToken;
    const customerId = login.json.user.id;

    // Seed a live IG account directly in DB for polling tests
    const accInfo = db.prepare(`
      INSERT INTO social_accounts (customer_id, platform, handle, status, mode, external_account_id, token_encrypted, token_status)
      VALUES (?, 'Instagram Business', '@ig.poll.test', 'Live Connected', 'live', 'ig_poll_acc', ?, 'active')
    `).run(customerId, encryptToken('mock_ig_token'));
    const igAccountId = Number(accInfo.lastInsertRowid);

    const makePost = (label) => {
      const info = db.prepare(`
        INSERT INTO social_posts (post_group_id, customer_id, social_account_id, target_platform, caption, media_path, status, mode)
        VALUES (?, ?, ?, 'Instagram Business', ?, 'https://cdn.example.com/roast.jpg', 'Scheduled', 'live')
      `).run(`grp-${crypto.randomBytes(4).toString('hex')}`, customerId, igAccountId, label);
      return Number(info.lastInsertRowid);
    };

    // 1 & 9. Immediate FINISHED -> media_publish -> Published
    statusQueue = [{ status_code: 'FINISHED' }];
    const p1 = makePost('Immediate FINISHED');
    const r1 = await request(baseUrl, `/api/customer/posts/${p1}/publish`, { cookie, csrf });
    assert.equal(r1.status, 200);
    assert.equal(r1.json.status, 'Published');
    assert.equal(r1.json.externalPostId, 'ig_published_1');
    assert.equal(mediaPublishCalls, 1);

    // 8. Duplicate publish replay on already Published post -> idempotentReplay, no extra media_publish
    const r1Dup = await request(baseUrl, `/api/customer/posts/${p1}/publish`, { cookie, csrf });
    assert.equal(r1Dup.status, 200);
    assert.equal(r1Dup.json.idempotentReplay, true);
    assert.equal(mediaPublishCalls, 1);

    // 2. IN_PROGRESS twice then FINISHED -> polls cleanly without failing
    statusQueue = [
      { status_code: 'IN_PROGRESS' },
      { status_code: 'IN_PROGRESS' },
      { status_code: 'FINISHED' }
    ];
    const p2 = makePost('Polled IN_PROGRESS -> FINISHED');
    const r2 = await request(baseUrl, `/api/customer/posts/${p2}/publish`, { cookie, csrf });
    assert.equal(r2.status, 200);
    assert.equal(r2.json.status, 'Published');
    assert.equal(mediaPublishCalls, 2);

    // 3 & 10. IN_PROGRESS beyond 5-minute polling window -> PROCESSING_TIMEOUT (202), then recovery WITHOUT duplicate container
    statusQueue = Array.from({ length: 10 }, () => ({ status_code: 'IN_PROGRESS' }));
    const p3 = makePost('Timeout then Recover');
    const containersBefore = containerCreateCalls;
    const r3Timeout = await request(baseUrl, `/api/customer/posts/${p3}/publish`, { cookie, csrf });
    assert.equal(r3Timeout.status, 202);
    assert.equal(r3Timeout.json.processing, true);
    assert.equal(r3Timeout.json.processingState, 'PROCESSING_TIMEOUT');
    assert.equal(r3Timeout.json.status, 'Scheduled');
    assert.equal(containerCreateCalls, containersBefore + 1);
    const savedContainerId = r3Timeout.json.containerId;
    assert.ok(savedContainerId);

    // Recover existing container -> FINISHED without creating a second container!
    statusQueue = [{ status_code: 'FINISHED' }];
    const r3Recover = await request(baseUrl, `/api/customer/posts/${p3}/publish`, { cookie, csrf });
    assert.equal(r3Recover.status, 200);
    assert.equal(r3Recover.json.status, 'Published');
    assert.equal(r3Recover.json.containerId, savedContainerId);
    assert.equal(containerCreateCalls, containersBefore + 1, 'Must reuse existing container without creating duplicate');

    // 4. ERROR -> stops polling, captures Meta status error, marks Failed, clears container_id
    statusQueue = [{ status_code: 'ERROR', status: 'Unsupported aspect ratio (2207009)' }];
    const p4 = makePost('Container ERROR');
    const r4 = await request(baseUrl, `/api/customer/posts/${p4}/publish`, { cookie, csrf });
    assert.equal(r4.status, 502);
    assert.equal(r4.json.status, 'Failed');
    assert.ok(r4.json.errorMessage.includes('Unsupported aspect ratio (2207009)'));
    assert.equal(db.prepare('SELECT container_id FROM social_posts WHERE id = ?').get(p4).container_id, '');

    // 5. EXPIRED -> marks EXPIRED, clears container_id
    statusQueue = [{ status_code: 'EXPIRED' }];
    const p5 = makePost('Container EXPIRED');
    const r5 = await request(baseUrl, `/api/customer/posts/${p5}/publish`, { cookie, csrf });
    assert.equal(r5.status, 502);
    assert.equal(r5.json.processingState, 'EXPIRED');
    assert.equal(db.prepare('SELECT container_id FROM social_posts WHERE id = ?').get(p5).container_id, '');

    // 6. PUBLISHED -> reconciles as Published without calling media_publish again
    const pubCallsBefore = mediaPublishCalls;
    statusQueue = [{ status_code: 'PUBLISHED', id: 'ig_already_pub_99' }];
    const p6 = makePost('Container PUBLISHED');
    const r6 = await request(baseUrl, `/api/customer/posts/${p6}/publish`, { cookie, csrf });
    assert.equal(r6.status, 200);
    assert.equal(r6.json.status, 'Published');
    assert.equal(mediaPublishCalls, pubCallsBefore, 'Must not call media_publish when status_code is already PUBLISHED');

    // 7. Meta API timeout during polling -> 504 processing, preserves container_id, not marked Failed
    statusQueue = [{ throwTimeout: true }];
    const p7 = makePost('Polling Timeout');
    const r7 = await request(baseUrl, `/api/customer/posts/${p7}/publish`, { cookie, csrf });
    assert.equal(r7.status, 504);
    assert.equal(r7.json.processing, true);
    assert.equal(r7.json.status, 'Scheduled');
    assert.ok(db.prepare('SELECT container_id FROM social_posts WHERE id = ?').get(p7).container_id);

    // 8b. Simultaneous publish prevention -> 409
    publishDelayMs = 60;
    statusQueue = [{ status_code: 'FINISHED' }];
    const p8 = makePost('Concurrent Guard');
    const [reqA, reqB] = await Promise.all([
      request(baseUrl, `/api/customer/posts/${p8}/publish`, { cookie, csrf }),
      request(baseUrl, `/api/customer/posts/${p8}/publish`, { cookie, csrf })
    ]);
    const statuses = [reqA.status, reqB.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    // 11. Content publishing limit reached (100/100) -> rejected before creating container
    mockQuotaUsage = 100;
    const containersBeforeLimit = containerCreateCalls;
    const pLimit = makePost('Limit Reached');
    const rLimit = await request(baseUrl, `/api/customer/posts/${pLimit}/publish`, { cookie, csrf });
    assert.equal(rLimit.status, 502);
    assert.ok(rLimit.json.errorMessage.includes('publishing limit reached (100/100)'));
    assert.equal(containerCreateCalls, containersBeforeLimit);
    mockQuotaUsage = 0;

    console.log('ALL INSTAGRAM CONTAINER POLLING CHECKS PASSED (11/11 scenarios verified).');
  } finally {
    delete process.env.TOKEN_ENCRYPTION_KEY;
    server.close();
    cleanupTestEnv();
  }
}

run().catch(err => {
  console.error('Instagram container polling test failed:', err);
  process.exit(1);
});
