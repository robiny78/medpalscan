import { supabase } from "@/integrations/supabase/client";
import type { Medicine } from "./med-types";

export async function saveMedicine(m: Medicine, source: string) {
  const { error } = await supabase.from("medicines").insert({
    brand_name: m.brand_name,
    generic_name: m.generic_name,
    strength: m.strength,
    treats: m.treats,
    prescriber: m.prescriber,
    dispensed_date: m.dispensed_date,
    expiry_date: m.expiry_date,
    warnings: m.warnings,
    is_antibiotic: m.is_antibiotic,
    instructions: m.instructions,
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
