"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Download,
  Gauge,
  LockKeyhole,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge, Meter, Spinner } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/components/ui/toast";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { EnrolledSubjectRow, ScanLogRow } from "@/lib/supabase/types";
import { GroupedBars, RocChart } from "@/components/charts/benchmark-charts";
import { FALLBACK_METRICS, MODELS } from "@/lib/models";
import { PlainGuide } from "@/components/plain-guide";
import { RidgeExplorer } from "@/components/ridge-explorer";
import { LocalCpuBenchmark } from "@/components/benchmark/local-cpu-benchmark";
import { useCopy } from "@/components/theme/language-provider";
import { PLAIN } from "@/lib/copy";
import { cn, formatDate, formatMs } from "@/lib/utils";

type Props = {
  initialLogs: ScanLogRow[];
  initialSubjects: EnrolledSubjectRow[];
};

const MODE_LABEL: Record<string, string> = {
  mobilenet_v2: "Edge Fast",
  resnet50: "Forensic Deep",
  consensus: "Consensus",
};

export function DashboardClient({ initialLogs, initialSubjects }: Props) {
  const { user, profile, ready } = useAuth();
  const { simple } = useCopy();
  const router = useRouter();
  const { toast } = useToast();

  const [logs, setLogs] = React.useState<ScanLogRow[]>(initialLogs);
  const [subjects, setSubjects] = React.useState<EnrolledSubjectRow[]>(initialSubjects);
  const [loading, setLoading] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "verified" | "rejected">("all");
  const [modelFilter, setModelFilter] = React.useState<"all" | "mobilenet_v2" | "resnet50" | "consensus">("all");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    if (!user || !isSupabaseConfigured()) return;
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const [logsResult, subjectsResult] = await Promise.all([
        supabase.from("scan_logs").select("*").order("created_at", { ascending: false }).limit(400),
        supabase.from("enrolled_subjects").select("*").order("created_at", { ascending: false }),
      ]);
      if (logsResult.error) throw logsResult.error;
      if (subjectsResult.error) throw subjectsResult.error;
      setLogs((logsResult.data ?? []) as ScanLogRow[]);
      setSubjects((subjectsResult.data ?? []) as EnrolledSubjectRow[]);
    } catch (caught) {
      toast({
        title: "Could not refresh the ledger",
        description: caught instanceof Error ? caught.message : undefined,
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast, user]);

  React.useEffect(() => {
    if (ready && user && initialLogs.length === 0) void refresh();
  }, [ready, user, initialLogs.length, refresh]);

  const subjectName = React.useCallback(
    (code: string) => subjects.find((subject) => subject.subject_code === code)?.display_name ?? null,
    [subjects],
  );

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== "all" && log.status !== statusFilter) return false;
      if (modelFilter !== "all" && log.model_used !== modelFilter) return false;
      if (!needle) return true;
      const haystack = [
        log.predicted_subject ?? "",
        subjectName(log.predicted_subject ?? "") ?? "",
        log.model_used,
        log.status,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [logs, query, statusFilter, modelFilter, subjectName]);

  const kpi = React.useMemo(() => {
    const total = logs.length;
    const verified = logs.filter((log) => log.status === "verified").length;
    const latencies = logs
      .map((log) => Number(log.inference_ms ?? 0))
      .filter((value) => value > 0)
      .sort((a, b) => a - b);
    const median = latencies.length
      ? latencies[Math.floor(latencies.length / 2)]
      : 0;
    const split = {
      mobilenet_v2: logs.filter((log) => log.model_used === "mobilenet_v2").length,
      resnet50: logs.filter((log) => log.model_used === "resnet50").length,
      consensus: logs.filter((log) => log.model_used === "consensus").length,
    };
    const clahe = logs.filter((log) => log.clahe_enabled).length;
    return {
      total,
      verified,
      rate: total ? verified / total : 0,
      median,
      split,
      claheRate: total ? clahe / total : 0,
    };
  }, [logs]);

  function exportRows(format: "csv" | "json") {
    if (!filtered.length) {
      toast({ title: "Nothing to export", tone: "info" });
      return;
    }
    let content: string;
    let type: string;
    let extension: string;

    if (format === "json") {
      content = JSON.stringify(
        filtered.map((log) => ({
          ...log,
          display_name: subjectName(log.predicted_subject ?? "") ?? null,
        })),
        null,
        2,
      );
      type = "application/json";
      extension = "json";
    } else {
      const headers = [
        "created_at",
        "model_used",
        "predicted_subject",
        "display_name",
        "confidence",
        "status",
        "inference_ms",
        "threshold_used",
        "clahe_enabled",
      ];
      const escape = (value: unknown) => {
        const text = value === null || value === undefined ? "" : String(value);
        return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
      };
      const rows = filtered.map((log) =>
        [
          log.created_at,
          log.model_used,
          log.predicted_subject,
          subjectName(log.predicted_subject ?? "") ?? "",
          log.confidence,
          log.status,
          log.inference_ms,
          log.threshold_used,
          log.clahe_enabled,
        ]
          .map(escape)
          .join(","),
      );
      content = [headers.join(","), ...rows].join("\n");
      type = "text/csv";
      extension = "csv";
    }

    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `retraced-ledger-${new Date().toISOString().slice(0, 10)}.${extension}`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: `Exported ${filtered.length} rows`, tone: "success" });
  }

  async function deleteLog(id: string) {
    if (!isSupabaseConfigured()) return;
    setDeletingId(id);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("scan_logs").delete().eq("id", id);
      if (error) throw error;
      setLogs((current) => current.filter((log) => log.id !== id));
    } catch (caught) {
      toast({
        title: "Delete failed",
        description: caught instanceof Error ? caught.message : undefined,
        tone: "error",
      });
    } finally {
      setDeletingId(null);
    }
  }

  if (ready && !user) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-5 py-28 text-center">
        <ShieldCheck className="h-6 w-6 text-scan" />
        <h1 className="font-display text-2xl font-semibold text-ink">The ledger is private</h1>
        <p className="text-[13.5px] leading-relaxed text-ink-muted">
          Sign in to see your verification history, the subject directory and the export tools.
          Scans stay scoped to your account by row level security.
        </p>
        <div className="flex gap-2">
          <Button asChild variant="scan" className="sweep">
            <Link href="/login?next=/dashboard">Sign in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/signup">Create account</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 pt-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mono-label">{simple ? "your saved scans" : "audit ledger"}</p>
          <h1 className="mt-1 font-display text-[clamp(1.6rem,2.6vw,2.1rem)] font-semibold text-ink">
            {profile?.full_name ? `${profile.full_name}'s lab` : "Verification ledger"}
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            {profile?.email ?? user?.email ?? "Signed in"} · {logs.length} verification
            {logs.length === 1 ? "" : "s"} recorded
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline"><Link href="/vault"><LockKeyhole className="h-3.5 w-3.5" />Encrypted vault</Link></Button>
          <Button type="button" size="sm" variant="outline" onClick={() => void refresh()} disabled={loading}>
            {loading ? <Spinner /> : <Activity className="h-3.5 w-3.5" />}
            Refresh
          </Button>
          <Button type="button" size="sm" variant="subtle" onClick={() => exportRows("csv")}>
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
          <Button type="button" size="sm" variant="subtle" onClick={() => exportRows("json")}>
            <Download className="h-3.5 w-3.5" />
            JSON
          </Button>
          <Button asChild size="sm" variant="scan" className="sweep">
            <Link href="/studio">
              New scan
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <PlainGuide
        className="mt-5"
        eyebrow={PLAIN.dashboard.eyebrow}
        lead={PLAIN.dashboard.lead}
        steps={PLAIN.dashboard.steps}
      />

      {/* KPI cards */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={ShieldCheck}
          label="total verifications"
          value={kpi.total.toString()}
          note={`${kpi.verified} above threshold`}
        />
        <Kpi
          icon={Gauge}
          label="verification rate"
          value={`${(kpi.rate * 100).toFixed(1)}%`}
          note={`${(kpi.claheRate * 100).toFixed(0)}% ran with CLAHE`}
          meter={kpi.rate * 100}
        />
        <Kpi
          icon={Activity}
          label="median browser latency"
          value={kpi.median ? formatMs(kpi.median) : "n/a"}
          note="inference only, on device"
        />
        <div className="card-surface top-light p-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
            active model split
          </p>
          <div className="mt-2 space-y-1.5">
            {(
              [
                ["Edge Fast", kpi.split.mobilenet_v2, "var(--scan)"],
                ["Forensic Deep", kpi.split.resnet50, "var(--seal)"],
                ["Consensus", kpi.split.consensus, "var(--good)"],
              ] as const
            ).map(([label, value, color]) => (
              <div key={label} className="flex items-center gap-2">
                <span className="w-20 font-mono text-[9.5px] text-ink-faint">{label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${kpi.total ? (value / kpi.total) * 100 : 0}%`,
                      background: color,
                    }}
                  />
                </div>
                <span className="w-6 text-right font-mono text-[9.5px] tabular text-ink-muted">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6"><LocalCpuBenchmark compact /></div>

      {/* Interactive ridge telemetry */}
      <section className="mt-6" aria-label="Live ridge telemetry">
        <RidgeExplorer />
      </section>

      {/* Ledger */}
      <section className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search subject, label or status"
              className="h-9 pl-8 text-[12.5px]"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
            className="h-9 w-36 text-[12.5px]"
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </Select>
          <Select
            value={modelFilter}
            onChange={(event) => setModelFilter(event.target.value as typeof modelFilter)}
            className="h-9 w-40 text-[12.5px]"
          >
            <option value="all">All engines</option>
            <option value="mobilenet_v2">Edge Fast</option>
            <option value="resnet50">Forensic Deep</option>
            <option value="consensus">Consensus</option>
          </Select>
        </div>

        <div className="mt-3 overflow-hidden rounded-xl border border-line">
          <div className="max-h-[480px] overflow-auto scrollbar-thin">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-surface text-[10px] uppercase tracking-[0.1em] text-ink-faint">
                <tr>
                  <th className="px-3 py-2 font-mono font-normal">when</th>
                  <th className="px-3 py-2 font-mono font-normal">subject</th>
                  <th className="px-3 py-2 font-mono font-normal">engine</th>
                  <th className="px-3 py-2 font-mono font-normal">confidence</th>
                  <th className="px-3 py-2 font-mono font-normal">latency</th>
                  <th className="px-3 py-2 font-mono font-normal">clahe</th>
                  <th className="px-3 py-2 font-mono font-normal">status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => {
                  const name = subjectName(log.predicted_subject ?? "");
                  return (
                    <tr
                      key={log.id}
                      className="row-tactile border-t border-line/70 text-[12.5px]"
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-ink-muted">
                        {formatDate(log.created_at)}
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-mono text-[11.5px] text-ink">
                          {log.predicted_subject ?? "n/a"}
                        </span>
                        {name ? (
                          <span className="ml-1.5 text-[11.5px] text-ink-muted">{name}</span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-ink-muted">
                        {MODE_LABEL[log.model_used] ?? log.model_used}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="w-12 font-mono text-[11px] tabular text-ink">
                            {((Number(log.confidence) || 0) * 100).toFixed(2)}%
                          </span>
                          <Meter
                            value={(Number(log.confidence) || 0) * 100}
                            tone={log.status === "verified" ? "good" : "warn"}
                            className="w-16"
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] tabular text-ink-muted">
                        {log.inference_ms ? formatMs(Number(log.inference_ms)) : "n/a"}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={cn(
                            "font-mono text-[10px] uppercase tracking-[0.08em]",
                            log.clahe_enabled ? "text-scan" : "text-ink-faint",
                          )}
                        >
                          {log.clahe_enabled ? "on" : "off"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={log.status === "verified" ? "good" : "warn"}>{log.status}</Badge>
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteLog(log.id)}
                          disabled={deletingId === log.id}
                          className="rounded p-1 text-ink-faint transition-colors hover:text-crit"
                          aria-label="Delete this verification row"
                        >
                          {deletingId === log.id ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!filtered.length ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-10 text-center">
                      <p className="text-[13px] text-ink">
                        {simple ? PLAIN.dashboard.empty : "No rows match yet"}
                      </p>
                      <p className="mt-1 text-[12px] text-ink-muted">
                        Run a scan and save it to fill the ledger.
                      </p>
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-2 font-mono text-[10px] text-ink-faint">
          Showing {filtered.length} of {logs.length} rows. Raw fingerprint images are never
          stored, only the decision, the confidence spread and the timing.
        </p>
      </section>

      {/* Directory */}
      <section id="directory" className="mt-10 scroll-mt-24">
        <SubjectDirectory
          subjects={subjects}
          logs={logs}
          onChange={(next) => setSubjects(next)}
          onRefresh={() => void refresh()}
        />
      </section>

      {/* Benchmarks */}
      <section className="mt-10">
        <BenchmarkView />
      </section>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  note,
  meter,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  note: string;
  meter?: number;
}) {
  return (
    <div className="card-surface top-light p-4">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5 text-ink-faint" />
        <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-faint">
          {label}
        </p>
      </div>
      <p className="mt-1.5 font-display text-[1.6rem] font-semibold leading-none text-ink">
        {value}
      </p>
      {meter !== undefined ? <Meter value={meter} tone="scan" className="mt-2" /> : null}
      <p className="mt-1.5 font-mono text-[9.5px] text-ink-faint">{note}</p>
    </div>
  );
}

function SubjectDirectory({
  subjects,
  logs,
  onChange,
  onRefresh,
}: {
  subjects: EnrolledSubjectRow[];
  logs: ScanLogRow[];
  onChange: (subjects: EnrolledSubjectRow[]) => void;
  onRefresh: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const seenCodes = React.useMemo(() => {
    const set = new Set<string>();
    logs.forEach((log) => {
      if (log.predicted_subject) set.add(log.predicted_subject);
    });
    return Array.from(set);
  }, [logs]);

  async function addSubject(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !isSupabaseConfigured()) return;
    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("enrolled_subjects")
        .insert({
          user_id: user.id,
          subject_code: code.trim(),
          display_name: name.trim(),
          cohort_or_role: role.trim() || null,
          notes: notes.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;
      onChange([data as EnrolledSubjectRow, ...subjects]);
      setCode("");
      setName("");
      setRole("");
      setNotes("");
      setOpen(false);
      toast({ title: "Subject mapped", tone: "success" });
    } catch (caught) {
      toast({
        title: "Could not add the subject",
        description:
          caught instanceof Error
            ? caught.message.includes("duplicate")
              ? "That subject code is already mapped for this account."
              : caught.message
            : undefined,
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function removeSubject(id: string) {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.from("enrolled_subjects").delete().eq("id", id);
      if (error) throw error;
      onChange(subjects.filter((subject) => subject.id !== id));
    } catch (caught) {
      toast({
        title: "Could not remove the mapping",
        description: caught instanceof Error ? caught.message : undefined,
        tone: "error",
      });
    }
  }

  function prefill(entry: string) {
    setCode(entry);
    setOpen(true);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <div className="card-surface top-light p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-ink-faint" />
              <p className="mono-label">subject directory</p>
            </div>
            <Button type="button" size="sm" variant="subtle" onClick={() => setOpen((value) => !value)}>
              <Plus className="h-3.5 w-3.5" />
              Map a subject
            </Button>
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
            Dataset labels from label_map.json usually arrive as opaque codes. Map them to a
            person and a cohort so the ledger prints a name instead of a number.
          </p>

          {open ? (
            <form onSubmit={addSubject} className="mt-3 space-y-2 rounded-lg border border-line bg-canvas-deep/40 p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
                    subject code
                  </span>
                  <Input
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="S-0141"
                    className="h-9 text-[12.5px]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
                    display name
                  </span>
                  <Input
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Amina Rahman"
                    className="h-9 text-[12.5px]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
                    cohort or role
                  </span>
                  <Input
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                    placeholder="Grade 12, lab operator"
                    className="h-9 text-[12.5px]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink-faint">
                    notes
                  </span>
                  <Input
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Optional"
                    className="h-9 text-[12.5px]"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" variant="scan" disabled={saving}>
                  {saving ? <Spinner /> : <UserPlus className="h-3.5 w-3.5" />}
                  Save mapping
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          <div className="mt-3 divide-y divide-line/70">
            {subjects.map((subject) => (
              <div key={subject.id} className="flex items-center gap-3 py-2">
                <span className="w-24 font-mono text-[11.5px] text-ink">{subject.subject_code}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] text-ink">{subject.display_name}</p>
                  <p className="truncate font-mono text-[9.5px] text-ink-faint">
                    {subject.cohort_or_role ?? "no cohort"}
                    {subject.notes ? ` · ${subject.notes}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeSubject(subject.id)}
                  className="rounded p-1 text-ink-faint transition-colors hover:text-crit"
                  aria-label={`Remove mapping for ${subject.subject_code}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {!subjects.length ? (
              <p className="py-4 text-[12.5px] text-ink-muted">
                No mappings yet. Add one above, or link a code straight from the list beside this
                card.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="card-surface top-light h-full p-4">
          <p className="mono-label">codes seen in this ledger</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">
            These subject identifiers appear in your saved verifications. Pick one to map it.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {seenCodes.length ? (
              seenCodes.slice(0, 40).map((entry) => {
                const mapped = subjects.some((subject) => subject.subject_code === entry);
                return (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => prefill(entry)}
                    className={cn(
                      "rounded border px-2 py-1 font-mono text-[10.5px] transition-colors",
                      mapped
                        ? "border-good/40 bg-good/10 text-good"
                        : "border-line text-ink-muted hover:border-scan/50 hover:text-scan",
                    )}
                  >
                    {entry}
                  </button>
                );
              })
            ) : (
              <p className="font-mono text-[10.5px] text-ink-faint">no codes recorded yet</p>
            )}
          </div>
          <div className="mt-4 rounded-lg border border-line bg-canvas-deep/40 p-2.5">
            <p className="mono-label">privacy note</p>
            <p className="mt-1 font-mono text-[9.5px] leading-relaxed text-ink-faint">
              scan_logs holds a subject code and a confidence value. It never holds the
              fingerprint, the image hash or an embedding. Deleting a row is a single click and
              is not recoverable.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3 w-full"
            onClick={onRefresh}
          >
            <Activity className="h-3.5 w-3.5" />
            Reload from Supabase
          </Button>
        </div>
      </div>
    </div>
  );
}

function BenchmarkView() {
  const report = FALLBACK_METRICS;
  const [mobile, resnet] = report.models;
  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="mono-label">iso/iec 19795 telemetry</p>
          <h2 className="mt-1 font-display text-lg font-medium text-ink">
            Architecture and reliability, side by side
          </h2>
        </div>
        <Badge tone="scan">verified notebook</Badge>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-12">
        <div className="card-surface top-light p-4 lg:col-span-7">
          <RocChart
            series={[
              { id: "m", label: "MobileNetV2", color: "var(--scan)", points: mobile.roc },
              { id: "r", label: "ResNet50", color: "var(--seal)", points: resnet.roc },
            ]}
          />
          <div className="mt-2 flex flex-wrap items-center gap-4 font-mono text-[10px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded-full bg-scan" />
              EER {(mobile.eer * 100).toFixed(2)}%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-4 rounded-full bg-seal" />
              EER {(resnet.eer * 100).toFixed(2)}%
            </span>
          </div>
        </div>
        <div className="card-surface top-light p-4 lg:col-span-5">
          <p className="mono-label mb-3">latency and size</p>
          <GroupedBars
            rows={[
              {
                label: "Mean CPU latency",
                values: [
                  { label: "MobileNetV2", value: MODELS.mobilenet_v2.latencyMs, color: "var(--scan)" },
                  { label: "ResNet50", value: MODELS.resnet50.latencyMs, color: "var(--seal)" },
                ],
              },
              {
                label: "Weights on disk",
                values: [
                  { label: "MobileNetV2", value: MODELS.mobilenet_v2.sizeBytes / 1e6, color: "var(--scan)" },
                  { label: "ResNet50", value: MODELS.resnet50.sizeBytes / 1e6, color: "var(--seal)" },
                ],
              },
            ]}
            format={(value) => value.toFixed(1)}
          />
          <dl className="mt-4 grid grid-cols-2 gap-2">
            {[
              ["validation", `${(mobile.valAccuracy * 100).toFixed(1)}% / ${(resnet.valAccuracy * 100).toFixed(1)}%`],
              ["holdout", `${(mobile.holdoutAccuracy * 100).toFixed(0)}% / ${(resnet.holdoutAccuracy * 100).toFixed(0)}%`],
              ["AUC", `${mobile.auc.toFixed(3)} / ${resnet.auc.toFixed(3)}`],
              ["compression", `1.0x / ${resnet.compressionRatio.toFixed(1)}x`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-line bg-canvas-deep/40 px-2 py-1.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
                  {label}
                </dt>
                <dd className="font-mono text-[11px] tabular text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
