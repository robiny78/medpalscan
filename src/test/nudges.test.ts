import { describe, expect, it } from "vitest";
import { EXPIRING_SOON_DAYS, LOW_SUPPLY_PILLS, daysUntilExpiry, expiringSoon, lowSupply } from "@/lib/med-types";

function isoInDays(days: number) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

describe("Expiry & supply nudges", () => {
  it("flags medicines expiring within the 30-day window", () => {
    expect(EXPIRING_SOON_DAYS).toBe(30);
    expect(expiringSoon(isoInDays(EXPIRING_SOON_DAYS - 1))).toBe(true);
    expect(expiringSoon(isoInDays(EXPIRING_SOON_DAYS + 1))).toBe(false);
  });
  it("does not flag already-expired or unknown expiry", () => {
    expect(expiringSoon(isoInDays(-1))).toBe(false);
    expect(expiringSoon(null)).toBe(false);
    expect(expiringSoon("not a date")).toBe(false);
  });
  it("treats a month-only expiry by the end of that month", () => {
    const now = new Date();
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59);
    const days = Math.round((endOfMonth.getTime() - now.getTime()) / 86400000);
    const monthOnly = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    expect(expiringSoon(monthOnly)).toBe(days <= EXPIRING_SOON_DAYS);
  });
  it("flags low supply at or below 10 pills and ignores unknown counts", () => {
    expect(LOW_SUPPLY_PILLS).toBe(10);
    expect(lowSupply(5)).toBe(true);
    expect(lowSupply(LOW_SUPPLY_PILLS)).toBe(true);
    expect(lowSupply(LOW_SUPPLY_PILLS + 1)).toBe(false);
    expect(lowSupply(null)).toBe(false);
    expect(lowSupply(undefined)).toBe(false);
  });
  it("counts whole days until a full-date expiry", () => {
    expect(daysUntilExpiry(isoInDays(3))).toBeGreaterThanOrEqual(2);
    expect(daysUntilExpiry(isoInDays(3))).toBeLessThanOrEqual(4);
    expect(daysUntilExpiry(null)).toBeNull();
  });
});
