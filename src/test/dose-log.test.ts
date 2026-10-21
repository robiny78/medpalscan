import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { doseKey, indexDoses, localDateKey, type DoseLog } from "@/lib/dose-log";

const log = (over: Partial<DoseLog>): DoseLog => ({
  id: "1", medicine_id: "med-a", slot: "morning", dose_date: "2026-10-21", status: "taken", recorded_at: "2026-10-21T00:05:00Z", ...over,
});

describe("dose check-off", () => {
  it("files a dose under the phone's local calendar date, not UTC", () => {
    // 00:30 local time on 22 Oct must stay 22 Oct even where UTC is still 21 Oct.
    expect(localDateKey(new Date(2026, 9, 22, 0, 30))).toBe("2026-10-22");
  });

  it("keeps one record per medicine per time slot, newest wins", () => {
    const map = indexDoses([
      log({ id: "late", status: "skipped", recorded_at: "2026-10-21T02:00:00Z" }),
      log({ id: "early", status: "taken", recorded_at: "2026-10-21T01:00:00Z" }),
    ]);
    expect(map.size).toBe(1);
    expect(map.get(doseKey("med-a", "morning"))?.status).toBe("skipped");
  });

  it("records the same medicine separately for each time slot", () => {
    const map = indexDoses([log({ id: "m" }), log({ id: "e", slot: "evening", status: "skipped" })]);
    expect(map.get(doseKey("med-a", "morning"))?.status).toBe("taken");
    expect(map.get(doseKey("med-a", "evening"))?.status).toBe("skipped");
  });
});
