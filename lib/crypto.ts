/**
 * Web Crypto API End-to-End Encryption (AES-256-GCM + PBKDF2)
 * Ensures user's kasbon & piutang ledger is encrypted client-side.
 */

export interface EncryptedPayload {
  version: number;
  cipherText: string; // base64
  iv: string; // base64 (12 bytes)
  salt: string; // base64 (16 bytes)
  authCheck: string; // known token encrypted for password validation
}

const PBKDF2_ITERATIONS = 100_000;
const AUTH_VERIFY_TOKEN = 'PAYLATER_E2EE_VERIFIED_V1';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Derives an AES-GCM 256 key from a passphrase and salt using PBKDF2
 */
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts an object or string using AES-GCM
 */
export async function encryptData(data: unknown, passphrase: string): Promise<EncryptedPayload> {
  const enc = new TextEncoder();
  const plainText = typeof data === 'string' ? data : JSON.stringify(data);

  // Generate random salt and IV
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const key = await deriveKey(passphrase, salt);

  // Encrypt main data
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    enc.encode(plainText)
  );

  // Encrypt verification token
  const authIv = crypto.getRandomValues(new Uint8Array(12));
  const authBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: authIv as unknown as BufferSource },
    key,
    enc.encode(AUTH_VERIFY_TOKEN)
  );

  return {
    version: 1,
    cipherText: arrayBufferToBase64(cipherBuffer),
    iv: arrayBufferToBase64(iv.buffer),
    salt: arrayBufferToBase64(salt.buffer),
    authCheck: arrayBufferToBase64(authIv.buffer) + ':' + arrayBufferToBase64(authBuffer),
  };
}

/**
 * Decrypts an EncryptedPayload using passphrase
 */
export async function decryptData<T = unknown>(payload: EncryptedPayload, passphrase: string): Promise<T> {
  const salt = new Uint8Array(base64ToArrayBuffer(payload.salt));
  const iv = new Uint8Array(base64ToArrayBuffer(payload.iv));
  const cipherBuffer = base64ToArrayBuffer(payload.cipherText);

  const key = await deriveKey(passphrase, salt);

  // Verify authCheck token first if present
  if (payload.authCheck) {
    const [authIvB64, authCipherB64] = payload.authCheck.split(':');
    const authIv = new Uint8Array(base64ToArrayBuffer(authIvB64));
    const authCipher = base64ToArrayBuffer(authCipherB64);
    try {
      const decAuth = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: authIv as unknown as BufferSource },
        key,
        authCipher
      );
      const dec = new TextDecoder();
      if (dec.decode(decAuth) !== AUTH_VERIFY_TOKEN) {
        throw new Error('Kata sandi salah!');
      }
    } catch {
      throw new Error('Kata sandi salah atau data korup!');
    }
  }

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    cipherBuffer
  );

  const dec = new TextDecoder();
  const decryptedText = dec.decode(decryptedBuffer);

  try {
    return JSON.parse(decryptedText) as T;
  } catch {
    return decryptedText as unknown as T;
  }
}
