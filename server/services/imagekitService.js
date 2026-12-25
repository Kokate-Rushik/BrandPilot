import ImageKit, { toFile } from '@imagekit/nodejs';

export const DAM_ROOT = '/BrandPilot_Post_DAM';
export const REQUIRED_SUBFOLDERS = ['posts', 'campaigns', 'deliverables'];
export const PURPOSE_FOLDERS = {
  posts: `${DAM_ROOT}/posts/`,
  campaigns: `${DAM_ROOT}/campaigns/`,
  deliverables: `${DAM_ROOT}/deliverables/`
};

export function isImageKitConfigured() {
  return Boolean(
    process.env.IMAGEKIT_PRIVATE_KEY &&
    process.env.IMAGEKIT_PRIVATE_KEY.trim() &&
    process.env.IMAGEKIT_URL_ENDPOINT &&
    process.env.IMAGEKIT_URL_ENDPOINT.trim()
  );
}

export function getImageKitClient() {
  if (!isImageKitConfigured()) {
    throw new Error('ImageKit is not configured (requires IMAGEKIT_PRIVATE_KEY and IMAGEKIT_URL_ENDPOINT).');
  }
  return new ImageKit({
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY.trim()
  });
}

/**
 * Verifies that /BrandPilot_Post_DAM exists (never creates a duplicate root)
 * and creates only missing subfolders among posts, campaigns, deliverables.
 */
export async function ensureDamFolders(client = getImageKitClient()) {
  const rootFolders = await client.assets.list({ path: '/', type: 'folder' });
  const rootExists = (rootFolders || []).some(
    f => f.folderPath === DAM_ROOT || f.name === 'BrandPilot_Post_DAM'
  );
  if (!rootExists) {
    throw new Error(`Required ImageKit root folder "${DAM_ROOT}" does not exist.`);
  }

  const existingSubs = await client.assets.list({ path: `${DAM_ROOT}/`, type: 'folder' });
  const existingNames = new Set((existingSubs || []).map(f => f.name));
  const created = [];

  for (const name of REQUIRED_SUBFOLDERS) {
    if (!existingNames.has(name)) {
      await client.folders.create({
        folderName: name,
        parentFolderPath: `${DAM_ROOT}/`
      });
      created.push(name);
    }
  }

  return {
    rootFolder: DAM_ROOT,
    existingSubfolders: [...existingNames],
    createdSubfolders: created
  };
}

export async function uploadToImageKit({ buffer, fileName, mimeType, purpose = 'posts' }, client = getImageKitClient()) {
  const folder = PURPOSE_FOLDERS[purpose];
  if (!folder) {
    throw new Error(`Invalid upload purpose "${purpose}". Must be one of: ${Object.keys(PURPOSE_FOLDERS).join(', ')}`);
  }

  const uploadable = await toFile(buffer, fileName, mimeType ? { type: mimeType } : undefined);
  const response = await client.files.upload({
    file: uploadable,
    fileName,
    folder,
    useUniqueFileName: true
  });

  if (!response?.fileId || !response?.url || !response?.filePath) {
    throw new Error('ImageKit upload response was incomplete (missing fileId, url, or filePath).');
  }
  if (!String(response.filePath).startsWith(folder)) {
    throw new Error(`ImageKit uploaded to unexpected folder "${response.filePath}" instead of "${folder}".`);
  }

  return {
    fileId: response.fileId,
    url: response.url,
    filePath: response.filePath,
    name: response.name,
    size: Number(response.size ?? buffer.length),
    mimeType: mimeType || '',
    purpose,
    expectedFolder: folder,
    storageProvider: 'imagekit'
  };
}

export async function listFolderAssets({ purpose = 'posts', limit = 20, skip = 0 } = {}, client = getImageKitClient()) {
  const folder = PURPOSE_FOLDERS[purpose];
  if (!folder) {
    throw new Error(`Invalid folder purpose "${purpose}".`);
  }
  const files = await client.assets.list({
    path: folder,
    type: 'file',
    limit: Math.min(100, Math.max(1, Number(limit) || 20)),
    skip: Math.max(0, Number(skip) || 0),
    sort: 'DESC_CREATED'
  });

  return (files || []).map(f => ({
    fileId: f.fileId,
    name: f.name,
    filePath: f.filePath,
    url: f.url,
    size: f.size,
    mime: f.mime,
    isPrivateFile: Boolean(f.isPrivateFile),
    createdAt: f.createdAt
  }));
}

export async function deleteImageKitFile(fileId, client = getImageKitClient()) {
  if (!fileId) throw new Error('fileId is required.');
  await client.files.delete(String(fileId));
  return { deleted: true, fileId: String(fileId) };
}
