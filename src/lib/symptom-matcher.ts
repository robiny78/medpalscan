import { expiryStatus, ingredientsOf, sharedIngredients, type Medicine } from "./med-types";

export const QUICK_CONDITIONS = [
  { id: "headache", label: "Headache", symptom: "Headache" },
  { id: "fever", label: "Fever", symptom: "Fever" },
  { id: "gastric", label: "Gastric pain", symptom: "Stomach pain" },
] as const;
export type QuickCondition = (typeof QUICK_CONDITIONS)[number]["id"];

// Deliberately narrow: a quick lookup is not a diagnosis or a prescribing engine.
const ACID_INGREDIENTS = new Set([
  "calcium carbonate", "magnesium hydroxide", "aluminium hydroxide",
  "aluminum hydroxide", "magnesium carbonate", "sodium bicarbonate",
  "sodium alginate", "potassium bicarbonate", "magnesium trisilicate",
]);

export function activeCabinet(list: Medicine[]) {
  return list.filter((m) => m.in_cabinet === true && expiryStatus(m.expiry_date) === "valid");
}

export function quickMatches(condition: QuickCondition, list: Medicine[]) {
  const active = activeCabinet(list);
  return active.flatMap((medicine) => {
    if (medicine.is_antibiotic) return [];
    const ingredients = ingredientsOf(medicine);
    // Keep salt names intact for antacids; the shared-ingredient normalizer removes salts.
    const rawIngredients = (medicine.active_ingredients.length
      ? medicine.active_ingredients
      : (medicine.generic_name ?? "").split(/[,+/&]| and /i)
    ).map((s) => s.toLowerCase().trim());
    const relevant = condition === "gastric"
      ? rawIngredients.length > 0 && rawIngredients.every((i) => ACID_INGREDIENTS.has(i))
      : ingredients.length === 1 && ingredients[0] === "paracetamol";
    if (!relevant) return [];
    return [{
      medicine,
      reason: condition === "gastric"
        ? "Antacid: may be relevant to heartburn or acid indigestion only, not unexplained stomach pain."
        : `Paracetamol is commonly used for ${condition === "fever" ? "fever" : "headache"}. This is not a recommendation to take it.`,
      duplicates: sharedIngredients(medicine, active),
      directions: medicine.instructions?.trim() || null,
    }];
  });
}