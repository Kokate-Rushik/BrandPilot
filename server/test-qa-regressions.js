import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// Regression test for BUG-01 (test DB isolation) & BUG-02 (UI error handling)
function run() {
  // 1. Verify live demo database was not polluted (has clean seed counts)
  const liveDb = new DatabaseSync('./data/brandpilot.db', { readOnly: true });
  const svcCount = liveDb.prepare('SELECT COUNT(*) AS c FROM services').get().c;
  const campCount = liveDb.prepare('SELECT COUNT(*) AS c FROM campaigns').get().c;
  const orderCount = liveDb.prepare('SELECT COUNT(*) AS c FROM service_orders').get().c;
  liveDb.close();

  assert.equal(svcCount, 3, `Expected 3 seeded services in live DB, got ${svcCount}`);
  assert.equal(campCount, 1, `Expected 1 seeded campaign in live DB, got ${campCount}`);
  assert.ok(orderCount >= 1, `Expected at least 1 seeded order in live DB, got ${orderCount}`);

  // Verify all milestone test suites use isolated temp DBs via test-env.js
  for (const m of ['test-m1.js', 'test-m2.js', 'test-m3.js', 'test-m4.js', 'test-m5.js', 'test-m6.js', 'test-m7.js']) {
    const src = fs.readFileSync(`./server/${m}`, 'utf8');
    assert.ok(src.includes("./test-env.js"), `${m} must import ./test-env.js for DB isolation`);
  }

  // 2. Verify AdminPortal & InternalOpsPortal surface API & network errors in error-box
  const adminSrc = fs.readFileSync('./client/src/components/AdminPortal.jsx', 'utf8');
  assert.ok(adminSrc.includes('setError('), 'AdminPortal must set error state on failure');
  assert.ok(adminSrc.includes('error-box'), 'AdminPortal must render error-box');
  assert.ok(adminSrc.includes('!res.ok'), 'AdminPortal must handle non-OK responses');

  const opsSrc = fs.readFileSync('./client/src/components/InternalOpsPortal.jsx', 'utf8');
  assert.ok(opsSrc.includes('setError('), 'InternalOpsPortal must set error state on failure');
  assert.ok(opsSrc.includes('error-box'), 'InternalOpsPortal must render error-box');
  assert.ok(opsSrc.includes('!res.ok'), 'InternalOpsPortal must handle non-OK responses');

  console.log('ALL QA REGRESSION CHECKS PASSED (BUG-01 live DB clean & isolated; BUG-02 error feedback present).');
}

run();
