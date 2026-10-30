import { describe, expect, it } from "vitest";
import { buildInteractionMatrix, newItemInteractions, pairFlags } from "@/lib/drug-interactions";
import type { Medicine } from "@/lib/med-types";

const med = (name: string, active_ingredients: string[], extra: Partial<Medicine> = {}): Medicine => ({
  id: name, brand_name: name, generic_name: null, strength: null, treats: null, prescriber: null, dispensed_date: null,
  expiry_date: null, instructions: null, warnings: [], is_antibiotic: false, active_ingredients, time_slots: [], in_cabinet: true, ...extra,
});

describe("Drug-to-drug interaction matrix", () => {
  it("flags warfarin with ibuprofen as serious bleeding risk", () => {
    const f = pairFlags(med("Warfarin", ["Warfarin sodium"]), med("Nurofen", ["Ibuprofen 200 mg"]));
    expect(f.map((x) => [x.kind, x.ruleId])).toEqual([["serious", "anticoag-nsaid"]]);
  });

  it("flags the same ingredient in two products as a double dose", () => {
    const f = pairFlags(med("Panadol", ["Paracetamol"]), med("Tylenol", ["Acetaminophen"]));
    expect(f.map((x) => x.kind)).toEqual(["same"]);
  });

  it("flags two different NSAIDs as caution but not two identical ones", () => {
    expect(pairFlags(med("A", ["ibuprofen"]), med("B", ["naproxen"])).map((x) => x.ruleId)).toEqual(["two-nsaids"]);
    expect(pairFlags(med("A", ["ibuprofen"]), med("B", ["ibuprofen"])).map((x) => x.kind)).toEqual(["same"]);
  });

  it("flags a TCM herb (danshen) with warfarin", () => {
    const f = pairFlags(med("Fufang Danshen", ["Salvia miltiorrhiza"], { category: "tcm" }), med("Warfarin", ["warfarin"]));
    expect(f[0]?.kind).toBe("serious");
  });

  it("does not flag paracetamol with amlodipine", () => {
    expect(pairFlags(med("Panadol", ["paracetamol"]), med("Norvasc", ["Amlodipine besylate"]))).toEqual([]);
  });

  it("does not treat a calcium salt in atorvastatin as a calcium supplement for thyroid medicine", () => {
    expect(pairFlags(med("Lipitor", ["Atorvastatin calcium"]), med("Eltroxin", ["Levothyroxine"]))).toEqual([]);
    expect(pairFlags(med("Caltrate", ["Calcium carbonate"]), med("Eltroxin", ["Levothyroxine"]))[0]?.ruleId).toBe("thyroid-minerals");
  });

  it("builds a symmetric matrix and counts each flagged pair once", () => {
    const m = buildInteractionMatrix([med("Warfarin", ["warfarin"]), med("Nurofen", ["ibuprofen"]), med("Panadol", ["paracetamol"])]);
    expect(m.pairs).toHaveLength(1);
    expect(m.counts).toEqual({ serious: 1, same: 0, caution: 0 });
    expect(m.cells[0]![1]).toBe(m.cells[1]![0]);
    expect(m.cells[0]![2]).toEqual([]);
  });

  it("checks newly scanned medicines against each other and the cabinet, skipping the saved copy of itself", () => {
    const fresh = (m: Medicine): Medicine => { const { id: _id, ...rest } = m; return rest; };
    const nurofen = fresh(med("Nurofen", ["ibuprofen"]));
    const sertraline = fresh(med("Zoloft", ["sertraline"]));
    const cabinet = [med("Warfarin", ["warfarin"]), med("Nurofen", ["ibuprofen"])];
    const found = newItemInteractions([nurofen, sertraline], cabinet);
    expect(found.map((f) => [f.newMed.brand_name, f.other.brand_name, f.flags[0]!.ruleId])).toEqual([
      ["Nurofen", "Warfarin", "anticoag-nsaid"],
      ["Nurofen", "Zoloft", "ssri-bleed"],
      ["Zoloft", "Warfarin", "ssri-bleed"],
    ]);
  });
});
