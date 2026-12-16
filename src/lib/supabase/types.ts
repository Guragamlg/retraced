export type ThemePreference = "dark" | "light" | "high-contrast" | "low-contrast";

export type ScanModel = "mobilenet_v2" | "resnet50" | "consensus";

export type ScanStatus = "verified" | "rejected";

export type TopKEntry = {
  subject: string;
  confidence: number;
  displayName?: string;
};

export type ProfileRow = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
  organization: string | null;
  preferred_theme: ThemePreference;
  created_at: string;
};

export type EnrolledSubjectRow = {
  id: string;
  user_id: string;
  subject_code: string;
  display_name: string;
  cohort_or_role: string | null;
  notes: string | null;
  created_at: string;
};

export type ScanLogRow = {
  id: string;
  user_id: string;
  model_used: ScanModel;
  predicted_subject: string | null;
  confidence: number | null;
  top_k: TopKEntry[];
  inference_ms: number | null;
  clahe_enabled: boolean;
  threshold_used: number | null;
  status: ScanStatus;
  created_at: string;
};

export type ScanLogInsert = Omit<ScanLogRow, "id" | "user_id" | "created_at"> & {
  created_at?: string;
};
