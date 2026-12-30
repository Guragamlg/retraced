"use client";

import * as React from "react";
import { Download, KeyRound, Lock, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/misc";
import { useCopy } from "@/components/theme/language-provider";
import { VAULT_COPY } from "@/lib/vault/copy";
import type { VaultApi } from "@/hooks/use-vault";

/**
 * Key creation, backup and recovery.
 *
 * Three states, each with one obvious action. A first time visitor makes a key.
 * A visitor with a key can export it or copy the fingerprint. A visitor who lost
 * the key on this device can open a backup file or a passphrase without ever
 * creating a second key by accident and orphaning the rows already in Supabase.
 */
export function KeyPanel({ vault }: { vault: VaultApi }) {
  const { simple } = useCopy();
  const copy = VAULT_COPY.key;
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);

  const [passphrase, setPassphrase] = React.useState("");
  const [usePassphrase, setUsePassphrase] = React.useState(false);
  const [restorePass, setRestorePass] = React.useState("");
  const [restoreText, setRestoreText] = React.useState("");
  const [showRestore, setShowRestore] = React.useState(false);
  const [working, setWorking] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  if (!vault.supported) {
    return (
      <div className="rounded-xl border border-warn/40 bg-warn/10 p-3">
        <p className="text-[12px] leading-relaxed text-warn">
          {simple ? VAULT_COPY.resolve.unsupported.simple : VAULT_COPY.resolve.unsupported.standard}
        </p>
      </div>
    );
  }

  if (vault.keyState.ready) {
    return (
      <div className="rounded-xl border border-line bg-surface/40 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="mono-label">{simple ? copy.panelTitle.simple : copy.panelTitle.standard}</p>
          <Badge tone="good">
            <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
            {simple ? copy.ready.simple : copy.ready.standard}
          </Badge>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <div className="rounded-lg border border-line bg-canvas-deep/40 px-2 py-1.5">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-faint">
              {simple ? copy.fingerprint.simple : copy.fingerprint.standard}
            </p>
            <p className="truncate font-mono text-[11px] tabular text-scan">{vault.fingerprint ?? "..."}</p>
          </div>
          <div className="rounded-lg border border-line bg-canvas-deep/40 px-2 py-1.5">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-faint">AES-256-GCM</p>
            <p className="truncate font-mono text-[11px] text-ink">
              {vault.keyState.passphraseBacked
                ? simple
                  ? copy.passphraseBacked.simple
                  : copy.passphraseBacked.standard
                : simple
                  ? copy.generatedOnly.simple
                  : copy.generatedOnly.standard}
            </p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={working}
            onClick={async () => {
              setWorking(true);
              await vault.downloadBackup();
              setWorking(false);
            }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {words(ui.backupKey)}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowRestore(true);
              setUsePassphrase(true);
            }}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {words(ui.restore)}
          </Button>
        </div>

        <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
          {simple ? copy.storageWarning.simple : copy.storageWarning.standard}
        </p>

        {showRestore ? (
          <RestoreFields
            simple={simple}
            restorePass={restorePass}
            setRestorePass={setRestorePass}
            restoreText={restoreText}
            setRestoreText={setRestoreText}
            fileRef={fileRef}
            working={working}
            onImport={async (text) => {
              setWorking(true);
              await vault.importBackup(text);
              setWorking(false);
            }}
            onUnlock={async () => {
              setWorking(true);
              await vault.restoreFromPassphrase(restorePass, restoreText);
              setWorking(false);
            }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-scan/30 bg-scan/[0.05] p-3">
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg border border-scan/40 bg-scan/10 text-scan">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <p className="mono-label">{simple ? copy.panelTitle.simple : copy.panelTitle.standard}</p>
      </div>

      <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted">
        {simple ? copy.panelLead.simple : copy.panelLead.standard}
      </p>

      <label className="mt-2.5 flex items-center gap-2 text-[11.5px] text-ink-muted">
        <input
          type="checkbox"
          checked={usePassphrase}
          onChange={(event) => setUsePassphrase(event.target.checked)}
          className="h-3.5 w-3.5 accent-[var(--scan)]"
        />
        {words(ui.passphraseHint)}
      </label>

      {usePassphrase ? (
        <label className="mt-2 block">
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">{words(ui.passphrase)}</span>
          <Input
            type="password"
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            autoComplete="new-password"
            name="vault-passphrase"
            spellCheck={false}
            placeholder={words(ui.passphrasePlaceholder)}
            className="mt-1"
          />
        </label>
      ) : null}

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <Button
          type="button"
          variant="scan"
          size="sm"
          disabled={working || (usePassphrase && passphrase.trim().length < 12)}
          onClick={async () => {
            setWorking(true);
            await vault.createKey(usePassphrase ? passphrase : undefined);
            setWorking(false);
          }}
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          {usePassphrase
            ? simple
              ? copy.createWithPassphrase.simple
              : copy.createWithPassphrase.standard
            : simple
              ? copy.create.simple
              : copy.create.standard}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setShowRestore((current) => !current);
            setUsePassphrase(true);
          }}
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {words(ui.openBackup)}
        </Button>
      </div>

      {showRestore ? (
        <RestoreFields
          simple={simple}
          restorePass={restorePass}
          setRestorePass={setRestorePass}
          restoreText={restoreText}
          setRestoreText={setRestoreText}
          fileRef={fileRef}
          working={working}
          onImport={async (text) => {
            setWorking(true);
            await vault.importBackup(text);
            setWorking(false);
          }}
          onUnlock={async () => {
            setWorking(true);
            await vault.restoreFromPassphrase(restorePass, restoreText);
            setWorking(false);
          }}
        />
      ) : null}

      <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
        {simple ? copy.storageWarning.simple : copy.storageWarning.standard}
      </p>
    </div>
  );
}

function RestoreFields({
  simple,
  restorePass,
  setRestorePass,
  restoreText,
  setRestoreText,
  fileRef,
  working,
  onImport,
  onUnlock,
}: {
  simple: boolean;
  restorePass: string;
  setRestorePass: (value: string) => void;
  restoreText: string;
  setRestoreText: (value: string) => void;
  fileRef: React.RefObject<HTMLInputElement | null>;
  working: boolean;
  onImport: (text: string) => Promise<void>;
  onUnlock: () => Promise<void>;
}) {
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);
  return (
    <div className="mt-2.5 rounded-lg border border-line bg-canvas-deep/40 p-2.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
        {words(ui.restoreFileLabel)}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const text = await file.text();
          setRestoreText(text);
          // A backup that carries a passphrase wrapped key can be imported
          // straight away; the raw key inside is already usable.
          await onImport(text);
        }}
      />
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {words(ui.chooseFile)}
        </Button>
      </div>

      <label className="mt-2 block">
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
          {words(ui.restorePassLabel)}
        </span>
        <Input
          type="password"
          value={restorePass}
          onChange={(event) => setRestorePass(event.target.value)}
          autoComplete="current-password"
          name="vault-restore-passphrase"
          spellCheck={false}
          placeholder={words(ui.passphrase)}
          className="mt-1"
        />
      </label>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-1.5"
        disabled={working || !restoreText || restorePass.length < 8}
        onClick={onUnlock}
      >
        {words(ui.unlockDevice)}
      </Button>
    </div>
  );
}
