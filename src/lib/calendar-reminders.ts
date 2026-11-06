import { z } from "zod";
import { SLOTS, expiryStatus, type Medicine } from "./med-types";

export const reminderTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const reminderSchema = z.object({
  morning: reminderTimeSchema,
  afternoon: reminderTimeSchema,
  evening: reminderTimeSchema,
  bedtime: reminderTimeSchema,
  enabled_slots: z.array(z.enum(["morning", "afternoon", "evening", "bedtime"])),
});
export type ReminderSettings = z.infer<typeof reminderSchema>;
export const DEFAULT_REMINDERS: ReminderSettings = {
  morning: "08:00", afternoon: "13:00", evening: "19:00", bedtime: "22:00",
  enabled_slots: SLOTS.map((slot) => slot.id),
};
export const CALENDAR_DAYS = 30;
const pad = (n: number) => String(n).padStart(2, "0");
const dateStamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

// Floating local times intentionally follow the receiving phone's calendar time zone.
// Generic titles keep medicine names out of lock-screen notifications.
export type CalendarMedicine = Pick<Medicine, "time_slots" | "expiry_date" | "in_cabinet">;

export function createReminderCalendar(medicines: CalendarMedicine[], raw: ReminderSettings, now = new Date(), caregiverScheduleId?: string) {
  const settings = reminderSchema.parse(raw);
  const uidPrefix = caregiverScheduleId ? `medpalscan-caregiver-${encodeURIComponent(caregiverScheduleId)}` : "medpalscan";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MedPalScan//Medicine reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  let count = 0;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  for (let day = 0; day < CALENDAR_DAYS; day++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
    for (const slot of SLOTS) {
      if (!settings.enabled_slots.includes(slot.id)) continue;
      const hour = Number(settings[slot.id].slice(0, 2));
      const minute = Number(settings[slot.id].slice(3, 5));
      date.setHours(hour, minute, 0, 0);
      if (date <= now) continue;
      const eligible = medicines.some((m) => m.in_cabinet !== false && m.time_slots?.includes(slot.id) && expiryStatus(m.expiry_date) !== "expired" && validOnDate(m.expiry_date, date));
      if (!eligible) continue;
      const start = `${dateStamp(date)}T${pad(hour)}${pad(minute)}00`;
      const end = new Date(date.getTime() + 5 * 60000);
      lines.push("BEGIN:VEVENT", `UID:${uidPrefix}-${dateStamp(date)}-${slot.id}@calendar.medpalscan`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${dateStamp(end)}T${pad(end.getHours())}${pad(end.getMinutes())}00`, `SUMMARY:MedPalScan - ${caregiverScheduleId ? "Caregiving: " : ""}${slot.label} medicines`, ...(caregiverScheduleId ? ["DESCRIPTION:Review the shared medicine schedule in MedPalScan.", " Follow prescribed directions. Do not double-dose.", " This calendar copy does not sync or track missed doses."] : ["DESCRIPTION:Review your current Today schedule. Follow your prescriber's", " directions. Do not double-dose. This calendar copy does not sync."]), "TRANSP:TRANSPARENT", "BEGIN:VALARM", "TRIGGER:PT0S", "ACTION:DISPLAY", `DESCRIPTION:Review ${caregiverScheduleId ? "the shared" : "your"} ${slot.label.toLowerCase()} medicines`, "END:VALARM", "END:VEVENT");
      count++;
    }
  }
  lines.push("END:VCALENDAR");
  return { text: `${lines.join("\r\n")}\r\n`, count };
}

function validOnDate(expiry: string | null, date: Date) {
  if (!expiry) return true; // Matches Today; remind users to review, not a dosing instruction.
  const m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(expiry);
  if (!m) return true;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const end = m[3] ? new Date(year, month - 1, Number(m[3]), 23, 59, 59) : new Date(year, month, 0, 23, 59, 59);
  return end >= date;
}