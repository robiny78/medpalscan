import { supabase } from "@/integrations/supabase/client";

export const HEIGHT_MIN_CM = 90;
export const HEIGHT_MAX_CM = 250;

export type BmiClass = "underweight" | "healthy" | "overweight" | "obese";

/** Singapore Health Promotion Board cut-offs for Asian adults. */
export const BMI_CLASSES: { id: BmiClass; label: string; range: string; risk: string; min: number }[] = [
  { id: "underweight", label: "Underweight", range: "Below 18.5", risk: "Possible risk of poor nutrition and weak bones.", min: 0 },
  { id: "healthy", label: "Healthy weight", range: "18.5 – 22.9", risk: "Low risk of weight-related illness.", min: 18.5 },
  { id: "overweight", label: "Overweight", range: "23.0 – 27.4", risk: "Moderate risk of heart disease, diabetes and stroke.", min: 23 },
  { id: "obese", label: "Obese", range: "27.5 and above", risk: "High risk of heart disease, diabetes and stroke.", min: 27.5 },
];

/** BMI rounded to one decimal, or null when either value is missing. */
export function calculateBmi(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export function classifyBmi(bmi: number): (typeof BMI_CLASSES)[number] {
  return [...BMI_CLASSES].reverse().find((c) => bmi >= c.min) ?? BMI_CLASSES[0]!;
}

/** Accepts centimetres ("162") or metres ("1.62"). */
export function validateHeight(raw: string): { value: number | null; error: string | null } {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null, error: "Enter your height in centimetres." };
  let value = Number(text);
  if (Number.isFinite(value) && value > 0.9 && value <= 2.5) value *= 100;
  if (!Number.isFinite(value) || value < HEIGHT_MIN_CM || value > HEIGHT_MAX_CM)
    return { value: null, error: `Enter a height between ${HEIGHT_MIN_CM} and ${HEIGHT_MAX_CM} cm.` };
  return { value: Math.round(value * 10) / 10, error: null };
}

export async function getHeight(userId: string): Promise<number | null> {
  const { data, error } = await supabase.from("body_profiles").select("height_cm").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Your height could not be loaded.");
  return data ? Number(data.height_cm) : null;
}

export async function saveHeight(userId: string, heightCm: number) {
  const { error } = await supabase
    .from("body_profiles")
    .upsert({ user_id: userId, height_cm: heightCm, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error("Your height could not be saved. Please try again.");
}

/** Most recent weight ever logged, not only this week. */
export async function getLatestWeight(userId: string): Promise<{ log_date: string; weight_kg: number } | null> {
  const { data, error } = await supabase
    .from("health_logs")
    .select("log_date,weight_kg")
    .eq("user_id", userId)
    .not("weight_kg", "is", null)
    .order("log_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Your weight could not be loaded.");
  return data?.weight_kg == null ? null : { log_date: data.log_date, weight_kg: Number(data.weight_kg) };
}
