import type { Metadata } from "next";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { EnrolledSubjectRow, ScanLogRow } from "@/lib/supabase/types";

export const metadata: Metadata = {
  title: "Audit dashboard",
  description:
    "Verification ledger, subject directory, exports and model benchmarks for the Retraced lab.",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  let logs: ScanLogRow[] = [];
  let subjects: EnrolledSubjectRow[] = [];

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [logsResult, subjectsResult] = await Promise.all([
        supabase
          .from("scan_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(400),
        supabase.from("enrolled_subjects").select("*").order("created_at", { ascending: false }),
      ]);
      logs = (logsResult.data ?? []) as ScanLogRow[];
      subjects = (subjectsResult.data ?? []) as EnrolledSubjectRow[];
    }
  }

  return <DashboardClient initialLogs={logs} initialSubjects={subjects} />;
}
