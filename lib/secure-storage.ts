export interface StoredUserProfile {
  id: string;
  email: string;
  username?: string;
  displayName?: string;
  avatarUrl?: string | null;
  isVerified?: boolean;
  isStaff: boolean;
  badges?: string[];
}

export interface StoredAuthSession {
  accessToken: string;
  refreshToken: string;
  userId: string;
  email: string;
  isStaff: boolean;
  sessionId?: string;
  profile?: StoredUserProfile;
  syncedAt: string;
}

const STORAGE_KEY = "relay_auth_vault";
const IDB_NAME = "relay_secure_keystore";
const IDB_STORE = "keys";
const IDB_KEY_ID = "vault-v1";
const SYNC_EVENT = "relay-auth-sync";

interface EncryptedEnvelope {
  v: 1;
  iv: string;
  ct: string;
}

let memoryFallbackKey: CryptoKey | null = null;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(encoded: string): Uint8Array<ArrayBuffer> {
  const binary = atob(encoded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeyDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readStoredKey(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(IDB_KEY_ID);
    req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function writeStoredKey(db: IDBDatabase, key: CryptoKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    const req = tx.objectStore(IDB_STORE).put(key, IDB_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function getVaultKey(): Promise<CryptoKey> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    throw new Error("Web Crypto API unavailable");
  }

  if (typeof indexedDB !== "undefined") {
    try {
      const db = await openKeyDatabase();
      const existing = await readStoredKey(db);
      if (existing) {
        db.close();
        return existing;
      }
      const generated = await window.crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );
      await writeStoredKey(db, generated);
      db.close();
      return generated;
    } catch {
      // Fallback to non-extractable in-memory key if IndexedDB is blocked
    }
  }

  if (!memoryFallbackKey) {
    memoryFallbackKey = await window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }
  return memoryFallbackKey;
}

function notifyAuthSync(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SYNC_EVENT));
  }
}

export async function saveAuthSession(
  session: StoredAuthSession
): Promise<void> {
  if (typeof window === "undefined") return;

  const key = await getVaultKey();
  const ivBuffer = new ArrayBuffer(12);
  const iv = window.crypto.getRandomValues(new Uint8Array(ivBuffer));
  const encoded = new TextEncoder().encode(JSON.stringify(session));

  const ciphertext = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );

  const envelope: EncryptedEnvelope = {
    v: 1,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ciphertext)),
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  notifyAuthSync();
}

export async function loadAuthSession(): Promise<StoredAuthSession | null> {
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as EncryptedEnvelope;
    if (!parsed || parsed.v !== 1 || !parsed.iv || !parsed.ct) {
      return null;
    }

    const key = await getVaultKey();
    const decrypted = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(parsed.iv) },
      key,
      fromBase64(parsed.ct)
    );

    const json = new TextDecoder().decode(decrypted);
    const session = JSON.parse(json) as StoredAuthSession;
    if (!session?.accessToken) return null;
    return session;
  } catch {
    // Key mismatch or corrupted ciphertext — clear cleanly
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  notifyAuthSync();
}

export function subscribeAuthSession(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      callback();
    }
  };

  window.addEventListener(SYNC_EVENT, callback);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(SYNC_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}
