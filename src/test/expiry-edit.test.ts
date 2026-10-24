import { describe, expect, it } from "vitest";
import { describeExpiry, formatExpiry, parseExpiry } from "@/lib/expiry-edit";
import { expiryStatus } from "@/lib/med-types";

describe("Editing a medicine's expiry date", () => {
  it("saves a full date as YYYY-MM-DD", () => {
    expect(formatExpiry({ year: 2027, month: 3, day: 5 })).toBe("2027-03-05");
  });
  it("saves a month-only label date as YYYY-MM", () => {
    expect(formatExpiry({ year: 2027, month: 11, day: null })).toBe("2027-11");
  });
  it("rejects days that do not exist in the month", () => {
    expect(formatExpiry({ year: 2027, month: 2, day: 29 })).toBeNull();
    expect(formatExpiry({ year: 2028, month: 2, day: 29 })).toBe("2028-02-29");
    expect(formatExpiry({ year: 2027, month: 4, day: 31 })).toBeNull();
  });
  it("reads back saved dates so the editor starts from the current value", () => {
    expect(parseExpiry("2027-03-05")).toEqual({ year: 2027, month: 3, day: 5 });
    expect(parseExpiry("2027-11")).toEqual({ year: 2027, month: 11, day: null });
    expect(parseExpiry("soon")).toBeNull();
  });
  it("describes month-only expiry as the end of that month", () => {
    expect(describeExpiry("2027-11")).toBe("November 2027 (end of month)");
    expect(describeExpiry(null)).toBe("Not set");
  });
  it("an amended past date makes the medicine show as expired", () => {
    expect(expiryStatus(formatExpiry({ year: 2020, month: 1, day: 1 }))).toBe("expired");
    expect(expiryStatus(formatExpiry({ year: 2099, month: 1, day: null }))).toBe("valid");
  });
});
