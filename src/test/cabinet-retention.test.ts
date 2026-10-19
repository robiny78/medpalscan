import { describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => ({ update: vi.fn(), not: vi.fn(), delete: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn(() => query) } }));
import { clearTodaySchedule } from "@/lib/cabinet";

describe("Today clear preserves Cabinet", () => {
  it("only clears schedule slots and never deletes medicine rows", async () => {
    query.update.mockReturnValue(query);
    query.not.mockResolvedValue({ error: null });
    await clearTodaySchedule();
    expect(query.update).toHaveBeenCalledWith({ time_slots: [] });
    expect(query.not).toHaveBeenCalledWith("id", "is", null);
    expect(query.delete).not.toHaveBeenCalled();
  });
});