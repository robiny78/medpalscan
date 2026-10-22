import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { lastDays, summarizeWeek, validateWeight, type HealthLog } from "@/lib/health-log";

const days = lastDays(7, new Date(2026, 9, 22));
const log = (log_date: string, over: Partial<HealthLog> = {}): HealthLog => ({
  log_date, sleep_hours: null, weight_kg: null, headache: null, note: null, ...over,
});

describe("health log", () => {
  it("covers the last 7 local days ending today, oldest first", () => {
    expect(days).toEqual(["2026-10-16", "2026-10-17", "2026-10-18", "2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22"]);
  });

  it("averages sleep only over nights that were logged", () => {
    const s = summarizeWeek([log("2026-10-20", { sleep_hours: 6 }), log("2026-10-22", { sleep_hours: 7 })], days);
    expect(s.sleepAverage).toBe(6.5);
    expect(s.sleepDays).toBe(2);
  });

  it("ignores entries older than the 7-day window", () => {
    const s = summarizeWeek([log("2026-10-10", { headache: 2 }), log("2026-10-22", { headache: 0 })], days);
    expect(s.headacheDays).toBe(0);
  });

  it("prompts a doctor conversation for headache on 3 of 7 days, not 2", () => {
    const two = [log("2026-10-20", { headache: 1 }), log("2026-10-21", { headache: 2 })];
    expect(summarizeWeek(two, days).prompts).toEqual([]);
    const three = [...two, log("2026-10-22", { headache: 1 })];
    expect(summarizeWeek(three, days).prompts.some((p) => p.includes("3 of the last 7 days"))).toBe(true);
  });

  it("shows emergency warning signs whenever a severe headache is logged", () => {
    const s = summarizeWeek([log("2026-10-22", { headache: 3 })], days);
    expect(s.severeHeadache).toBe(true);
    expect(s.prompts[0]).toContain("call emergency services");
  });

  it("flags a weekly weight change of 2 kg or more, not 1.9 kg", () => {
    const small = summarizeWeek([log("2026-10-16", { weight_kg: 62 }), log("2026-10-22", { weight_kg: 60.1 })], days);
    expect(small.weightChange).toBe(-1.9);
    expect(small.prompts).toEqual([]);
    const big = summarizeWeek([log("2026-10-16", { weight_kg: 62 }), log("2026-10-22", { weight_kg: 60 })], days);
    expect(big.prompts).toHaveLength(1);
  });

  it("accepts weights from 20 to 300 kg with comma decimals and rejects others", () => {
    expect(validateWeight("62,46")).toEqual({ value: 62.5, error: null });
    expect(validateWeight("")).toEqual({ value: null, error: null });
    expect(validateWeight("19").error).not.toBeNull();
    expect(validateWeight("301").error).not.toBeNull();
    expect(validateWeight("abc").error).not.toBeNull();
  });
});
