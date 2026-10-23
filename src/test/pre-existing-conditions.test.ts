import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { NOTES_MAX, profileSchema, toggleCondition } from "@/lib/pre-existing-conditions";

describe("pre-existing illnesses", () => {
  it("choosing 'No known illnesses' clears chosen illnesses", () => {
    expect(toggleCondition(["diabetes", "asthma"], "none")).toEqual(["none"]);
  });

  it("choosing an illness clears 'No known illnesses'", () => {
    expect(toggleCondition(["none"], "diabetes")).toEqual(["diabetes"]);
  });

  it("rejects saving 'No known illnesses' together with an illness", () => {
    expect(profileSchema.safeParse({ conditions: ["none", "gout"], other_notes: "" }).success).toBe(false);
  });

  it("rejects illnesses that are not on the list", () => {
    expect(profileSchema.safeParse({ conditions: ["made_up"], other_notes: "" }).success).toBe(false);
  });

  it("keeps notes up to 1000 characters and rejects longer notes", () => {
    expect(NOTES_MAX).toBe(1000);
    expect(profileSchema.safeParse({ conditions: [], other_notes: "a".repeat(1000) }).success).toBe(true);
    expect(profileSchema.safeParse({ conditions: [], other_notes: "a".repeat(1001) }).success).toBe(false);
  });

  it("stores blank notes as empty", () => {
    const r = profileSchema.parse({ conditions: ["diabetes", "diabetes"], other_notes: "   " });
    expect(r).toEqual({ conditions: ["diabetes"], other_notes: null });
  });
});
