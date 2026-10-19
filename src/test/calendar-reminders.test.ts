import { describe, expect, it } from "vitest";
import { createReminderCalendar, DEFAULT_REMINDERS, reminderSchema } from "@/lib/calendar-reminders";
import type { Medicine } from "@/lib/med-types";

const medicine = { in_cabinet: true, time_slots: ["morning", "afternoon", "evening", "bedtime"], expiry_date: "2099-12-31" } as Medicine;
const now = new Date(2099, 0, 1, 0, 0);
describe("Portable Today calendar alerts", () => {
  it("exports all four scheduled slots with alerts at adjustable local times", () => {
    const result = createReminderCalendar([medicine], { ...DEFAULT_REMINDERS, morning: "09:15" }, now);
    expect(result.count).toBe(120);
    expect(result.text).toContain("DTSTART:20990101T091500\r\n");
    for (const time of ["130000", "190000", "220000"]) expect(result.text).toContain(`DTSTART:20990101T${time}`);
    expect(result.text.match(/BEGIN:VALARM/g)?.length).toBe(120);
    expect(result.text).toContain("TRIGGER:PT0S");
    expect(result.text).not.toContain("https://");
  });
  it("omits disabled slots and medicines removed from Today or Cabinet", () => {
    expect(createReminderCalendar([medicine], { ...DEFAULT_REMINDERS, enabled_slots: ["morning"] }, now).count).toBe(30);
    expect(createReminderCalendar([{ ...medicine, time_slots: [] }], DEFAULT_REMINDERS, now).count).toBe(0);
    expect(createReminderCalendar([{ ...medicine, in_cabinet: false }], DEFAULT_REMINDERS, now).count).toBe(0);
  });
  it("stops alerts after expiry and skips times already passed", () => {
    expect(createReminderCalendar([{ ...medicine, expiry_date: "2099-01-02" }], DEFAULT_REMINDERS, now).count).toBe(8);
    expect(createReminderCalendar([medicine], DEFAULT_REMINDERS, new Date(2099, 0, 1, 14)).count).toBe(118);
  });
  it("validates editable times and slot names", () => {
    expect(reminderSchema.safeParse({ ...DEFAULT_REMINDERS, morning: "24:00" }).success).toBe(false);
    expect(reminderSchema.safeParse({ ...DEFAULT_REMINDERS, enabled_slots: ["lunch"] }).success).toBe(false);
    expect(reminderSchema.safeParse({ ...DEFAULT_REMINDERS, bedtime: "23:45" }).success).toBe(true);
  });
});