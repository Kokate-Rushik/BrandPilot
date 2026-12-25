import ImageKit from '@imagekit/nodejs';

const MAX_INSTAGRAM_JPEG_BYTES = 8 * 1024 * 1024; // 8 MB
const DEFAULT_TRANSPARENT_BG = (process.env.IMAGEKIT_IG_BG_COLOR || 'FFFFFF').replace(/^#/, '');
const TRANSFORMABLE_EXTS = new Set(['.png', '.webp', '.gif', '.avif', '.heic', '.bmp', '.tiff']);

let helperClient = null;
function getUrlHelper() {
  if (!helperClient) {
    helperClient = new ImageKit({ privateKey: process.env.IMAGEKIT_PRIVATE_KEY || 'url-helper' });
  }
  return helperClient.helper;
}

/**
 * Inspects a PNG buffer for alpha channel (colorType 4 or 6) or tRNS transparency chunk.
 */
export function hasPngTransparency(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 29) return false;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (buffer[i] !== sig[i]) return false;
  }
  const colorType = buffer[25];
  if (colorType === 4 || colorType === 6) return true;

  // Scan chunks after IHDR (starts at offset 8) for tRNS before IDAT
  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'tRNS') return true;
    if (type === 'IDAT' || type === 'IEND') break;
    offset += 12 + length;
  }
  return false;
}

export function isImageKitUrl(url) {
  try {
    const parsed = new URL(String(url || '').trim());
    const configured = process.env.IMAGEKIT_URL_ENDPOINT ? new URL(process.env.IMAGEKIT_URL_ENDPOINT) : null;
    if (configured && parsed.origin === configured.origin) {
      return true;
    }
    return parsed.hostname === 'ik.imagekit.io';
  } catch {
    return false;
  }
}

export function splitImageKitUrl(url) {
  const parsed = new URL(String(url).trim());
  const configured = process.env.IMAGEKIT_URL_ENDPOINT
    ? process.env.IMAGEKIT_URL_ENDPOINT.trim().replace(/\/+$/, '')
    : null;

  if (configured && url.startsWith(configured)) {
    const rest = url.slice(configured.length).split('?')[0];
    return { urlEndpoint: configured, filePath: rest.startsWith('/') ? rest : `/${rest}` };
  }

  // Standard ik.imagekit.io/<imagekit_id>/<file_path>
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parsed.hostname === 'ik.imagekit.io' && parts.length >= 2) {
    const urlEndpoint = `${parsed.origin}/${parts[0]}`;
    const filePath = `/${parts.slice(1).join('/')}`;
    return { urlEndpoint, filePath };
  }

  return { urlEndpoint: parsed.origin, filePath: parsed.pathname };
}

function getPathnameExt(url) {
  try {
    const pathname = new URL(String(url)).pathname;
    const dot = pathname.lastIndexOf('.');
    return dot === -1 ? '' : pathname.slice(dot).toLowerCase();
  } catch {
    return '';
  }
}

export function buildInstagramJpegUrl(originalUrl, { hasTransparency = false, background = DEFAULT_TRANSPARENT_BG } = {}) {
  const ext = getPathnameExt(originalUrl);
  if (ext === '.jpg' || ext === '.jpeg') {
    return originalUrl;
  }
  if (!isImageKitUrl(originalUrl)) {
    throw new Error('Non-JPEG images must be hosted on ImageKit for automatic Instagram JPEG conversion.');
  }

  const { urlEndpoint, filePath } = splitImageKitUrl(originalUrl);
  const transform = { format: 'jpg', quality: 85 };
  if (hasTransparency && background) {
    transform.background = String(background).replace(/^#/, '');
  }

  return getUrlHelper().buildSrc({
    urlEndpoint,
    src: filePath,
    transformation: [transform]
  });
}

export async function prepareMediaForPlatform({
  platform,
  mediaUrl,
  fetchImpl = fetch,
  background = DEFAULT_TRANSPARENT_BG
}) {
  if (!mediaUrl || !String(mediaUrl).trim()) {
    if (platform === 'Instagram Business') {
      throw new Error('Instagram Business publishing requires a publicly reachable image URL.');
    }
    return { deliveryUrl: mediaUrl, originalUrl: mediaUrl, transformed: false, hasTransparency: false };
  }

  // Keep original URLs for all non-Instagram platforms
  if (platform !== 'Instagram Business') {
    return { deliveryUrl: mediaUrl, originalUrl: mediaUrl, transformed: false, hasTransparency: false };
  }

  let parsed;
  try {
    parsed = new URL(String(mediaUrl).trim());
  } catch {
    throw new Error('Instagram Business requires a valid public HTTP/HTTPS image_url (localhost/relative paths are rejected).');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Instagram image_url must use HTTP or HTTPS.');
  }
  if (['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    throw new Error('Instagram image_url cannot point to localhost or 127.0.0.1; Meta servers must fetch it publicly.');
  }

  const ext = getPathnameExt(mediaUrl);
  const isJpeg = ext === '.jpg' || ext === '.jpeg';
  const canTransform = isImageKitUrl(mediaUrl) && (TRANSFORMABLE_EXTS.has(ext) || ext === '');
  if (!isJpeg && !canTransform) {
    throw new Error('Instagram Graph API supports JPEG (.jpg / .jpeg) URLs or ImageKit-hosted PNG/WebP images.');
  }

  let hasTransparency = false;
  if (!isJpeg && ext === '.png') {
    try {
      const origRes = await fetchImpl(mediaUrl, { method: 'GET' });
      if (origRes.ok) {
        const arrBuf = await origRes.arrayBuffer();
        hasTransparency = hasPngTransparency(Buffer.from(arrBuf));
      }
    } catch {
      // If original PNG inspection fails, fall back cleanly; delivery verification below catches inaccessible URLs
    }
  }

  const deliveryUrl = isJpeg
    ? mediaUrl
    : buildInstagramJpegUrl(mediaUrl, { hasTransparency, background });

  // Verify transformed/delivery URL via GET: HTTP 200, ik-error header, image/jpeg, JPEG magic bytes, and <= 8 MB
  let checkRes;
  try {
    checkRes = await fetchImpl(deliveryUrl, { method: 'GET' });
  } catch (err) {
    throw new Error(`Instagram media transformation check failed: ${err.message}`);
  }

  if (!checkRes.ok) {
    const ikError = checkRes.headers.get('ik-error');
    const detail = ikError ? ` (${ikError})` : '';
    throw new Error(`Instagram media URL is not publicly accessible (HTTP ${checkRes.status})${detail}.`);
  }

  const contentType = (checkRes.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('image/jpeg') && !contentType.includes('image/jpg')) {
    throw new Error(`Instagram requires image/jpeg content-type, but received "${contentType || 'unknown'}".`);
  }

  const contentLen = Number(checkRes.headers.get('content-length') || 0);
  if (contentLen > MAX_INSTAGRAM_JPEG_BYTES) {
    throw new Error(`Instagram JPEG image exceeds the 8 MB limit (${contentLen} bytes).`);
  }

  const bodyBuf = Buffer.from(await checkRes.arrayBuffer());
  if (bodyBuf.length > MAX_INSTAGRAM_JPEG_BYTES) {
    throw new Error(`Instagram JPEG image exceeds the 8 MB limit (${bodyBuf.length} bytes).`);
  }
  if (bodyBuf.length >= 3 && !(bodyBuf[0] === 0xff && bodyBuf[1] === 0xd8 && bodyBuf[2] === 0xff)) {
    throw new Error('Instagram delivery URL did not return valid JPEG binary data.');
  }

  return {
    deliveryUrl,
    originalUrl: mediaUrl,
    transformed: !isJpeg,
    hasTransparency
  };
}
