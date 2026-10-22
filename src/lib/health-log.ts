import { supabase } from "@/integrations/supabase/client";
import { localDateKey } from "./dose-log";

export type HealthLog = {
  log_date: string;
  sleep_hours: number | null;
  weight_kg: number | null;
  headache: number | null;
  note: string | null;
};
export type HealthLogPatch = Partial<Omit<HealthLog, "log_date">>;

export const SLEEP_CHOICES = [3, 4, 5, 6, 7, 8, 9, 10] as const;
export const HEADACHE_LEVELS = [
  { value: 0, label: "None" },
  { value: 1, label: "Mild" },
  { value: 2, label: "Moderate" },
  { value: 3, label: "Severe" },
] as const;
export const NOTE_MAX = 500;
export const WEIGHT_MIN = 20;
export const WEIGHT_MAX = 300;

/** Headache on this many of the last 7 days prompts a doctor conversation. */
export const FREQUENT_HEADACHE_DAYS = 3;
/** Weight change (kg) across the week that is worth mentioning to a doctor. */
export const WEIGHT_CHANGE_KG = 2;

export function headacheLabel(v: number | null | undefined) {
  return HEADACHE_LEVELS.find((h) => h.value === v)?.label ?? null;
}

/** The last `n` local calendar dates, oldest first, ending on `end`. */
export function lastDays(n = 7, end: Date = new Date()) {
  return Array.from({ length: n }, (_, i) => localDateKey(new Date(end.getFullYear(), end.getMonth(), end.getDate() - (n - 1 - i))));
}

export function dayLabel(key: string, today = localDateKey()) {
  if (key === today) return "Today";
  if (key === lastDays(2, toDate(today))[0]) return "Yesterday";
  return toDate(key).toLocaleDateString([], { weekday: "short", day: "numeric" });
}

/** Short weekday for chart columns, e.g. "Fri"; "Today" for today. */
export function shortDayLabel(key: string, today = localDateKey()) {
  return key === today ? "Today" : toDate(key).toLocaleDateString([], { weekday: "short" });
}

function toDate(key: string) {
  const [y = 1970, m = 1, d = 1] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Returns an error message, or null when the weight is acceptable. */
export function validateWeight(raw: string): { value: number | null; error: string | null } {
  const text = raw.trim().replace(",", ".");
  if (!text) return { value: null, error: null };
  const value = Number(text);
  if (!Number.isFinite(value) || value < WEIGHT_MIN || value > WEIGHT_MAX)
    return { value: null, error: `Enter a weight between ${WEIGHT_MIN} and ${WEIGHT_MAX} kg.` };
  return { value: Math.round(value * 10) / 10, error: null };
}

export type WeekSummary = {
  sleepDays: number;
  sleepAverage: number | null;
  headacheDays: number;
  severeHeadache: boolean;
  weightFirst: number | null;
  weightLast: number | null;
  weightChange: number | null;
  prompts: string[];
};

/** Plain-language weekly summary. Prompts suggest talking to a doctor; they never diagnose. */
export function summarizeWeek(logs: HealthLog[], days: string[]): WeekSummary {
  const inWeek = days.map((d) => logs.find((l) => l.log_date === d)).filter((l): l is HealthLog => !!l);
  const sleeps = inWeek.map((l) => l.sleep_hours).filter((v): v is number => v != null);
  const weights = inWeek.filter((l) => l.weight_kg != null).map((l) => Number(l.weight_kg));
  const headacheDays = inWeek.filter((l) => (l.headache ?? 0) > 0).length;
  const severeHeadache = inWeek.some((l) => l.headache === 3);
  const weightFirst: number | null = weights[0] ?? null;
  const weightLast: number | null = weights[weights.length - 1] ?? null;
  const weightChange = weights.length >= 2 && weightFirst != null && weightLast != null ? Math.round((weightLast - weightFirst) * 10) / 10 : null;

  const prompts: string[] = [];
  if (severeHeadache)
    prompts.push("You logged a severe headache. If a headache is sudden and very bad, or comes with fever, stiff neck, weakness, confusion or trouble speaking, call emergency services now.");
  if (headacheDays >= FREQUENT_HEADACHE_DAYS)
    prompts.push(`You had a headache on ${headacheDays} of the last 7 days. Please mention this to your doctor.`);
  if (weightChange != null && Math.abs(weightChange) >= WEIGHT_CHANGE_KG)
    prompts.push(`Your weight changed by ${Math.abs(weightChange).toFixed(1)} kg this week. Tell your doctor if you were not expecting this.`);

  return {
    sleepDays: sleeps.length,
    sleepAverage: sleeps.length ? Math.round((sleeps.reduce((a, b) => a + Number(b), 0) / sleeps.length) * 10) / 10 : null,
    headacheDays,
    severeHeadache,
    weightFirst,
    weightLast,
    weightChange,
    prompts,
  };
}

export async function listHealthLogs(from: string, to: string): Promise<HealthLog[]> {
  const { data, error } = await supabase
    .from("health_logs")
    .select("log_date,sleep_hours,weight_kg,headache,note")
    .gte("log_date", from)
    .lte("log_date", to)
    .order("log_date");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    ...r,
    sleep_hours: r.sleep_hours == null ? null : Number(r.sleep_hours),
    weight_kg: r.weight_kg == null ? null : Number(r.weight_kg),
  }));
}

/** Saves only the fields given; other fields already logged that day are kept. */
export async function saveHealthLog(date: string, patch: HealthLogPatch) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to save your log.");
  const { error } = await supabase.from("health_logs").upsert(
    { user_id: user.id, log_date: date, ...patch, updated_at: new Date().toISOString() },
    { onConflict: "user_id,log_date" },
  );
  if (error) throw new Error(error.message);
}
