import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { addCaregiver, groupDosesByDate, orderedSections, shareSchema, toggleSection } from "@/lib/caregiver";

describe("caregiver sharing", () => {
  it("requires at least one chosen section", () => {
    expect(shareSchema.safeParse({ caregiver_email: "care@example.com", sections: [] }).success).toBe(false);
    expect(shareSchema.safeParse({ caregiver_email: "care@example.com", sections: ["doses"] }).success).toBe(true);
  });

  it("only allows the five known sections", () => {
    expect(shareSchema.safeParse({ caregiver_email: "care@example.com", sections: ["photos"] }).success).toBe(false);
    expect(orderedSections(["visits", "photos", "medicines"])).toEqual(["medicines", "visits"]);
  });

  it("stores the caregiver email in lower case", () => {
    const r = shareSchema.parse({ caregiver_email: "  Care@Example.COM ", sections: ["medicines"] });
    expect(r.caregiver_email).toBe("care@example.com");
  });

  it("refuses to share with the user's own email", async () => {
    await expect(addCaregiver("u1", { caregiver_email: "Me@Example.com", sections: ["medicines"] }, "me@example.com")).rejects.toThrow(/not your own/);
  });

  it("toggles sections on and off", () => {
    expect(toggleSection(["medicines"], "doses")).toEqual(["medicines", "doses"]);
    expect(toggleSection(["medicines", "doses"], "medicines")).toEqual(["doses"]);
  });

  it("groups dose history by day, newest first, with taken and skipped counts", () => {
    const g = groupDosesByDate([
      { medicine_id: "a", medicine_name: "A", slot: "morning", dose_date: "2026-10-25", status: "taken", recorded_at: "2026-10-25T00:00:00Z" },
      { medicine_id: "a", medicine_name: "A", slot: "morning", dose_date: "2026-10-26", status: "skipped", recorded_at: "2026-10-26T00:00:00Z" },
      { medicine_id: "b", medicine_name: "B", slot: "evening", dose_date: "2026-10-26", status: "taken", recorded_at: "2026-10-26T11:00:00Z" },
    ]);
    expect(g.map((d) => d.date)).toEqual(["2026-10-26", "2026-10-25"]);
    expect(g[0]).toMatchObject({ taken: 1, skipped: 1 });
  });
});
