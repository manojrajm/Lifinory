import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Directory, File, Paths } from 'expo-file-system';
import type { DocumentDetailResponse } from './api';
import {
  decryptFileToCache,
  readBinaryBytes,
  sealBytesForOfflineCache,
} from './e2eeService';

const OFFLINE_INDEX_KEY = 'lifnory_offline_vault_index_v1';

export interface OfflinePinnedDoc {
  docId: string;
  displayName: string;
  categoryId?: string;
  categoryName: string;
  documentType: string;
  originalFilename?: string;
  contentType?: string;
  sizeBytes: number;
  expiryDate?: string;
  isEncrypted: boolean;
  wrappedDek: string;
  ivBase64: string;
  localUri: string;
  pinnedAt: string;
}

async function readIndex(): Promise<OfflinePinnedDoc[]> {
  try {
    const raw =
      Platform.OS === 'web'
        ? localStorage.getItem(OFFLINE_INDEX_KEY)
        : await SecureStore.getItemAsync(OFFLINE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeIndex(items: OfflinePinnedDoc[]): Promise<void> {
  const serialized = JSON.stringify(items);
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(OFFLINE_INDEX_KEY, serialized);
    } catch {}
    return;
  }
  await SecureStore.setItemAsync(OFFLINE_INDEX_KEY, serialized);
}

function getOfflineDirectory(): Directory {
  const dir = new Directory(Paths.document, 'offline_vault');
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
  return dir;
}

export async function listOfflineDocuments(): Promise<OfflinePinnedDoc[]> {
  const items = await readIndex();
  if (Platform.OS === 'web') return [];
  return items.filter((item) => {
    try {
      return new File(item.localUri).exists;
    } catch {
      return false;
    }
  });
}

export async function getOfflineDocument(docId: string): Promise<OfflinePinnedDoc | null> {
  if (Platform.OS === 'web') return null;
  const items = await readIndex();
  const match = items.find((i) => i.docId === docId);
  if (!match) return null;
  try {
    return new File(match.localUri).exists ? match : null;
  } catch {
    return null;
  }
}

/**
 * Downloads the document from S3 (keeping ciphertext encrypted at rest or sealing unencrypted
 * downloads under the device Vault Master Key) into the app's private offline vault directory.
 */
export async function pinDocumentOffline(
  doc: DocumentDetailResponse,
  categoryName: string,
  downloadUrl: string
): Promise<OfflinePinnedDoc> {
  if (Platform.OS === 'web') {
    throw new Error('Offline Vault pinning is available on mobile devices.');
  }

  const offlineDir = getOfflineDirectory();
  const destFile = new File(offlineDir, `${doc.id}.vault`);

  let wrappedDek = doc.wrappedDek || '';
  let ivBase64 = doc.ivBase64 || '';

  if (doc.encrypted && wrappedDek && ivBase64) {
    // Ciphertext in S3 is already AES-256-GCM encrypted; store encrypted blob directly
    await File.downloadFileAsync(downloadUrl, destFile, { idempotent: true });
  } else {
    // Download legacy plaintext file to temp cache, encrypt locally under VMK, then remove temp cache
    const tempFile = new File(Paths.cache, `pin_tmp_${doc.id}_${Date.now()}.bin`);
    await File.downloadFileAsync(downloadUrl, tempFile, { idempotent: true });
    const rawBytes = await readBinaryBytes(tempFile.uri);
    try {
      tempFile.delete();
    } catch {}

    const sealed = await sealBytesForOfflineCache(rawBytes);
    wrappedDek = sealed.wrappedDek;
    ivBase64 = sealed.ivBase64;
    destFile.create({ overwrite: true });
    await destFile.write(sealed.ciphertext);
  }

  const entry: OfflinePinnedDoc = {
    docId: doc.id,
    displayName: doc.displayName,
    categoryId: doc.categoryId,
    categoryName,
    documentType: doc.documentType,
    originalFilename: doc.originalFilename,
    contentType: doc.contentType,
    sizeBytes: doc.sizeBytes,
    expiryDate: doc.expiryDate,
    isEncrypted: true,
    wrappedDek,
    ivBase64,
    localUri: destFile.uri,
    pinnedAt: new Date().toISOString(),
  };

  const current = await readIndex();
  const next = [entry, ...current.filter((i) => i.docId !== doc.id)];
  await writeIndex(next);
  return entry;
}

export async function openOfflineDecryptedCacheUri(item: OfflinePinnedDoc): Promise<string> {
  const filename = item.originalFilename || `${item.displayName}.bin`;
  return decryptFileToCache(item.localUri, filename, item.wrappedDek, item.ivBase64);
}

export async function unpinDocumentOffline(docId: string): Promise<void> {
  const items = await readIndex();
  const target = items.find((i) => i.docId === docId);
  if (target && Platform.OS !== 'web') {
    try {
      const f = new File(target.localUri);
      if (f.exists) f.delete();
    } catch {}
  }
  await writeIndex(items.filter((i) => i.docId !== docId));
}

export async function clearAllOfflineDocuments(): Promise<void> {
  const items = await readIndex();
  if (Platform.OS !== 'web') {
    for (const item of items) {
      try {
        const f = new File(item.localUri);
        if (f.exists) f.delete();
      } catch {}
    }
    try {
      const dir = new Directory(Paths.document, 'offline_vault');
      if (dir.exists) dir.delete();
    } catch {}
  }
  await writeIndex([]);
}
