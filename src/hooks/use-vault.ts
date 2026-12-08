"use client";

import * as React from "react";
import type { GrayImage } from "@/lib/imaging";
import { SAMPLE_PRINTS } from "@/hooks/use-scanner";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/components/auth/auth-provider";
import {
  createVaultKey,
  exportVaultBackup,
  forgetVaultKey,
  getVaultKey,
  getVaultState,
  importVaultBackup,
  keyFingerprint,
  unlockWithPassphrase,
  vaultSupported,
  type VaultKeyState,
} from "@/lib/vault/crypto";
import {
  decryptVault,
  deleteSubject,
  enrollSubject,
  identifyInVault,
  listVaultRows,
  renameSubject,
  type DecryptedSubject,
  type IdentificationResult,
  type VaultRow,
  unreadableRows,
} from "@/lib/vault/templates";

export type VaultStatus = "unsupported" | "no-key" | "locked" | "ready";

export type EnrolStage = "idle" | "enhancing" | "describing" | "signing" | "encrypting" | "saving";

/**
 * Owns the private vault.
 *
 * Everything that touches a plaintext template happens in this hook and in the
 * two modules it calls. The rest of the interface only ever sees counts, names
 * and scores, which is the point: there is no component that could accidentally
 * render a template or send one somewhere.
 */
export function useVault() {
  const { user } = useAuth();
  const [supported, setSupported] = React.useState(true);
  const [keyState, setKeyState] = React.useState<VaultKeyState>({
    ready: false,
    origin: null,
    passphraseBacked: false,
    createdAt: null,
  });
  const [fingerprint, setFingerprint] = React.useState<string | null>(null);
  const [rows, setRows] = React.useState<VaultRow[]>([]);
  const [subjects, setSubjects] = React.useState<DecryptedSubject[]>([]);
  const [unreadable, setUnreadable] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [stage, setStage] = React.useState<EnrolStage>("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [identification, setIdentification] = React.useState<IdentificationResult | null>(null);

  // Support is decided on the client, after mount, so the server render and the
  // first client render agree and hydration stays clean.
  React.useEffect(() => {
    setSupported(vaultSupported());
  }, []);

  const refreshKey = React.useCallback(async () => {
    const state = await getVaultState();
    setKeyState(state);
    if (state.ready) {
      const key = await getVaultKey();
      setFingerprint(key ? await keyFingerprint(key).catch(() => null) : null);
    } else {
      setFingerprint(null);
    }
    return state;
  }, []);

  const load = React.useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listVaultRows(getSupabaseBrowserClient());
      setRows(list);
      const decrypted = await decryptVault(list);
      setSubjects(decrypted);
      setUnreadable(unreadableRows.length);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The vault could not be read.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshKey();
  }, [refreshKey]);

  React.useEffect(() => {
    if (!keyState.ready) {
      setRows([]);
      setSubjects([]);
      return;
    }
    void load();
  }, [keyState.ready, load, user?.id]);

  const status: VaultStatus = !supported
    ? "unsupported"
    : !keyState.ready
      ? "no-key"
      : !user
        ? "locked"
        : "ready";

  const createKey = React.useCallback(
    async (passphrase?: string) => {
      setError(null);
      try {
        if (!supported) throw new Error("This browser cannot run the crypto this vault needs. Use Chrome, Edge, Firefox or Safari over https.");
        const state = await createVaultKey(passphrase?.trim() ? passphrase.trim() : undefined);
        setKeyState(state);
        const key = await getVaultKey();
        setFingerprint(key ? await keyFingerprint(key).catch(() => null) : null);
        setNotice(
          passphrase?.trim()
            ? "Vault created and wrapped with your passphrase."
            : "Vault created. Export a backup so a cleared browser does not lock you out.",
        );
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "The vault key could not be created.");
        return false;
      }
    },
    [supported],
  );

  const restoreFromPassphrase = React.useCallback(
    async (passphrase: string, backupText: string) => {
      setError(null);
      try {
        const parsed = JSON.parse(backupText);
        const wrapped = parsed?.wrapped;
        if (!wrapped?.wrapped) throw new Error("That backup has no passphrase wrapped key in it.");
        await unlockWithPassphrase(passphrase, wrapped.salt, wrapped.iv, wrapped.wrapped);
        const state = await refreshKey();
        await load();
        setNotice("Vault unlocked on this device.");
        return state.ready;
      } catch (caught) {
        setError(
          caught instanceof Error && /operation|decrypt/i.test(caught.message)
            ? "That passphrase does not open this backup."
            : caught instanceof Error
              ? caught.message
              : "The backup could not be opened.",
        );
        return false;
      }
    },
    [load, refreshKey],
  );

  const importBackup = React.useCallback(
    async (text: string) => {
      setError(null);
      try {
        const parsed = JSON.parse(text);
        const state = await importVaultBackup(parsed);
        setKeyState(state);
        const key = await getVaultKey();
        setFingerprint(key ? await keyFingerprint(key).catch(() => null) : null);
        await load();
        setNotice("Backup imported. The vault will open on this device.");
        return true;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "That file could not be imported.");
        return false;
      }
    },
    [load],
  );

  const downloadBackup = React.useCallback(async (passphrase?: string) => {
    setError(null);
    try {
      const backup = await exportVaultBackup(passphrase?.trim() ? passphrase.trim() : undefined);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `retraced-vault-key-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setNotice("Backup downloaded. It contains the key, so keep it off the network.");
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The backup could not be written.");
      return false;
    }
  }, []);

  const resetKey = React.useCallback(async () => {
    await forgetVaultKey();
    setKeyState({ ready: false, origin: null, passphraseBacked: false, createdAt: null });
    setFingerprint(null);
    setSubjects([]);
    setRows([]);
    setUnreadable(0);
    setNotice("Vault key removed from this browser. The encrypted rows are untouched.");
  }, []);

  const enrol = React.useCallback(
    async (name: string, gray: GrayImage, mask?: GrayImage | null) => {
      if (!user) {
        setError("Sign in to enrol a subject. The vault is scoped to your account.");
        return null;
      }
      if (!keyState.ready) {
        setError("Create the vault key first.");
        return null;
      }
      setBusy(true);
      setError(null);
      setStage("enhancing");
      try {
        const result = await enrollSubject(getSupabaseBrowserClient(), user.id, {
          name,
          gray,
          mask: mask ?? null,
          onStage: (next) => setStage(next),
        });
        setStage("saving");
        await load();
        setNotice(`${name} enrolled. Only ciphertext was written.`);
        return result;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "That subject could not be enrolled.");
        return null;
      } finally {
        setBusy(false);
        setStage("idle");
      }
    },
    [keyState.ready, load, user],
  );

  const remove = React.useCallback(
    async (id: string) => {
      setError(null);
      try {
        await deleteSubject(getSupabaseBrowserClient(), id);
        await load();
        setNotice("Subject deleted from the vault.");
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "That subject could not be deleted.");
      }
    },
    [load],
  );

  const rename = React.useCallback(
    async (id: string, name: string) => {
      setError(null);
      try {
        await renameSubject(getSupabaseBrowserClient(), id, name);
        await load();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "That subject could not be renamed.");
      }
    },
    [load],
  );

  const identify = React.useCallback(
    async (gray: GrayImage, mask: GrayImage | null) => {
      setBusy(true);
      setError(null);
      try {
        const result = await identifyInVault(subjects, {
          gray,
          mask,
          onStage: (label) => setStage(label as EnrolStage),
        });
        setIdentification(result);
        return result;
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Identification could not run.");
        return null;
      } finally {
        setBusy(false);
        setStage("idle");
      }
    },
    [subjects],
  );

  const clearNotice = React.useCallback(() => setNotice(null), []);

  return {
    supported,
    status,
    keyState,
    fingerprint,
    rows,
    subjects,
    unreadable,
    loading,
    busy,
    stage,
    error,
    notice,
    identification,
    setError,
    createKey,
    restoreFromPassphrase,
    importBackup,
    downloadBackup,
    resetKey,
    enrol,
    remove,
    rename,
    identify,
    reload: load,
    clearNotice,
    samplePrints: SAMPLE_PRINTS,
  };
}

export type VaultApi = ReturnType<typeof useVault>;
