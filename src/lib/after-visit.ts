import { z } from "zod";

export const INSTITUTION_MAX = 120;
export const DOCTOR_MAX = 80;
export const PURPOSE_MAX = 200;
export const ADVICE_MAX = 300;
export const QUESTION_MAX = 200;

/** Official HealthHub e-services, where appointments are viewed and rescheduled after Singpass sign-in. */
export const HEALTHHUB_APPOINTMENTS_URL = "https://eservices.healthhub.sg";

/** One-tap shortcuts for common doctor's advice. They only record what the doctor said. */
export const ADVICE_TAGS = [
  "Take antibiotic until finished",
  "Take medicine after food",
  "Cut back on salty soups",
  "Drink more water",
  "Walk 15 mins daily",
  "Rest well",
  "Check blood pressure daily",
  "Avoid alcohol",
] as const;

export const QUESTION_TAGS = [
  "What side effects should I watch for?",
  "When should I come back?",
  "Can any of my medicines be reduced?",
  "What should I do if I feel worse?",
] as const;

export type Appointment = {
  id: string;
  appointment_date: string;
  appointment_time: string | null;
  institution: string;
  doctor: string | null;
  purpose: string | null;
};
export type AppointmentForm = { appointment_date: string; appointment_time: string; institution: string; doctor: string; purpose: string };
export const EMPTY_APPOINTMENT: AppointmentForm = { appointment_date: "", appointment_time: "", institution: "", doctor: "", purpose: "" };

export type Advice = { id: string; advice: string; created_at: string };
export type VisitQuestion = { id: string; question: string; answered: boolean; answered_at: string | null; created_at: string };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isRealDate(value: string) {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d;
}

const optionalText = (max: number, what: string) =>
  z.string().trim().max(max, `Keep the ${what} under ${max} characters.`).transform((v) => v || null);

export const appointmentSchema = z.object({
  appointment_date: z.string().trim().refine(isRealDate, "Choose the appointment date."),
  appointment_time: z.string().trim().refine((v) => !v || TIME_RE.test(v), "Enter a valid time, or leave it empty.").transform((v) => v || null),
  institution: z.string().trim().min(1, "Enter the hospital, polyclinic or clinic.").max(INSTITUTION_MAX, `Keep the name under ${INSTITUTION_MAX} characters.`),
  doctor: optionalText(DOCTOR_MAX, "doctor's name"),
  purpose: optionalText(PURPOSE_MAX, "reason"),
});

export const adviceSchema = z.string().trim().min(1, "Write or say the advice first.").max(ADVICE_MAX, `Keep each note under ${ADVICE_MAX} characters.`);
export const questionSchema = z.string().trim().min(1, "Write or say your question first.").max(QUESTION_MAX, `Keep each question under ${QUESTION_MAX} characters.`);

export function isPastAppointment(a: Pick<Appointment, "appointment_date">, today: string) {
  return a.appointment_date < today;
}

/** Upcoming visits first (soonest first), then past visits (most recent first). */
export function sortAppointments<T extends Pick<Appointment, "appointment_date" | "appointment_time">>(list: T[], today: string): T[] {
  const key = (a: T) => `${a.appointment_date}T${a.appointment_time ?? "00:00"}`;
  const upcoming = list.filter((a) => a.appointment_date >= today).sort((a, b) => key(a).localeCompare(key(b)));
  const past = list.filter((a) => a.appointment_date < today).sort((a, b) => key(b).localeCompare(key(a)));
  return [...upcoming, ...past];
}

function toDate(key: string) {
  const [y = 1970, m = 1, d = 1] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function daysUntil(date: string, today: string) {
  return Math.round((toDate(date).getTime() - toDate(today).getTime()) / 86_400_000);
}

export function whenLabel(date: string, today: string) {
  const n = daysUntil(date, today);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n > 1) return `In ${n} days`;
  return "Past visit";
}

export function formatAppointmentDate(date: string) {
  return toDate(date).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatAppointmentTime(time: string | null) {
  if (!time) return null;
  const [h = 0, m = 0] = time.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// ---------- Phone calendar (.ics) ----------

const pad = (n: number) => String(n).padStart(2, "0");
const stampOf = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

export function icsEscape(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds lines longer than 75 octets (RFC 5545) without splitting multi-byte characters. */
export function foldIcsLine(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

/**
 * One appointment as a standard calendar file with two alerts.
 * Floating local time follows the phone's time zone. The title stays generic for lock-screen privacy;
 * the clinic goes in the location. Calendar copies do not sync with later edits.
 */
export function createAppointmentCalendar(a: Appointment, now = new Date()) {
  const date = toDate(a.appointment_date);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MedPalScan//Follow-up appointments//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:medpalscan-appt-${a.id}@calendar.medpalscan`, `DTSTAMP:${stamp}`];
  const alarms: Array<[string, string]> = [];
  if (a.appointment_time) {
    const [h = 0, m = 0] = a.appointment_time.split(":").map(Number);
    date.setHours(h, m, 0, 0);
    const end = new Date(date.getTime() + 30 * 60_000);
    lines.push(`DTSTART:${stampOf(date)}T${pad(h)}${pad(m)}00`, `DTEND:${stampOf(end)}T${pad(end.getHours())}${pad(end.getMinutes())}00`);
    alarms.push(["-P1D", "Doctor appointment tomorrow"], ["-PT2H", "Doctor appointment in 2 hours"]);
  } else {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${stampOf(date)}`, `DTEND;VALUE=DATE:${stampOf(next)}`);
    alarms.push(["-PT15H", "Doctor appointment tomorrow"], ["PT8H", "Doctor appointment today"]);
  }
  const details = [
    a.doctor ? `Doctor: ${a.doctor}` : null,
    a.purpose ? `Reason: ${a.purpose}` : null,
    "Check HealthHub or your clinic for any changes. This calendar copy does not sync.",
  ].filter(Boolean).join("\n");
  lines.push("SUMMARY:Doctor appointment", `LOCATION:${icsEscape(a.institution)}`, `DESCRIPTION:${icsEscape(details)}`);
  for (const [trigger, text] of alarms) lines.push("BEGIN:VALARM", `TRIGGER:${trigger}`, "ACTION:DISPLAY", `DESCRIPTION:${text}`, "END:VALARM");
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}
