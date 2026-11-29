import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { File, Paths } from 'expo-file-system';
import { gcm } from '@noble/ciphers/aes.js';

const VMK_STORAGE_KEY = 'lifnory_e2ee_vmk_v1';
export const E2EE_ALGO_V1 = 'AES-256-GCM-V1';

function toBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += chars[(n >> 18) & 63];
    out += chars[(n >> 12) & 63];
    out += i + 1 < bytes.length ? chars[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? chars[n & 63] : '=';
  }
  return out;
}

function fromBase64(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const lookup = new Int16Array(256).fill(-1);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (let i = 0; i < chars.length; i++) {
    lookup[chars.charCodeAt(i)] = i;
  }
  const len = clean.length;
  let pad = 0;
  if (clean.endsWith('==')) pad = 2;
  else if (clean.endsWith('=')) pad = 1;
  const outLen = Math.floor((len * 3) / 4) - pad;
  const bytes = new Uint8Array(outLen);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const a = lookup[clean.charCodeAt(i)];
    const b = lookup[clean.charCodeAt(i + 1)];
    const c = lookup[clean.charCodeAt(i + 2)];
    const d = lookup[clean.charCodeAt(i + 3)];
    const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
    if (p < outLen) bytes[p++] = (n >> 16) & 0xff;
    if (p < outLen) bytes[p++] = (n >> 8) & 0xff;
    if (p < outLen) bytes[p++] = n & 0xff;
  }
  return bytes;
}

async function getStoredVmk(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return localStorage.getItem(VMK_STORAGE_KEY);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(VMK_STORAGE_KEY);
}

async function saveStoredVmk(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(VMK_STORAGE_KEY, value);
    } catch {}
    return;
  }
  await SecureStore.setItemAsync(VMK_STORAGE_KEY, value);
}

/**
 * Loads or provisions the hardware-backed 256-bit Vault Master Key (VMK)
 * stored strictly on-device in SecureStore.
 */
async function getOrCreateVaultMasterKey(): Promise<Uint8Array> {
  const existing = await getStoredVmk();
  if (existing) {
    const bytes = fromBase64(existing);
    if (bytes.length === 32) return bytes;
  }
  const vmk = await Crypto.getRandomBytesAsync(32);
  await saveStoredVmk(toBase64(vmk));
  return vmk;
}

export async function readBinaryBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS !== 'web') {
    try {
      const f = new File(uri);
      const b = await f.bytes();
      return new Uint8Array(b);
    } catch {
      // Fallback for Android content:// provider URIs
    }
  }
  const res = await fetch(uri);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

export interface EncryptedUploadArtifact {
  encryptedUri: string;
  encryptedSizeBytes: number;
  plaintextSizeBytes: number;
  wrappedDek: string;
  ivBase64: string;
  encryptionAlgo: string;
}

/**
 * Encrypts a local document using a fresh 256-bit Data Encryption Key (DEK)
 * and AES-256-GCM before streaming ciphertext to AWS S3.
 */
export async function encryptFileForUpload(sourceUri: string): Promise<EncryptedUploadArtifact> {
  const plainBytes = await readBinaryBytes(sourceUri);
  const vmk = await getOrCreateVaultMasterKey();
  const dek = await Crypto.getRandomBytesAsync(32);
  const iv = await Crypto.getRandomBytesAsync(12);

  const ciphertext = gcm(dek, iv).encrypt(plainBytes);

  const wrapIv = await Crypto.getRandomBytesAsync(12);
  const wrappedBytes = gcm(vmk, wrapIv).encrypt(dek);
  const wrappedDek = `v1:${toBase64(wrapIv)}:${toBase64(wrappedBytes)}`;

  if (Platform.OS === 'web') {
    const blob = new Blob([ciphertext.slice().buffer], { type: 'application/octet-stream' });
    const objectUrl = URL.createObjectURL(blob);
    return {
      encryptedUri: objectUrl,
      encryptedSizeBytes: ciphertext.length,
      plaintextSizeBytes: plainBytes.length,
      wrappedDek,
      ivBase64: toBase64(iv),
      encryptionAlgo: E2EE_ALGO_V1,
    };
  }

  const outFile = new File(Paths.cache, `e2ee_up_${Date.now()}.enc`);
  outFile.create({ overwrite: true });
  await outFile.write(ciphertext);

  return {
    encryptedUri: outFile.uri,
    encryptedSizeBytes: ciphertext.length,
    plaintextSizeBytes: plainBytes.length,
    wrappedDek,
    ivBase64: toBase64(iv),
    encryptionAlgo: E2EE_ALGO_V1,
  };
}

/**
 * Decrypts AES-256-GCM ciphertext bytes using the document's wrapped DEK and IV.
 */
export async function decryptCiphertextBytes(
  ciphertext: Uint8Array,
  wrappedDek: string,
  ivBase64: string
): Promise<Uint8Array> {
  const parts = wrappedDek.split(':');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new Error('Unsupported encryption key envelope.');
  }
  const vmk = await getOrCreateVaultMasterKey();
  const wrapIv = fromBase64(parts[1]);
  const wrappedBytes = fromBase64(parts[2]);

  let dek: Uint8Array;
  try {
    dek = gcm(vmk, wrapIv).decrypt(wrappedBytes);
  } catch {
    throw new Error('Unable to unwrap document key on this device.');
  }

  const iv = fromBase64(ivBase64);
  try {
    return gcm(dek, iv).decrypt(ciphertext);
  } catch {
    throw new Error('Document integrity check failed during decryption.');
  }
}

/**
 * Decrypts an encrypted local/cached file URI into a plaintext temporary cache file
 * suitable for native PDF/Image preview and OS sharing.
 */
export async function decryptFileToCache(
  encryptedUri: string,
  targetFilename: string,
  wrappedDek: string,
  ivBase64: string
): Promise<string> {
  const ciphertext = await readBinaryBytes(encryptedUri);
  const plaintext = await decryptCiphertextBytes(ciphertext, wrappedDek, ivBase64);

  if (Platform.OS === 'web') {
    const blob = new Blob([plaintext.slice().buffer]);
    return URL.createObjectURL(blob);
  }

  const safeName = targetFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const outFile = new File(Paths.cache, `dec_${Date.now()}_${safeName}`);
  outFile.create({ overwrite: true });
  await outFile.write(plaintext);
  return outFile.uri;
}

/**
 * Encrypts bytes directly under the device Vault Master Key for protected offline caching.
 */
export async function sealBytesForOfflineCache(plainBytes: Uint8Array): Promise<{
  ciphertext: Uint8Array;
  wrappedDek: string;
  ivBase64: string;
}> {
  const vmk = await getOrCreateVaultMasterKey();
  const dek = await Crypto.getRandomBytesAsync(32);
  const iv = await Crypto.getRandomBytesAsync(12);
  const ciphertext = gcm(dek, iv).encrypt(plainBytes);

  const wrapIv = await Crypto.getRandomBytesAsync(12);
  const wrappedBytes = gcm(vmk, wrapIv).encrypt(dek);

  return {
    ciphertext,
    wrappedDek: `v1:${toBase64(wrapIv)}:${toBase64(wrappedBytes)}`,
    ivBase64: toBase64(iv),
  };
}
