import assert from 'node:assert/strict';
import {
  buildInstagramJpegUrl,
  hasPngTransparency,
  prepareMediaForPlatform
} from './services/mediaPreparation.js';
import { createMetaGraphAdapter, validateLiveMediaForPlatform } from './services/metaGraphAdapter.js';

// Build minimal valid PNG buffers with specified colorType (2 = RGB opaque, 6 = RGBA transparent)
function makeMinimalPng(colorType) {
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0); // PNG signature
  buf.writeUInt32BE(13, 8); // IHDR length
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(100, 16); // width
  buf.writeUInt32BE(100, 20); // height
  buf[24] = 8; // bit depth
  buf[25] = colorType; // 2 = opaque RGB, 6 = RGBA with alpha
  buf.write('IDAT', 29, 'ascii');
  return buf;
}

async function run() {
  const opaquePng = makeMinimalPng(2);
  const transparentPng = makeMinimalPng(6);

  assert.equal(hasPngTransparency(opaquePng), false, 'RGB PNG should not report transparency');
  assert.equal(hasPngTransparency(transparentPng), true, 'RGBA PNG should report transparency');

  // 1. JPEG uses original URL unchanged
  const jpgUrl = 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/photo.jpg';
  assert.equal(buildInstagramJpegUrl(jpgUrl), jpgUrl);

  // 2. Opaque PNG -> f-jpg,q-85 (without bg)
  const pngUrl = 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/image.png';
  assert.equal(
    buildInstagramJpegUrl(pngUrl, { hasTransparency: false }),
    'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/image.png?tr=f-jpg,q-85'
  );

  // 3. WebP -> f-jpg,q-85
  const webpUrl = 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/hero.webp';
  assert.equal(
    buildInstagramJpegUrl(webpUrl, { hasTransparency: false }),
    'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/hero.webp?tr=f-jpg,q-85'
  );

  // 4. Transparent PNG -> f-jpg,q-85,bg-FFFFFF (and configurable background)
  assert.equal(
    buildInstagramJpegUrl(pngUrl, { hasTransparency: true }),
    'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/image.png?tr=f-jpg,q-85,bg-FFFFFF'
  );
  assert.equal(
    buildInstagramJpegUrl(pngUrl, { hasTransparency: true, background: 'F7F5F2' }),
    'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/image.png?tr=f-jpg,q-85,bg-F7F5F2'
  );

  // Validator accepts ImageKit PNG/WebP, rejects non-ImageKit PNG & localhost
  assert.equal(validateLiveMediaForPlatform('Instagram Business', pngUrl), null);
  assert.equal(validateLiveMediaForPlatform('Instagram Business', webpUrl), null);
  assert.ok(validateLiveMediaForPlatform('Instagram Business', 'https://cdn.example.com/image.png'));
  assert.ok(validateLiveMediaForPlatform('Instagram Business', 'http://localhost:3001/image.jpg'));

  // 5 & 6. Mocked end-to-end prepareMediaForPlatform & Meta adapter publishing
  const igPublishedImageUrls = [];
  const fbPublishedImageUrls = [];
  let mockTransformedStatus = 200;
  let mockTransformedContentType = 'image/jpeg';
  let mockTransformedSize = '245000';

  const mockFetch = async (url, options = {}) => {
    const u = String(url);
    if (u === 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/transparent.png') {
      return new Response(transparentPng, { status: 200, headers: { 'content-type': 'image/png' } });
    }
    if (u === 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/opaque.png') {
      return new Response(opaquePng, { status: 200, headers: { 'content-type': 'image/png' } });
    }
    if (u.includes('?tr=f-jpg')) {
      return new Response('', {
        status: mockTransformedStatus,
        headers: { 'content-type': mockTransformedContentType, 'content-length': mockTransformedSize }
      });
    }
    if (u.includes('/ig_200/media_publish')) {
      return new Response(JSON.stringify({ id: 'ig_pub_1' }), { status: 200 });
    }
    if (u.includes('/ig_200/media')) {
      const body = JSON.parse(options.body || '{}');
      igPublishedImageUrls.push(body.image_url);
      return new Response(JSON.stringify({ id: 'ig_c_1' }), { status: 200 });
    }
    if (u.includes('/ig_c_1')) {
      return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 });
    }
    if (u.includes('/page_100/photos')) {
      const body = JSON.parse(options.body || '{}');
      fbPublishedImageUrls.push(body.url);
      return new Response(JSON.stringify({ id: 'fb_pub_1' }), { status: 200 });
    }
    return new Response('', { status: 404 });
  };

  const adapter = createMetaGraphAdapter(mockFetch);

  // Transparent PNG -> Instagram receives ?tr=f-jpg,q-85,bg-FFFFFF
  await adapter.publishLivePost({
    platform: 'Instagram Business',
    externalAccountId: 'ig_200',
    accessToken: 'tok',
    caption: 'Transparent PNG post',
    mediaUrl: 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/transparent.png'
  });
  assert.equal(
    igPublishedImageUrls[0],
    'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/transparent.png?tr=f-jpg,q-85,bg-FFFFFF'
  );

  // Opaque PNG -> Instagram receives ?tr=f-jpg,q-85
  await adapter.publishLivePost({
    platform: 'Instagram Business',
    externalAccountId: 'ig_200',
    accessToken: 'tok',
    caption: 'Opaque PNG post',
    mediaUrl: 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/opaque.png'
  });
  assert.equal(
    igPublishedImageUrls[1],
    'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/opaque.png?tr=f-jpg,q-85'
  );

  // Facebook Pages receives ORIGINAL URL untouched
  await adapter.publishLivePost({
    platform: 'Facebook Pages',
    externalAccountId: 'page_100',
    accessToken: 'tok',
    caption: 'FB PNG post',
    mediaUrl: 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/transparent.png'
  });
  assert.equal(fbPublishedImageUrls[0], 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/transparent.png');

  // 7. Inaccessible transformed URL fails gracefully and surfaces ik-error header
  const mockFetchIkErr = async () => new Response('', {
    status: 404,
    headers: { 'ik-error': 'ENOENT - Resource not found at any upstream origin' }
  });
  await assert.rejects(
    () => prepareMediaForPlatform({
      platform: 'Instagram Business',
      mediaUrl: 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/opaque.png',
      fetchImpl: mockFetchIkErr
    }),
    /ENOENT - Resource not found/
  );
  mockTransformedStatus = 200;

  // 8. Wrong Content-Type fails gracefully
  mockTransformedContentType = 'image/png';
  await assert.rejects(
    () => prepareMediaForPlatform({
      platform: 'Instagram Business',
      mediaUrl: 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/opaque.png',
      fetchImpl: mockFetch
    }),
    /image\/jpeg content-type/
  );
  mockTransformedContentType = 'image/jpeg';

  // 9. Oversized (>8 MB) fails gracefully
  mockTransformedSize = String(9 * 1024 * 1024);
  await assert.rejects(
    () => prepareMediaForPlatform({
      platform: 'Instagram Business',
      mediaUrl: 'https://ik.imagekit.io/Rishi/BrandPilot_Post_DAM/posts/opaque.png',
      fetchImpl: mockFetch
    }),
    /exceeds the 8 MB limit/
  );

  console.log('ALL INSTAGRAM IMAGEKIT TRANSFORMATION CHECKS PASSED.');
}

run().catch(err => {
  console.error('Instagram transformation test failed:', err);
  process.exit(1);
});
