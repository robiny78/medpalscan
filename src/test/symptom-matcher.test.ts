import { afterEach, describe, expect, it, vi } from "vitest";
import { quickMatches } from "@/lib/symptom-matcher";
import type { Medicine } from "@/lib/med-types";

const med = (overrides: Partial<Medicine> = {}): Medicine => ({
  id: "panadol", brand_name: "Panadol", generic_name: "paracetamol", strength: "500 mg",
  treats: "Pain and fever", prescriber: null, dispensed_date: null, expiry_date: "2030-12",
  instructions: null, warnings: [], is_antibiotic: false, active_ingredients: ["paracetamol"],
  time_slots: [], in_cabinet: true, ...overrides,
});
afterEach(() => vi.useRealTimers());
describe("Instant symptom cabinet matches", () => {
  it.each(["headache", "fever"] as const)("matches paracetamol for %s", (condition) => {
    expect(quickMatches(condition, [med()]).map((m) => m.medicine.id)).toEqual(["panadol"]);
  });
  it("only includes active medicines with known valid expiry", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-10-19T05:48:00Z"));
    expect(quickMatches("headache", [med(), med({ id: "removed", in_cabinet: false }), med({ id: "expired", expiry_date: "2020-01" }), med({ id: "unknown", expiry_date: null })]).map((m) => m.medicine.id)).toEqual(["panadol"]);
  });
  it("warns about acetaminophen in an otherwise unrelated cabinet product", () => {
    const cold = med({ id: "tylenol", brand_name: "Tylenol Cold", active_ingredients: ["acetaminophen", "phenylephrine"] });
    const matches = quickMatches("headache", [med(), cold]);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.duplicates.map((d) => ({ id: d.med.id, shared: d.shared }))).toEqual([{ id: "tylenol", shared: ["paracetamol"] }]);
  });
  it("matches antacids for acid-related gastric symptoms but not analgesics", () => {
    const antacid = med({ id: "antacid", generic_name: "calcium carbonate", active_ingredients: ["calcium carbonate"] });
    expect(quickMatches("gastric", [med(), antacid]).map((m) => m.medicine.id)).toEqual(["antacid"]);
  });
  it("excludes antibiotics and unsupported combination medicines", () => {
    expect(quickMatches("fever", [med({ is_antibiotic: true }), med({ active_ingredients: ["paracetamol", "codeine"] })])).toEqual([]);
  });
  it("preserves saved dosage limits without inventing missing instructions", () => {
    const instructions = "One tablet as prescribed. Maximum 3 tablets in 24 hours.";
    expect(quickMatches("headache", [med({ instructions })])[0]?.directions).toBe(instructions);
    expect(quickMatches("headache", [med()])[0]?.directions).toBeNull();
  });
});