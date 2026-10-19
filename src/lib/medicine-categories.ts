import { expiryStatus, type Medicine } from "./med-types";

export const MEDICINE_CATEGORIES = [
  { id: "tcm", label: "TCM" },
  { id: "western", label: "Western" },
  { id: "uncategorized", label: "Uncategorized" },
] as const;

export type MedicineCategory = (typeof MEDICINE_CATEGORIES)[number]["id"];
export type CategoryFilter = MedicineCategory | "all";

export function medicineCategory(m: Pick<Medicine, "category">): MedicineCategory {
  return MEDICINE_CATEGORIES.find((c) => c.id === m.category)?.id ?? "uncategorized";
}

export function filterMedicines(medicines: Medicine[], category: CategoryFilter, expiry: "all" | "valid" | "expired") {
  return medicines.filter((m) => (category === "all" || medicineCategory(m) === category)
    && (expiry === "all" || expiryStatus(m.expiry_date) === expiry));
}