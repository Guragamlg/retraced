/**
 * Client side vault cryptography.
 *
 * The rule this file exists to enforce: a biometric template is encrypted in
 * the tab, and only ciphertext ever leaves it. There is no key escrow, no key
 * upload and no server side decryption path, so a database leak yields bytes
 * that nobody, including this application's own backend, can read.
 *
 * What is stored in Supabase, per enrolled subject:
 *
 *   ciphertext  AES-256-GCM output, base64
 *   iv          96 bit random nonce, base64, fresh per write
 *   salt        only when a passphrase wraps the vault key
 *   key_origin  "generated" or "passphrase", metadata only
 *
 * The 256 bit vault key itself never appears in any row. It lives in this
 * browser's IndexedDB, and leaves only when the user explicitly exports a
 * backup, writes one under a passphrase, or imports one.
 */

const DB_NAME = "retraced-vault";
const DB_VERSION = 1;
const STORE = "keys";
const KEY_ID = "vault-key";
/** A device that lost IndexedDB can still re-unwrap from a remembered passphrase. */
const PASSPHRASE_KEY_ID = "vault-passphrase";

export type KeyOrigin = "generated" | "passphrase";

export type VaultKeyState = {
  /** False until a key exists in this browser. */
  ready: boolean;
  origin: KeyOrigin | null;
  /** True when the wrapped key can be recovered from a passphrase. */
  passphraseBacked: boolean;
  createdAt: number | null;
};

export type SealedPayload = {
  ciphertext: string;
  iv: string;
  algorithm: "AES-256-GCM";
};

/* ------------------------------------------------------------------ idb */

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The vault store is unavailable."));
  });
}

function readRecord<T>(key: string): Promise<T | null> {
  return openDatabase().then(
    (db) =>
      new Promise<T | null>((resolve, reject) => {
        const transaction = db.transaction(STORE, "readonly");
        const request = transaction.objectStore(STORE).get(key);
        request.onsuccess = () => resolve((request.result as T) ?? null);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      }),
  );
}

function writeRecord(key: string, value: unknown): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, "readwrite");
        transaction.objectStore(STORE).put(value, key);
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onerror = () => reject(transaction.error);
      }),
  );
}

function deleteRecord(key: string): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, "readwrite");
        transaction.objectStore(STORE).delete(key);
        transaction.oncomplete = () => {
          db.close();
          resolve();
        };
        transaction.onerror = () => reject(transaction.error);
      }),
  );
}

/* ------------------------------------------------------------- codecs */

export function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode(...view.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* --------------------------------------------------------------- keys */

/**
 * 256 bit AES-GCM key.
 *
 * Extractable on purpose. A non extractable key cannot be backed up and cannot
 * be wrapped under a passphrase, so a cleared site would strand every row in the
 * vault with no recovery path at all. The trade is deliberate: the bytes exist
 * inside this tab for the length of a backup call and nowhere else. They are
 * never transmitted, never logged, and never written outside IndexedDB.
 */
function generateKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]) as Promise<CryptoKey>;
}

/**
 * Derives a key from a passphrase.
 *
 * PBKDF2 with SHA-256 and 310,000 iterations, which is the OWASP guidance for
 * this construction. The salt is random per vault and stored beside the wrapped
 * key, never derived from the passphrase.
 */
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase) as unknown as BufferSource,
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as unknown as BufferSource, iterations: 310_000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function createVaultKey(passphrase?: string): Promise<VaultKeyState> {
  const key = await generateKey();
  const now = Date.now();
  await writeRecord(KEY_ID, { key, origin: passphrase ? "passphrase" : "generated", createdAt: now });

  if (passphrase) {
    await wrapWithPassphrase(key, passphrase);
  } else {
    await deleteRecord(PASSPHRASE_KEY_ID);
  }

  return {
    ready: true,
    origin: passphrase ? "passphrase" : "generated",
    passphraseBacked: Boolean(passphrase),
    createdAt: now,
  };
}

/**
 * Wraps the vault key under a passphrase derived key.
 *
 * The wrapped bytes are what a backup file carries, and what lets the same
 * vault be opened on a second device from the passphrase alone.
 */
async function wrapWithPassphrase(vaultKey: CryptoKey, passphrase: string) {
  const raw = await exportRawKey(vaultKey);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveKey(passphrase, salt);
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    wrappingKey,
    raw as unknown as BufferSource,
  );
  await writeRecord(PASSPHRASE_KEY_ID, {
    wrapped: toBase64(wrapped),
    salt: toBase64(salt),
    iv: toBase64(iv),
    createdAt: Date.now(),
  });
}

/**
 * Exports the raw bytes of a key, for a passphrase wrapped backup.
 *
 * The caller must not persist or transmit the result. Every call site either
 * seals it under a derived key or base64s it into a file the user asked for.
 */
async function exportRawKey(key: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey("raw", key);
}

export async function getVaultKey(): Promise<CryptoKey | null> {
  const record = await readRecord<{ key: CryptoKey }>(KEY_ID);
  return record?.key ?? null;
}

export async function getVaultState(): Promise<VaultKeyState> {
  const record = await readRecord<{ origin: KeyOrigin; createdAt: number }>(KEY_ID);
  if (!record) return { ready: false, origin: null, passphraseBacked: false, createdAt: null };
  const wrapped = await readRecord<{ wrapped: string }>(PASSPHRASE_KEY_ID);
  return {
    ready: true,
    origin: record.origin,
    passphraseBacked: Boolean(wrapped?.wrapped),
    createdAt: record.createdAt,
  };
}

/** Recovers a vault on a device that has never seen it, from passphrase alone. */
export async function unlockWithPassphrase(passphrase: string, salt: string, iv: string, wrapped: string) {
  const wrappingKey = await deriveKey(passphrase, fromBase64(salt));
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(iv) as unknown as BufferSource },
    wrappingKey,
    fromBase64(wrapped) as unknown as BufferSource,
  );
  const key = await crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  await writeRecord(KEY_ID, { key, origin: "passphrase", createdAt: Date.now() });
  await writeRecord(PASSPHRASE_KEY_ID, { wrapped, salt, iv, createdAt: Date.now() });
  return key;
}

export type VaultBackup = {
  format: "retraced-vault-backup";
  version: 1;
  createdAt: string;
  note: string;
  /** Raw key bytes, base64. This file is the key: treat it as a secret. */
  key: string;
  /** Passphrase wrapped copy, when one exists. */
  wrapped: { wrapped: string; salt: string; iv: string } | null;
};

export async function exportVaultBackup(passphrase?: string): Promise<VaultBackup> {
  const key = await getVaultKey();
  if (!key) throw new Error("There is no vault key in this browser to export.");

  // Re-wrap from a known passphrase if one was supplied, so the backup is
  // portable even when the key was generated without one.
  let wrapped: VaultBackup["wrapped"] = null;
  if (passphrase) {
    const raw = await copyKeyBytes(key);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrappingKey = await deriveKey(passphrase, salt);
    const sealed = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      wrappingKey,
      raw as unknown as BufferSource,
    );
    wrapped = { wrapped: toBase64(sealed), salt: toBase64(salt), iv: toBase64(iv) };
  } else {
    const stored = await readRecord<{ wrapped: string; salt: string; iv: string }>(PASSPHRASE_KEY_ID);
    if (stored) wrapped = { wrapped: stored.wrapped, salt: stored.salt, iv: stored.iv };
  }

  return {
    format: "retraced-vault-backup",
    version: 1,
    createdAt: new Date().toISOString(),
    note: "Contains the key that decrypts your encrypted subjects. Keep it offline.",
    key: toBase64(await copyKeyBytes(key)),
    wrapped,
  };
}

/** Copies the key bytes, for a backup file. */
export async function copyKeyBytes(key: CryptoKey): Promise<ArrayBuffer> {
  return crypto.subtle.exportKey("raw", key);
}

export async function importVaultBackup(backup: VaultBackup): Promise<VaultKeyState> {
  if (backup?.format !== "retraced-vault-backup" || backup.version !== 1) {
    throw new Error("That file is not a Retraced vault backup.");
  }
  const raw = fromBase64(backup.key);
  if (raw.length !== 32) throw new Error("The backup key is not 256 bits.");
  const key = await crypto.subtle.importKey("raw", raw as unknown as BufferSource, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  const createdAt = Date.now();
  await writeRecord(KEY_ID, { key, origin: backup.wrapped ? "passphrase" : "generated", createdAt });
  if (backup.wrapped) {
    await writeRecord(PASSPHRASE_KEY_ID, { ...backup.wrapped, createdAt });
  }
  return {
    ready: true,
    origin: backup.wrapped ? "passphrase" : "generated",
    passphraseBacked: Boolean(backup.wrapped),
    createdAt,
  };
}

export async function forgetVaultKey(): Promise<void> {
  await deleteRecord(KEY_ID);
  await deleteRecord(PASSPHRASE_KEY_ID);
}

/* ------------------------------------------------------------ sealing */

/**
 * Encrypts a payload with a fresh random 96 bit IV.
 *
 * A new IV per write is not a nicety. GCM loses its integrity guarantee the
 * moment one nonce is reused under one key, so the IV is generated here, never
 * derived, and never reused across rows.
 */
export async function sealJson(key: CryptoKey, payload: unknown): Promise<SealedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource, tagLength: 128 },
    key,
    bytes as unknown as BufferSource,
  );
  return { ciphertext: toBase64(sealed), iv: toBase64(iv), algorithm: "AES-256-GCM" };
}

/** Decrypts, and lets a tampered or wrong key row throw rather than silently fail. */
export async function openJson<T>(key: CryptoKey, sealed: SealedPayload): Promise<T> {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(sealed.iv) as unknown as BufferSource, tagLength: 128 },
    key,
    fromBase64(sealed.ciphertext) as unknown as BufferSource,
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

/** A short fingerprint of the key, safe to show, useless for decryption. */
export async function keyFingerprint(key: CryptoKey): Promise<string> {
  const raw = await copyKeyBytes(key);
  const digest = await crypto.subtle.digest("SHA-256", raw);
  return toBase64(new Uint8Array(digest)).replace(/[^A-Za-z0-9]/g, "").slice(0, 12);
}

/** True when this browser can do the thing at all. */
export function vaultSupported() {
  return (
    typeof window !== "undefined" &&
    typeof crypto !== "undefined" &&
    Boolean(crypto.subtle) &&
    typeof indexedDB !== "undefined" &&
    // SubtleCrypto is gated to secure contexts, so a plain http origin on a
    // phone on the LAN would otherwise fail with a confusing TypeError.
    (window.isSecureContext || window.location.hostname === "localhost")
  );
}
