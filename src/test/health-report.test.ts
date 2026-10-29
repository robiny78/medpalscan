import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildHealthReport, type ReportInput } from "@/lib/health-report";
import { lastDays, type HealthLog } from "@/lib/health-log";
import type { Medicine } from "@/lib/med-types";

const week = lastDays(7, new Date(2026, 9, 29));
const base: ReportInput = {
  today: "2026-10-29", week, symptoms: [], details: "", lastCheck: null, conditions: [], conditionNotes: null,
  logs: [], heightCm: null, latestWeight: null, medicines: [], doses: [], appointments: [], questions: [], advice: [],
};
const log = (log_date: string, over: Partial<HealthLog> = {}): HealthLog => ({ log_date, sleep_hours: null, weight_kg: null, headache: null, note: null, ...over });
const med = (over: Partial<Medicine>): Medicine => ({
  brand_name: null, generic_name: null, strength: null, treats: null, prescriber: null, dispensed_date: null, expiry_date: null,
  warnings: [], is_antibiotic: false, instructions: null, active_ingredients: [], time_slots: [], ...over,
});

describe("health report", () => {
  it("says nothing needs a doctor when records are empty", () => {
    expect(buildHealthReport(base).level).toBe("monitor");
  });

  it("treats chest pain, shortness of breath and blood in phlegm as urgent", () => {
    for (const s of ["Chest pain", "Short of breath", "Blood in phlegm"])
      expect(buildHealthReport({ ...base, symptoms: [s] }).level).toBe("urgent");
  });

  it("ignores 'None' choices", () => {
    expect(buildHealthReport({ ...base, symptoms: ["No pain symptoms"] }).level).toBe("monitor");
  });

  it("asks for a doctor visit for fever with diabetes, but not fever alone", () => {
    expect(buildHealthReport({ ...base, symptoms: ["Fever"] }).level).toBe("monitor");
    expect(buildHealthReport({ ...base, symptoms: ["Fever"], conditions: ["diabetes"] }).level).toBe("see_doctor");
  });

  it("asks for a doctor visit for vomiting together with diarrhoea", () => {
    expect(buildHealthReport({ ...base, symptoms: ["Vomiting"] }).level).toBe("monitor");
    expect(buildHealthReport({ ...base, symptoms: ["Vomiting", "Diarrhoea"] }).level).toBe("see_doctor");
  });

  it("asks for a doctor visit after a severe headache in the log", () => {
    expect(buildHealthReport({ ...base, logs: [log("2026-10-28", { headache: 3 })] }).level).toBe("see_doctor");
  });

  it("flags headaches on 3 of 7 days to mention, not 2", () => {
    const two = [log("2026-10-27", { headache: 1 }), log("2026-10-28", { headache: 1 })];
    expect(buildHealthReport({ ...base, logs: two }).level).toBe("monitor");
    expect(buildHealthReport({ ...base, logs: [...two, log("2026-10-29", { headache: 2 })] }).level).toBe("mention");
  });

  it("flags average sleep under 5 hours over 3 nights", () => {
    const short = ["2026-10-27", "2026-10-28", "2026-10-29"].map((d) => log(d, { sleep_hours: 4 }));
    expect(buildHealthReport({ ...base, logs: short }).level).toBe("mention");
    expect(buildHealthReport({ ...base, logs: short.slice(0, 2) }).level).toBe("monitor");
  });

  it("flags a BMI outside the healthy range using Singapore cut-offs", () => {
    const healthy = buildHealthReport({ ...base, heightCm: 160, latestWeight: { log_date: "2026-10-29", weight_kg: 55 } });
    expect(healthy.level).toBe("monitor");
    const obese = buildHealthReport({ ...base, heightCm: 160, latestWeight: { log_date: "2026-10-29", weight_kg: 71 } });
    expect(obese.level).toBe("mention");
  });

  it("flags 3 skipped doses in the week, not 2", () => {
    const dose = (i: number) => ({ id: String(i), medicine_id: "m", slot: "morning", dose_date: week[i]!, status: "skipped" as const, recorded_at: "" });
    expect(buildHealthReport({ ...base, doses: [dose(4), dose(5)] }).level).toBe("monitor");
    expect(buildHealthReport({ ...base, doses: [dose(4), dose(5), dose(6)] }).level).toBe("mention");
  });

  it("flags a decongestant with high blood pressure", () => {
    const r = buildHealthReport({ ...base, conditions: ["high_blood_pressure"], medicines: [med({ brand_name: "Sudafed", active_ingredients: ["pseudoephedrine"] })] });
    expect(r.level).toBe("mention");
    expect(r.reasons.some((x) => x.text.includes("Sudafed"))).toBe(true);
  });

  it("uses the most serious reason as the overall result", () => {
    const r = buildHealthReport({ ...base, symptoms: ["Chest pain"], logs: [log("2026-10-28", { headache: 3 })] });
    expect(r.level).toBe("urgent");
    expect(r.reasons[0]!.level).toBe("urgent");
  });
});
