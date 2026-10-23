import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

/** Common long-term illnesses. Stored by id so labels can be translated later. */
export const CONDITIONS = [
  { id: "high_blood_pressure", label: "High blood pressure" },
  { id: "diabetes", label: "Diabetes" },
  { id: "high_cholesterol", label: "High cholesterol" },
  { id: "heart_disease", label: "Heart disease" },
  { id: "stroke", label: "Past stroke" },
  { id: "asthma", label: "Asthma" },
  { id: "copd", label: "COPD / lung disease" },
  { id: "kidney_disease", label: "Kidney disease" },
  { id: "liver_disease", label: "Liver disease" },
  { id: "stomach_ulcer", label: "Stomach ulcers" },
  { id: "arthritis", label: "Arthritis" },
  { id: "gout", label: "Gout" },
  { id: "thyroid", label: "Thyroid problems" },
  { id: "epilepsy", label: "Epilepsy / seizures" },
  { id: "cancer", label: "Cancer" },
  { id: "depression_anxiety", label: "Depression / anxiety" },
  { id: "dementia", label: "Dementia / memory problems" },
] as const;

/** "No known illnesses" — cannot be combined with any illness. */
export const NO_CONDITIONS = "none";
export const NOTES_MAX = 1000;

export type ConditionId = (typeof CONDITIONS)[number]["id"] | typeof NO_CONDITIONS;
const IDS: [ConditionId, ...ConditionId[]] = [NO_CONDITIONS, ...CONDITIONS.map((c) => c.id)];

export type ConditionProfile = { conditions: ConditionId[]; other_notes: string | null; updated_at: string | null };

export const profileSchema = z
  .object({
    conditions: z.array(z.enum(IDS)).max(30),
    other_notes: z
      .string()
      .trim()
      .max(NOTES_MAX, `Please keep your notes under ${NOTES_MAX} characters.`)
      .transform((s) => (s ? s : null)),
  })
  .transform((p) => ({ ...p, conditions: [...new Set(p.conditions)] }))
  .refine((p) => !(p.conditions.includes(NO_CONDITIONS) && p.conditions.length > 1), {
    message: "Choose either “No known illnesses” or your illnesses, not both.",
  });

/** Tapping an option: "No known illnesses" clears illnesses, and any illness clears "No known illnesses". */
export function toggleCondition(current: ConditionId[], id: ConditionId): ConditionId[] {
  if (current.includes(id)) return current.filter((c) => c !== id);
  if (id === NO_CONDITIONS) return [NO_CONDITIONS];
  return [...current.filter((c) => c !== NO_CONDITIONS), id];
}

export function conditionLabel(id: string): string | null {
  if (id === NO_CONDITIONS) return "No known illnesses";
  return CONDITIONS.find((c) => c.id === id)?.label ?? null;
}

/** Plain sentence for reading aloud or showing a doctor. */
export function describeProfile(p: Pick<ConditionProfile, "conditions" | "other_notes">) {
  const labels = p.conditions.map(conditionLabel).filter((l): l is string => !!l);
  const parts = [labels.length ? `Pre-existing illnesses: ${labels.join(", ")}.` : "No illnesses chosen."];
  if (p.other_notes) parts.push(`Other notes: ${p.other_notes}`);
  return parts.join(" ");
}

// One row per user, protected by row-level security.
export async function getConditionProfile(): Promise<ConditionProfile | null> {
  const { data, error } = await supabase.from("pre_existing_conditions").select("conditions,other_notes,updated_at").maybeSingle();
  if (error) throw new Error("Your illnesses could not be loaded. Please try again.");
  if (!data) return null;
  return { ...data, conditions: (data.conditions ?? []).filter((c): c is ConditionId => (IDS as string[]).includes(c)) };
}

export async function saveConditionProfile(input: { conditions: ConditionId[]; other_notes: string }) {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Please check your answers.");
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to save your illnesses.");
  const { error } = await supabase
    .from("pre_existing_conditions")
    .upsert({ user_id: user.id, ...parsed.data, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error("Your illnesses could not be saved. Please try again.");
}
