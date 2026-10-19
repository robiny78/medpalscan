import { beforeEach, describe, expect, it, vi } from "vitest";
import { filterMedicines, medicineCategory } from "@/lib/medicine-categories";
import type { Medicine } from "@/lib/med-types";

const query = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(() => query) } }));
import { saveMedicine, updateMedicineCategory } from "@/lib/cabinet";

const base: Medicine = { brand_name: "Example", generic_name: null, strength: null, treats: null, prescriber: null,
  dispensed_date: null, expiry_date: "2099-12-31", instructions: null, warnings: [], is_antibiotic: false,
  active_ingredients: [], time_slots: [] };
const medicines: Medicine[] = [
  { ...base, id: "t", category: "tcm" },
  { ...base, id: "w", category: "western" },
  { ...base, id: "expired", category: "tcm", expiry_date: "2000-01-01" },
  { ...base, id: "unknown" },
];

beforeEach(() => {
  vi.clearAllMocks();
  query.insert.mockResolvedValue({ error: null });
  query.update.mockReturnValue(query);
  query.eq.mockResolvedValue({ error: null });
});

describe("Medicine categories", () => {
  it("filters TCM and Western separately", () => {
    expect(filterMedicines(medicines, "tcm", "all").map((m) => m.id)).toEqual(["t", "expired"]);
    expect(filterMedicines(medicines, "western", "all").map((m) => m.id)).toEqual(["w"]);
  });
  it("combines category and expiry filters", () => {
    expect(filterMedicines(medicines, "tcm", "valid").map((m) => m.id)).toEqual(["t"]);
    expect(filterMedicines(medicines, "tcm", "expired").map((m) => m.id)).toEqual(["expired"]);
  });
  it("keeps existing unclassified medicines accessible without guessing", () => {
    expect(medicineCategory(base)).toBe("uncategorized");
    expect(filterMedicines(medicines, "uncategorized", "all").map((m) => m.id)).toEqual(["unknown"]);
    expect(filterMedicines(medicines, "all", "all")).toHaveLength(4);
  });
  it("saves the selected category with a new medicine", async () => {
    await saveMedicine({ ...base, category: "tcm" }, "scan");
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ category: "tcm" }));
  });
  it("changes only the selected medicine category", async () => {
    await updateMedicineCategory("w", "western");
    expect(query.update).toHaveBeenCalledWith({ category: "western" });
    expect(query.eq).toHaveBeenCalledWith("id", "w");
  });
});