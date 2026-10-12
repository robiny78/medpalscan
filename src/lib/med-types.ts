export type Medicine = {
  id?: string;
  brand_name: string | null;
  generic_name: string | null;
  strength: string | null;
  treats: string | null;
  prescriber: string | null;
  dispensed_date: string | null;
  expiry_date: string | null;
  warnings: string[];
  is_antibiotic: boolean;
  instructions: string | null;
  source?: string;
  in_cabinet?: boolean;
  created_at?: string;
};

export type ScanResult = Medicine & { identified: boolean; note: string | null };

export type SymptomAnalysis = {
  urgency: "emergency" | "see_doctor" | "self_care";
  summary: string;
  red_flags: string[];
  matches: { medicine: string; relevance: string; caution: string }[];
  antibiotic_warning: string | null;
  next_steps: string[];
};

export type ExpiryStatus = "valid" | "expired" | "unknown";

export function expiryStatus(expiry: string | null | undefined): ExpiryStatus {
  if (!expiry) return "unknown";
  const m = expiry.match(/(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/);
  if (!m) return "unknown";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  // If only month given, valid through end of month.
  const end = m[3] ? new Date(y, mo - 1, +m[3], 23, 59) : new Date(y, mo, 0, 23, 59);
  return end.getTime() < Date.now() ? "expired" : "valid";
}

export function medName(m: Pick<Medicine, "brand_name" | "generic_name">) {
  return m.brand_name || m.generic_name || "Unknown medicine";
}

export function medSpeech(m: Medicine) {
  const st = expiryStatus(m.expiry_date);
  return [
    medName(m),
    m.generic_name && m.brand_name ? `Generic name: ${m.generic_name}.` : "",
    m.strength ? `Strength: ${m.strength}.` : "",
    m.treats ? `Used for: ${m.treats}.` : "",
    m.instructions ? `Instructions: ${m.instructions}.` : "",
    m.prescriber ? `Prescribed by: ${m.prescriber}.` : "",
    m.dispensed_date ? `Dispensed on ${m.dispensed_date}.` : "",
    st === "expired" ? "Warning: this medicine has expired. Do not take it." : st === "valid" ? `Valid until ${m.expiry_date}.` : "Expiry date unknown.",
    m.is_antibiotic ? "This is an antibiotic. Never take leftover antibiotics without a doctor's direction." : "",
    m.warnings.length ? `Warnings: ${m.warnings.join(". ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
