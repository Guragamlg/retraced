"use client";

import * as React from "react";
import { Eye, KeyRound, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { VAULT_COPY } from "@/lib/vault/copy";
import { useCopy } from "@/components/theme/language-provider";
import type { VaultRow } from "@/lib/vault/templates";
import { cn } from "@/lib/utils";

/**
 * The proof panel.
 *
 * A judge should be able to look at the database without taking anybody's word
 * for it, so this renders the actual columns that Supabase stores, with the
 * ciphertext truncated to something readable on screen. There is no image, no
 * template and no key in the list, because none of those are columns.
 */
export function InspectDrawer({
  rows,
  open,
  onToggle,
  className,
}: {
  rows: VaultRow[];
  open: boolean;
  onToggle: (next: boolean) => void;
  className?: string;
}) {
  const { simple } = useCopy();
  const copy = VAULT_COPY;
  const ui = VAULT_COPY.ui;
  const words = (entry: { standard: string; simple: string }) => (simple ? entry.simple : entry.standard);

  const totalBytes = rows.reduce((sum, row) => sum + row.ciphertext.length + row.iv.length, 0);

  return (
    <div className={cn("rounded-xl border border-line bg-surface/40", className)}>
      <button
        type="button"
        onClick={() => onToggle(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-scan"
      >
        <Eye className="h-3.5 w-3.5 text-scan" aria-hidden="true" />
        <span className="flex-1 text-[12.5px] text-ink-muted">
          {simple ? copy.privacy.inspect.simple : copy.privacy.inspect.standard}
        </span>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
          {open ? words(ui.hide) : words(ui.show)}
        </span>
      </button>

      {open ? (
        <div className="border-t border-line px-3.5 py-3">
          <p className="text-[11.5px] leading-relaxed text-ink-muted">
            {simple ? copy.privacy.inspectLead.simple : copy.privacy.inspectLead.standard}
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <Badge tone="scan">
              <KeyRound className="h-2.5 w-2.5" aria-hidden="true" />
              AES-256-GCM
            </Badge>
            <Badge tone="good">
              <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
              {rows.length} {rows.length === 1 ? words(ui.row) : words(ui.rows)}
            </Badge>
            <Badge>{totalBytes.toLocaleString("en-US")} base64</Badge>
          </div>

          {rows.length === 0 ? (
            <p className="mt-3 rounded-lg border border-line bg-canvas-deep/40 p-2.5 font-mono text-[10.5px] text-ink-faint">
              {simple ? copy.privacy.inspectEmpty.simple : copy.privacy.inspectEmpty.standard}
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {rows.map((row) => (
                <li key={row.id} className="rounded-lg border border-line bg-canvas-deep/40 p-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[12px] text-ink">{row.display_name}</p>
                    <p className="shrink-0 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                      {new Date(row.created_at).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                  <dl className="mt-1.5 space-y-0.5 font-mono text-[9.5px] leading-relaxed">
                    <Row label={simple ? copy.inspect.ciphertext.simple : copy.inspect.ciphertext.standard}>
                      <span className="text-ink-muted">
                        {row.ciphertext.slice(0, 96)}
                        {row.ciphertext.length > 96 ? "..." : ""}
                      </span>
                      <span className="text-ink-faint">
                        {" "}
                        ({row.ciphertext.length})
                      </span>
                    </Row>
                    <Row label={simple ? copy.inspect.iv.simple : copy.inspect.iv.standard}>
                      <span className="text-ink-muted">{row.iv}</span>
                    </Row>
                    <Row label={simple ? copy.inspect.algorithm.simple : copy.inspect.algorithm.standard}>
                      <span className="text-scan">{row.algorithm}</span>
                    </Row>
                    <Row label={simple ? copy.inspect.checksum.simple : copy.inspect.checksum.standard}>
                      <span className="text-ink-muted">{row.template_checksum?.slice(0, 24) ?? "n/a"}</span>
                    </Row>
                  </dl>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-2.5 font-mono text-[9.5px] leading-relaxed text-good">
            {simple ? copy.privacy.noKeyOnServer.simple : copy.privacy.noKeyOnServer.standard}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-32 shrink-0 text-ink-faint">{label}</dt>
      <dd className="min-w-0 flex-1 break-all">{children}</dd>
    </div>
  );
}
