import type { CaregiverView } from "./caregiver";
import { createReminderCalendar, type ReminderSettings } from "./calendar-reminders";

/** Only the already-permitted shared schedule is exported; never read owner tables. */
export function createCaregiverCalendar(view: CaregiverView, shareId: string, settings: ReminderSettings, now = new Date()) {
  if (!view.sections.includes("medicines") || !view.medicines) {
    throw new Error("Medicine and schedule access is required for calendar reminders.");
  }
  return createReminderCalendar(view.medicines, settings, now, shareId);
}