import { supabase } from "@/integrations/supabase/client";

export type DoseStatus = "taken" | "skipped";
export type DoseLog = {
  id: string;
  medicine_id: string;
  slot: string;
  dose_date: string;
  status: DoseStatus;
  recorded_at: string;
};

/** Calendar date in the phone's local time zone (YYYY-MM-DD), not UTC. */
export function localDateKey(d: Date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function doseKey(medicineId: string, slot: string) {
  return `${medicineId}:${slot}`;
}

/** One record per medicine per time slot; the newest record wins. */
export function indexDoses(logs: DoseLog[]) {
  const map = new Map<string, DoseLog>();
  for (const log of [...logs].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))) map.set(doseKey(log.medicine_id, log.slot), log);
  return map;
}

export function formatRecordedTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export async function listDoseLogs(date: string): Promise<DoseLog[]> {
  const { data, error } = await supabase
    .from("dose_logs")
    .select("id,medicine_id,slot,dose_date,status,recorded_at")
    .eq("dose_date", date);
  if (error) throw new Error(error.message);
  return (data ?? []) as DoseLog[];
}

export async function recordDose(medicineId: string, slot: string, date: string, status: DoseStatus) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to record doses.");
  const { error } = await supabase.from("dose_logs").upsert(
    { user_id: user.id, medicine_id: medicineId, slot, dose_date: date, status, recorded_at: new Date().toISOString() },
    { onConflict: "user_id,medicine_id,slot,dose_date" },
  );
  if (error) throw new Error(error.message);
}

export async function undoDose(id: string) {
  const { error } = await supabase.from("dose_logs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/** All dose records between two local dates (inclusive), for reports. */
export async function listDoseLogsBetween(from: string, to: string): Promise<DoseLog[]> {
  const { data, error } = await supabase
    .from("dose_logs")
    .select("id,medicine_id,slot,dose_date,status,recorded_at")
    .gte("dose_date", from)
    .lte("dose_date", to);
  if (error) throw new Error(error.message);
  return (data ?? []) as DoseLog[];
}
