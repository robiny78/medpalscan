import { supabase } from "@/integrations/supabase/client";
import type { Medicine } from "./med-types";
import { medicineCategory, type MedicineCategory } from "./medicine-categories";

export async function saveMedicine(m: Medicine, source: string) {
  const { error } = await supabase.from("medicines").insert({
    brand_name: m.brand_name,
    category: medicineCategory(m),
    generic_name: m.generic_name,
    strength: m.strength,
    treats: m.treats,
    prescriber: m.prescriber,
    dispensed_date: m.dispensed_date,
    expiry_date: m.expiry_date,
    warnings: m.warnings,
    is_antibiotic: m.is_antibiotic,
    instructions: m.instructions,
    active_ingredients: m.active_ingredients ?? [],
    time_slots: m.time_slots ?? [],
    pill_count: m.pill_count ?? null,
    source,
    in_cabinet: true,
  });
  if (error) throw new Error(error.message);
}

export async function listMedicines(): Promise<Medicine[]> {
  const { data, error } = await supabase.from("medicines").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Medicine[];
}

export async function updateSlots(id: string, time_slots: string[]) {
  const { error } = await supabase.from("medicines").update({ time_slots }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updateMedicineCategory(id: string, category: MedicineCategory) {
  const { error } = await supabase.from("medicines").update({ category }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updateExpiryDate(id: string, expiry_date: string | null) {
  const { error } = await supabase.from("medicines").update({ expiry_date }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updatePillCount(id: string, pill_count: number) {
  const { error } = await supabase.from("medicines").update({ pill_count }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function clearTodaySchedule() {
  const { error } = await supabase.from("medicines").update({ time_slots: [] }).not("id", "is", null);
  if (error) throw new Error(error.message);
}

/** Removes a medicine the user chose to delete, along with its saved photo. */
export async function deleteMedicine(id: string, photoPath: string | null | undefined) {
  const { error } = await supabase.from("medicines").delete().eq("id", id);
  if (error) throw new Error(error.message);
  if (photoPath) await supabase.storage.from("medicine-photos").remove([photoPath]);
}
