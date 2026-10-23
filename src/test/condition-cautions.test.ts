import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { cabinetConditionCautions, conditionCautions, nsaidStack } from "@/lib/condition-cautions";
import { buildSymptomPrompt } from "@/lib/symptom-prompt";
import type { Medicine } from "@/lib/med-types";

const med = (name: string, active_ingredients: string[], extra: Partial<Medicine> = {}): Medicine => ({
  id: name, brand_name: name, generic_name: null, strength: null, treats: null, prescriber: null, dispensed_date: null,
  expiry_date: null, instructions: null, warnings: [], is_antibiotic: false, active_ingredients, time_slots: [], in_cabinet: true, ...extra,
});

describe("Saved illnesses vs active ingredients", () => {
  it("warns a user with high blood pressure about pseudoephedrine", () => {
    const c = conditionCautions(med("Sudafed", ["Pseudoephedrine hydrochloride"]), ["high_blood_pressure"]);
    expect(c.map((x) => [x.condition, x.ingredients])).toEqual([["high_blood_pressure", ["pseudoephedrine"]]]);
    expect(c[0]?.message).toContain("raise blood pressure");
  });

  it("does not warn about pseudoephedrine when no matching illness is saved", () => {
    expect(conditionCautions(med("Sudafed", ["pseudoephedrine"]), ["gout"])).toEqual([]);
    expect(conditionCautions(med("Sudafed", ["pseudoephedrine"]), ["none"])).toEqual([]);
  });

  it("warns users with kidney disease or stomach ulcers about NSAIDs", () => {
    const c = conditionCautions(med("Voltaren", ["diclofenac sodium"]), ["kidney_disease", "stomach_ulcer"]);
    expect(c.map((x) => x.condition).sort()).toEqual(["kidney_disease", "stomach_ulcer"]);
  });

  it("warns about aspirin with stomach ulcers but not as a heart-disease risk", () => {
    expect(conditionCautions(med("Cardiprin", ["aspirin"]), ["stomach_ulcer"]).map((x) => x.condition)).toEqual(["stomach_ulcer"]);
    expect(conditionCautions(med("Cardiprin", ["aspirin"]), ["heart_disease"])).toEqual([]);
  });

  it("does not flag paracetamol for high blood pressure", () => {
    expect(conditionCautions(med("Panadol", ["paracetamol"]), ["high_blood_pressure"])).toEqual([]);
  });

  it("skips medicines removed from the cabinet", () => {
    expect(cabinetConditionCautions([med("Nurofen", ["ibuprofen"], { in_cabinet: false })], ["kidney_disease"])).toEqual([]);
  });

  it("flags two or more NSAID products for kidney disease", () => {
    const stack = nsaidStack([med("Nurofen", ["ibuprofen"]), med("Naprosyn", ["naproxen"])], ["kidney_disease"]);
    expect(stack?.medicines.map((m) => m.id)).toEqual(["Nurofen", "Naprosyn"]);
    expect(nsaidStack([med("Nurofen", ["ibuprofen"])], ["kidney_disease"])).toBeNull();
  });
});

describe("Symptom checker prompt", () => {
  it("appends saved chronic illnesses and notes", () => {
    const text = buildSymptomPrompt({ symptoms: ["Dry cough"], details: "", cabinet: [], conditions: ["High blood pressure", "Diabetes", "Asthma"], condition_notes: "Allergic to penicillin" });
    expect(text).toContain("Saved pre-existing illnesses: High blood pressure, Diabetes, Asthma");
    expect(text).toContain("Allergic to penicillin");
  });
});
