import { cleanupTestEnv } from './test-env.js';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  DAM_ROOT,
  REQUIRED_SUBFOLDERS,
  deleteImageKitFile,
  ensureDamFolders,
  isImageKitConfigured,
  listFolderAssets,
  uploadToImageKit
} from './services/imagekitService.js';
import { validateLiveMediaForPlatform } from './services/metaGraphAdapter.js';
import { createApp } from './index.js';

// Minimal valid 1x1 JPEG bytes
const TINY_JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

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
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, json, text, setCookie: res.headers.get('set-cookie') };
}

async function run() {
  assert.ok(isImageKitConfigured(), 'IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT must be set in .env');

  // 1 & 2. Root folder detection & required subfolders check
  const folderStatus = await ensureDamFolders();
  assert.equal(folderStatus.rootFolder, DAM_ROOT);
  for (const sub of REQUIRED_SUBFOLDERS) {
    assert.ok(
      folderStatus.existingSubfolders.includes(sub) || folderStatus.createdSubfolders.includes(sub),
      `Missing required subfolder: ${sub}`
    );
  }
  console.log('1-2. Folder discovery verified:', folderStatus);

  const createdFileIds = [];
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

    // 3. Social post upload -> /BrandPilot_Post_DAM/posts/ + DB persistence
    const postUpload = await request(baseUrl, '/api/customer/media', {
      method: 'POST',
      cookie,
      csrf,
      body: {
        mimeType: 'image/jpeg',
        fileName: 'verify-post.jpg',
        purpose: 'posts',
        dataBase64: TINY_JPEG_B64
      }
    });
    assert.equal(postUpload.status, 201);
    assert.equal(postUpload.json.asset.storage_provider, 'imagekit');
    assert.ok(postUpload.json.asset.file_path.startsWith('/BrandPilot_Post_DAM/posts/'));
    assert.ok(postUpload.json.mediaPath.startsWith('https://ik.imagekit.io/'));
    assert.equal(postUpload.json.diagnostics.expectedFolder, '/BrandPilot_Post_DAM/posts/');
    assert.equal(postUpload.json.diagnostics.dbSaved, true);
    createdFileIds.push(postUpload.json.asset.imagekit_file_id);

    // 4b. Verify via internal ImageKit asset listing endpoint (allow brief search-index propagation)
    const adminLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@brandpilot-demo.example', password: 'DemoUser123!' }
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.setCookie.split(';')[0];
    let foundInListing = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      const ikListing = await request(baseUrl, '/api/internal/imagekit/assets?purpose=posts&limit=20&skip=0', {
        cookie: adminCookie
      });
      assert.equal(ikListing.status, 200);
      if (ikListing.json.files.some(f => f.fileId === postUpload.json.asset.imagekit_file_id)) {
        foundInListing = true;
        break;
      }
      await new Promise(r => setTimeout(r, 1000));
    }
    assert.ok(foundInListing, 'Uploaded file must appear in live ImageKit /BrandPilot_Post_DAM/posts/ listing');

    // 4. Campaign upload -> /BrandPilot_Post_DAM/campaigns/
    const campUpload = await request(baseUrl, '/api/customer/media', {
      method: 'POST',
      cookie,
      csrf,
      body: {
        mimeType: 'image/jpeg',
        fileName: 'verify-campaign.jpg',
        purpose: 'campaigns',
        dataBase64: TINY_JPEG_B64
      }
    });
    assert.equal(campUpload.status, 201);
    assert.ok(campUpload.json.asset.file_path.startsWith('/BrandPilot_Post_DAM/campaigns/'));
    createdFileIds.push(campUpload.json.asset.imagekit_file_id);

    // 5. Deliverable upload -> /BrandPilot_Post_DAM/deliverables/
    const delivUpload = await uploadToImageKit({
      buffer: Buffer.from('BrandPilot Deliverable Verification\n', 'utf8'),
      fileName: 'verify-deliverable.txt',
      mimeType: 'text/plain',
      purpose: 'deliverables'
    });
    assert.ok(delivUpload.filePath.startsWith('/BrandPilot_Post_DAM/deliverables/'));
    createdFileIds.push(delivUpload.fileId);

    // 6. Uploaded public URL opens without authentication
    const publicFetch = await fetch(postUpload.json.mediaPath);
    assert.equal(publicFetch.status, 200, 'ImageKit public URL must be accessible without authentication');

    // 7. Application media retrieval from DB
    const dbMedia = await request(baseUrl, '/api/customer/media?purpose=posts', { cookie });
    assert.equal(dbMedia.status, 200);
    assert.ok(dbMedia.json.assets.some(a => a.id === postUpload.json.asset.id));

    // 8. ImageKit folder listing with pagination
    const page1 = await listFolderAssets({ purpose: 'posts', limit: 1, skip: 0 });
    assert.ok(page1.length >= 1);

    // 10. Instagram URL validation accepts returned ImageKit HTTPS JPEG URL
    assert.equal(validateLiveMediaForPlatform('Instagram Business', postUpload.json.mediaPath), null);
    assert.ok(validateLiveMediaForPlatform('Instagram Business', '/media/local.jpg'));
    assert.ok(validateLiveMediaForPlatform('Instagram Business', 'http://localhost:3001/local.jpg'));

    // 9. Delete via customer media endpoint & direct ImageKit cleanup
    const delPost = await request(baseUrl, `/api/customer/media/${postUpload.json.asset.id}`, {
      method: 'DELETE',
      cookie,
      csrf
    });
    assert.equal(delPost.status, 200);
    assert.equal(delPost.json.fileId, postUpload.json.asset.imagekit_file_id);

    const delCamp = await request(baseUrl, `/api/customer/media/${campUpload.json.asset.id}`, {
      method: 'DELETE',
      cookie,
      csrf
    });
    assert.equal(delCamp.status, 200);

    await deleteImageKitFile(delivUpload.fileId);
    createdFileIds.length = 0;

    console.log('ALL IMAGEKIT DAM CHECKS PASSED (Folders, Posts/Campaigns/Deliverables Uploads, Public URL, DB Retrieval, Pagination, Deletion, IG Validation).');
  } finally {
    for (const fid of createdFileIds) {
      if (fid) {
        try { await deleteImageKitFile(fid); } catch { /* ignore */ }
      }
    }
    server.close();
    cleanupTestEnv();
  }
}

run().catch(err => {
  console.error('ImageKit verification failed:', err);
  process.exit(1);
});
