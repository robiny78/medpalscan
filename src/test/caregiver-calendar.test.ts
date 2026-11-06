import { describe, expect, it } from "vitest";
import { createCaregiverCalendar } from "@/lib/caregiver-calendar";
import { createReminderCalendar, DEFAULT_REMINDERS } from "@/lib/calendar-reminders";
import type { CaregiverView } from "@/lib/caregiver";

const medicine = {
  id: "medicine-a", brand_name: "Private medicine", generic_name: null, strength: null, treats: null,
  instructions: null, expiry_date: "2099-12-31", time_slots: ["morning", "bedtime"], pill_count: 20,
  category: "western", package_colour: null, pill_shape: null, imprint: null, warnings: [], is_antibiotic: false,
};
const view: CaregiverView = { owner_email: "private@example.com", sections: ["medicines"], medicines: [medicine] };
const now = new Date(2099, 0, 1, 0);

describe("Caregiver calendar copies", () => {
  it("exports only the shared scheduled slots for 30 days at caregiver-selected local times", () => {
    const settings = { ...DEFAULT_REMINDERS, morning: "09:15" };
    const result = createCaregiverCalendar(view, "share-a", settings, now);
    expect(result.count).toBe(60);
    expect(result.text).toContain("DTSTART:20990101T091500\r\n");
    expect(result.text).toContain("DTSTART:20990130T220000\r\n");
    expect(result.text).not.toContain("DTSTART:20990131");
    expect(result.text.match(/BEGIN:VALARM/g)).toHaveLength(60);
    expect(result.text).not.toContain("DTSTART:20990101T130000");
    expect(view.medicines?.[0]?.time_slots).toEqual(["morning", "bedtime"]);
  });
  it("requires medicine permission even if a stale medicine payload exists", () => {
    expect(() => createCaregiverCalendar({ ...view, sections: ["doses"] }, "share-a", DEFAULT_REMINDERS, now)).toThrow("access is required");
    expect(() => createCaregiverCalendar({ owner_email: view.owner_email, sections: ["medicines"] }, "share-a", DEFAULT_REMINDERS, now)).toThrow("access is required");
  });
  it("keeps patient and medicine names out of the file", () => {
    const result = createCaregiverCalendar(view, "share-a", DEFAULT_REMINDERS, now);
    expect(result.text).not.toContain("private@example.com");
    expect(result.text).not.toContain("Private medicine");
  });
  it("keeps separate patients and personal reminders from colliding on import", () => {
    const uid = (text: string) => text.split("\r\n").find((line) => line.startsWith("UID:"));
    const a = uid(createCaregiverCalendar(view, "share-a", DEFAULT_REMINDERS, now).text);
    expect(a).not.toEqual(uid(createCaregiverCalendar(view, "share-b", DEFAULT_REMINDERS, now).text));
    expect(a).not.toEqual(uid(createReminderCalendar([medicine], DEFAULT_REMINDERS, now).text));
  });
  it("omits disabled slots, unscheduled and expired medicines", () => {
    expect(createCaregiverCalendar(view, "share-a", { ...DEFAULT_REMINDERS, enabled_slots: ["morning"] }, now).count).toBe(30);
    expect(createCaregiverCalendar({ ...view, medicines: [{ ...medicine, time_slots: [] }] }, "share-a", DEFAULT_REMINDERS, now).count).toBe(0);
    expect(createCaregiverCalendar({ ...view, medicines: [{ ...medicine, expiry_date: "2098-12-31" }] }, "share-a", DEFAULT_REMINDERS, now).count).toBe(0);
  });
});