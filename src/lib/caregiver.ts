import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

/** Sections a user may open to a caregiver. Access is view only. */
export const SHARE_SECTIONS = [
  { id: "medicines", label: "Medicines and schedule", detail: "Cabinet list, directions, times, expiry and pills left" },
  { id: "doses", label: "Taken / Skip history", detail: "Doses marked in Today over the last 30 days" },
  { id: "health", label: "Health log and BMI", detail: "Sleep, weight, headaches, notes and height" },
  { id: "illnesses", label: "Pre-existing illnesses", detail: "Illnesses and notes from Symptoms" },
  { id: "visits", label: "Doctor visits", detail: "Upcoming appointments, doctor's advice and open questions" },
] as const;
export type ShareSection = (typeof SHARE_SECTIONS)[number]["id"];
const SECTION_IDS = SHARE_SECTIONS.map((s) => s.id) as [ShareSection, ...ShareSection[]];

export const MAX_CAREGIVERS = 10;

export const shareSchema = z.object({
  caregiver_email: z.string().trim().toLowerCase().max(254, "This email is too long.").email("Enter your caregiver's email address."),
  sections: z.array(z.enum(SECTION_IDS)).min(1, "Choose at least one section to share.").transform((s) => [...new Set(s)]),
});

export function sectionLabel(id: string) {
  return SHARE_SECTIONS.find((s) => s.id === id)?.label ?? null;
}

/** Keeps only known sections, in display order. */
export function orderedSections(ids: readonly string[]): ShareSection[] {
  return SHARE_SECTIONS.map((s) => s.id).filter((id) => ids.includes(id));
}

export function toggleSection(current: ShareSection[], id: ShareSection): ShareSection[] {
  return current.includes(id) ? current.filter((s) => s !== id) : orderedSections([...current, id]);
}

export function inviteMessage(ownerEmail: string, appUrl: string) {
  return `I have shared some of my MedPalScan health information with you so you can help with my medicines. Sign in or create an account at ${appUrl}/account using this email address, then open "Shared with me" in the Account tab. — ${ownerEmail}`;
}

export type CaregiverShare = { id: string; caregiver_email: string; sections: ShareSection[]; created_at: string };

export async function listMyCaregivers(userId: string): Promise<CaregiverShare[]> {
  const { data, error } = await supabase.from("caregiver_shares").select("id,caregiver_email,sections,created_at").eq("owner_id", userId).order("created_at");
  if (error) throw new Error("Your caregivers could not be loaded. Please try again.");
  return (data ?? []).map((r) => ({ ...r, sections: orderedSections(r.sections) }));
}

export async function addCaregiver(userId: string, raw: { caregiver_email: string; sections: ShareSection[] }, ownEmail: string | undefined) {
  const parsed = shareSchema.safeParse(raw);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Please check the details.");
  if (ownEmail && parsed.data.caregiver_email === ownEmail.toLowerCase()) throw new Error("Enter your caregiver's email, not your own.");
  const { error } = await supabase.from("caregiver_shares").insert({ owner_id: userId, ...parsed.data });
  if (error) {
    if (error.code === "23505") throw new Error("You already share with this email.");
    if (error.code === "22023") throw new Error(error.message);
    throw new Error("Access could not be shared. Please try again.");
  }
}

export async function updateCaregiverSections(userId: string, id: string, sections: ShareSection[]) {
  if (!sections.length) throw new Error("Choose at least one section, or remove this caregiver.");
  const { error } = await supabase.from("caregiver_shares").update({ sections }).eq("id", id).eq("owner_id", userId);
  if (error) throw new Error("Your changes could not be saved. Please try again.");
}

export async function removeCaregiver(userId: string, id: string) {
  const { error } = await supabase.from("caregiver_shares").delete().eq("id", id).eq("owner_id", userId);
  if (error) throw new Error("Access could not be removed. Please try again.");
}

export type SharedWithMe = { share_id: string; owner_email: string; sections: ShareSection[]; created_at: string };

export async function listSharedWithMe(): Promise<SharedWithMe[]> {
  const { data, error } = await supabase.rpc("shared_with_me");
  if (error) throw new Error("Shared accounts could not be loaded. Please try again.");
  return (data ?? []).map((r) => ({ ...r, sections: orderedSections(r.sections) }));
}

export async function leaveSharedAccess(shareId: string) {
  const { error } = await supabase.rpc("leave_caregiver_share", { _share_id: shareId });
  if (error) throw new Error("Could not stop viewing. Please try again.");
}

export type CaregiverView = {
  owner_email: string;
  sections: string[];
  medicines?: {
    id: string; brand_name: string | null; generic_name: string | null; strength: string | null; treats: string | null;
    instructions: string | null; expiry_date: string | null; time_slots: string[]; pill_count: number | null; category: string;
    package_colour: string | null; pill_shape: string | null; imprint: string | null; warnings: string[]; is_antibiotic: boolean;
  }[];
  doses?: { medicine_id: string; medicine_name: string; slot: string; dose_date: string; status: "taken" | "skipped"; recorded_at: string }[];
  health_logs?: { log_date: string; sleep_hours: number | null; weight_kg: number | null; headache: number | null; note: string | null }[];
  latest_weight?: { log_date: string; weight_kg: number } | null;
  height_cm?: number | null;
  illnesses?: { conditions: string[]; other_notes: string | null; updated_at: string } | null;
  appointments?: { appointment_date: string; appointment_time: string | null; institution: string; doctor: string | null; purpose: string | null }[];
  advice?: { advice: string; created_at: string }[];
  questions?: { question: string; created_at: string }[];
};

export async function loadCaregiverView(shareId: string): Promise<CaregiverView> {
  const { data, error } = await supabase.rpc("caregiver_view", { _share_id: shareId });
  if (error || !data) throw new Error("You no longer have access to this person's information.");
  return data as unknown as CaregiverView;
}

/** Groups dose records by date (newest first) for reading. */
export function groupDosesByDate(doses: NonNullable<CaregiverView["doses"]>) {
  const map = new Map<string, NonNullable<CaregiverView["doses"]>>();
  for (const d of [...doses].sort((a, b) => b.dose_date.localeCompare(a.dose_date) || b.recorded_at.localeCompare(a.recorded_at))) {
    map.set(d.dose_date, [...(map.get(d.dose_date) ?? []), d]);
  }
  return [...map.entries()].map(([date, items]) => ({
    date,
    items,
    taken: items.filter((i) => i.status === "taken").length,
    skipped: items.filter((i) => i.status === "skipped").length,
  }));
}
