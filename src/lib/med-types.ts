export type Medicine = {
  id?: string;
  category?: "tcm" | "western" | "uncategorized";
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
  active_ingredients: string[];
  time_slots: string[];
  pill_count?: number | null;
  photo_path?: string | null;
  package_colour?: string | null;
  pill_shape?: string | null;
  imprint?: string | null;
  source?: string;
  in_cabinet?: boolean;
  created_at?: string;
};

/** Short spoken/visual description of how the medicine looks, or null when nothing is recorded. */
export function describeLook(m: Pick<Medicine, "package_colour" | "pill_shape" | "imprint">) {
  const parts = [
    m.package_colour ? `${m.package_colour} pack` : "",
    m.pill_shape ?? "",
    m.imprint ? `marked "${m.imprint}"` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export type ScanResult = Medicine & { identified: boolean; note: string | null };

export type SymptomAnalysis = {
  urgency: "emergency" | "see_doctor" | "self_care";
  summary: string;
  red_flags: string[];
  matches: { medicine: string; relevance: string; caution: string }[];
  antibiotic_warning: string | null;
  condition_considerations?: string[];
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

export const EXPIRING_SOON_DAYS = 30;
export const LOW_SUPPLY_PILLS = 10;

/** Whole days until expiry (0 = last day), or null when the expiry date is missing/unreadable. */
export function daysUntilExpiry(expiry: string | null | undefined): number | null {
  if (!expiry) return null;
  const m = expiry.match(/(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const end = m[3] ? new Date(y, mo - 1, +m[3], 23, 59) : new Date(y, mo, 0, 23, 59);
  const diff = end.getTime() - Date.now();
  return diff <= 0 ? Math.floor(diff / 86400000) : Math.ceil(diff / 86400000);
}

export function expiringSoon(expiry: string | null | undefined) {
  const days = daysUntilExpiry(expiry);
  return days !== null && days >= 0 && days <= EXPIRING_SOON_DAYS;
}

export function lowSupply(pillCount: number | null | undefined) {
  return pillCount != null && pillCount <= LOW_SUPPLY_PILLS;
}

export function medName(m: Pick<Medicine, "brand_name" | "generic_name">) {
  return m.brand_name || m.generic_name || "Unknown medicine";
}

export function medSpeech(m: Medicine) {
  const st = expiryStatus(m.expiry_date);
  const look = describeLook(m);
  return [
    medName(m),
    m.generic_name && m.brand_name ? `Generic name: ${m.generic_name}.` : "",
    look ? `Looks like: ${look}.` : "",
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

export const SLOTS = [
  { id: "morning", label: "Morning", emoji: "🌅" },
  { id: "afternoon", label: "Afternoon", emoji: "☀️" },
  { id: "evening", label: "Evening", emoji: "🌙" },
  { id: "bedtime", label: "Bedtime", emoji: "🛌" },
] as const;

const SYNONYMS: Record<string, string> = {
  acetaminophen: "paracetamol",
  apap: "paracetamol",
  "acetylsalicylic acid": "aspirin",
  salbutamol: "albuterol",
  adrenaline: "epinephrine",
  frusemide: "furosemide",
  amoxycillin: "amoxicillin",
};

export function normIngredient(s: string) {
  const k = s
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\b(hydrochloride|hcl|sodium|potassium|calcium|maleate|besylate|besilate|succinate|tartrate|sulfate|sulphate|citrate|\d+(\.\d+)?\s*(mg|mcg|g|ml|%))\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return SYNONYMS[k] ?? k;
}

export function ingredientsOf(m: Pick<Medicine, "active_ingredients" | "generic_name">) {
  const list = m.active_ingredients?.length ? m.active_ingredients : m.generic_name ? m.generic_name.split(/[,+/&]| and /i) : [];
  return [...new Set(list.map(normIngredient).filter(Boolean))];
}

/** Medicines in `others` that share an active ingredient with `m`. */
export function sharedIngredients(m: Medicine, others: Medicine[]) {
  const mine = new Set(ingredientsOf(m));
  return others
    .filter((o) => o.id !== m.id || !m.id)
    .map((o) => ({ med: o, shared: ingredientsOf(o).filter((i) => mine.has(i)) }))
    .filter((x) => x.shared.length > 0);
}

/** All groups of 2+ cabinet medicines sharing an ingredient. */
export function cabinetDuplicates(list: Medicine[]) {
  const map = new Map<string, Medicine[]>();
  for (const m of list) for (const i of ingredientsOf(m)) map.set(i, [...(map.get(i) ?? []), m]);
  return [...map.entries()].filter(([, ms]) => ms.length > 1).map(([ingredient, meds]) => ({ ingredient, meds }));
}

export type InteractionAlert = { severity: "high" | "moderate" | "low"; medicines: string[]; message: string };
