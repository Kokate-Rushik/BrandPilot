import crypto from 'node:crypto';

const MIN_KEY_LENGTH = 16;

export function isEncryptionConfigured() {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  return Boolean(raw && raw.trim().length >= MIN_KEY_LENGTH);
}

function getEncryptionKey() {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw || raw.trim().length < MIN_KEY_LENGTH) {
    throw new Error(`TOKEN_ENCRYPTION_KEY must be configured (minimum ${MIN_KEY_LENGTH} characters) to encrypt/decrypt live tokens.`);
  }
  return crypto.createHash('sha256').update(raw.trim(), 'utf8').digest();
}

export function encryptToken(plaintext) {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptToken(payload) {
  if (!payload) return '';
  const parts = String(payload).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted token payload.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}
