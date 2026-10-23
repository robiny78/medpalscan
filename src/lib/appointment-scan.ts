import { z } from "zod";
import { DOCTOR_MAX, INSTITUTION_MAX, PURPOSE_MAX, isRealDate, type AppointmentForm } from "./after-visit";

/** What the photo reader must return for an appointment slip or screenshot. */
export const appointmentScanSchema = z
  .object({
    found: z.boolean(),
    appointment_date: z.string().nullable(),
    appointment_time: z.string().nullable(),
    institution: z.string().nullable(),
    doctor: z.string().nullable(),
    purpose: z.string().nullable(),
    note: z.string().nullable(),
  })
  .strict();
export type AppointmentScan = z.infer<typeof appointmentScanSchema>;

const clip = (v: string | null, max: number) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function cleanTime(v: string | null) {
  const m = /^(\d{1,2}):(\d{2})$/.exec((v ?? "").trim());
  if (!m) return "";
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? `${String(h).padStart(2, "0")}:${m[2]}` : "";
}

/** Turns a scan into an editable form. Unreadable or malformed values become empty for the user to fill in. */
export function appointmentDraft(r: AppointmentScan): { found: boolean; form: AppointmentForm; note: string | null } {
  const date = (r.appointment_date ?? "").trim();
  const form: AppointmentForm = {
    appointment_date: isRealDate(date) ? date : "",
    appointment_time: cleanTime(r.appointment_time),
    institution: clip(r.institution, INSTITUTION_MAX),
    doctor: clip(r.doctor, DOCTOR_MAX),
    purpose: clip(r.purpose, PURPOSE_MAX),
  };
  const found = r.found && !!(form.appointment_date || form.institution);
  return { found, form, note: r.note?.trim() || null };
}
