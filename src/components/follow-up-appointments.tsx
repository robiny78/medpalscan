import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CalendarPlus, Camera, ExternalLink, ImageUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localDateKey } from "@/lib/dose-log";
import { resizeImage } from "@/lib/scan-image";
import { scanAppointment } from "@/lib/med.functions";
import {
  appointmentSchema, createAppointmentCalendar, DOCTOR_MAX, EMPTY_APPOINTMENT, formatAppointmentDate, formatAppointmentTime,
  HEALTHHUB_APPOINTMENTS_URL, INSTITUTION_MAX, isPastAppointment, PURPOSE_MAX, sortAppointments, whenLabel,
  type Appointment, type AppointmentForm,
} from "@/lib/after-visit";
import { addAppointment, listAppointments, removeAppointment } from "@/lib/after-visit-store";
import { shareOrDownload } from "@/lib/share-file";
import { cn } from "@/lib/utils";

const fileLabel = "relative inline-flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-md px-4 text-lg font-bold focus-within:ring-4 focus-within:ring-ring";

export function FollowUpAppointments({ userId }: { userId: string }) {
  const today = localDateKey();
  const q = useQuery({ queryKey: ["care-appointments", userId], queryFn: listAppointments });
  const [form, setForm] = useState<AppointmentForm | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = sortAppointments(q.data ?? [], today);

  async function onFile(file: File | undefined) {
    if (!file || scanning) return;
    setScanning(true);
    setError(null);
    setScanNote(null);
    try {
      const { base64, mediaType } = await resizeImage(file);
      const r = await scanAppointment({ data: { imageBase64: base64, mediaType, today } });
      if (r.found) {
        setForm(r.form);
        setScanNote(`Please check every detail against your slip before saving.${r.note ? ` ${r.note}` : ""}`);
      } else {
        setForm({ ...EMPTY_APPOINTMENT });
        setScanNote(`No appointment could be read from that picture. ${r.note ?? ""} You can type the details below.`.trim());
      }
    } catch (e) {
      setScanNote((e as Error).message || "That picture could not be read. You can type the details below.");
      setForm((f) => f ?? { ...EMPTY_APPOINTMENT });
    } finally {
      setScanning(false);
    }
  }

  async function save() {
    if (!form) return;
    const parsed = appointmentSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the details.");
      return;
    }
    setSaving(true);
    try {
      await addAppointment(form);
      await q.refetch();
      setForm(null);
      setScanNote(null);
      setError(null);
      toast.success("Appointment saved. Tap Add to phone calendar for reminders.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function addToCalendar(a: Appointment) {
    try {
      const file = new File([createAppointmentCalendar(a)], "MedPalScan-appointment.ics", { type: "text/calendar;charset=utf-8" });
      await shareOrDownload(file, "Doctor appointment");
      toast.success("Calendar file ready. Open it to add the appointment with reminders.");
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) toast.error("Could not share the calendar file. Please try again.");
    }
  }

  async function remove(a: Appointment) {
    try {
      await removeAppointment(a.id);
      await q.refetch();
      toast.success("Appointment removed. Remove any calendar copy on your phone too.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const field = (key: keyof AppointmentForm, label: string, props: React.ComponentProps<typeof Input> = {}) =>
    form && (
      <div>
        <label htmlFor={`appt-${key}`} className="text-lg font-bold">{label}</label>
        <Input
          id={`appt-${key}`}
          value={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          className="mt-1 min-h-14 border-2 text-xl md:text-xl"
          {...props}
        />
      </div>
    );

  return (
    <section aria-labelledby="appts-title" className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 id="appts-title" className="flex items-center gap-3 text-2xl font-bold"><CalendarCheck className="size-7 shrink-0" aria-hidden /> Follow-up appointments</h2>
      <p className="mt-2 text-lg">Snap your appointment slip, or a screenshot from the HealthHub app, and the details fill in for you.</p>

      <Button asChild variant="outline" className="mt-4 min-h-14 w-full gap-2 whitespace-normal border-2 text-lg font-bold">
        <a href={HEALTHHUB_APPOINTMENTS_URL} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="size-5 shrink-0" /> View or reschedule on HealthHub
        </a>
      </Button>
      <p className="mt-1 text-base text-muted-foreground">Opens the official HealthHub site. Sign in there with Singpass — MedPalScan never asks for it.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className={cn(fileLabel, "bg-primary text-primary-foreground", scanning && "pointer-events-none opacity-50")}>
          <Camera className="size-6" /> {scanning ? "Reading…" : "Photo of slip"}
          <input type="file" accept="image/*" capture="environment" aria-label="Take a photo of the appointment slip" disabled={scanning}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void onFile(f); }} />
        </label>
        <label className={cn(fileLabel, "border-2 border-foreground/80 bg-background", scanning && "pointer-events-none opacity-50")}>
          <ImageUp className="size-6" /> {scanning ? "Reading…" : "Upload screenshot"}
          <input type="file" accept="image/*" aria-label="Upload an appointment screenshot" disabled={scanning}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void onFile(f); }} />
        </label>
      </div>
      {!form && (
        <Button type="button" variant="outline" className="mt-3 min-h-14 w-full gap-2 border-2 text-lg font-bold" disabled={scanning} onClick={() => { setForm({ ...EMPTY_APPOINTMENT }); setScanNote(null); }}>
          <Plus className="size-5" /> Type it in instead
        </Button>
      )}
      {scanning && <p role="status" className="mt-3 text-lg font-semibold">Reading your appointment… this takes a few seconds.</p>}

      {form && (
        <div className="mt-4 space-y-3 rounded-xl border-2 border-primary p-4">
          {scanNote && <p role="status" className="rounded-lg bg-warning/40 p-3 text-lg font-semibold">{scanNote}</p>}
          {field("appointment_date", "Date", { type: "date" })}
          {field("appointment_time", "Time (optional)", { type: "time" })}
          {field("institution", "Hospital, polyclinic or clinic", { maxLength: INSTITUTION_MAX, placeholder: "e.g. Bedok Polyclinic" })}
          {field("doctor", "Doctor (optional)", { maxLength: DOCTOR_MAX, placeholder: "e.g. Dr Tan" })}
          {field("purpose", "Reason (optional)", { maxLength: PURPOSE_MAX, placeholder: "e.g. Blood test review" })}
          {error && <p role="alert" className="text-lg font-semibold text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save appointment"}</Button>
            <Button type="button" variant="outline" size="lg" className="min-h-14 border-2 text-xl font-bold" disabled={saving} onClick={() => { setForm(null); setScanNote(null); setError(null); }}>Cancel</Button>
          </div>
        </div>
      )}

      {q.isError && (
        <div role="alert" className="mt-4 text-lg">Could not load your appointments. <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={() => q.refetch()}>Try again</Button></div>
      )}
      {q.data && list.length === 0 && !form && <p className="mt-4 text-lg text-muted-foreground">No appointments saved yet.</p>}
      {list.length > 0 && (
        <ul className="mt-4 space-y-3">
          {list.map((a) => {
            const past = isPastAppointment(a, today);
            const time = formatAppointmentTime(a.appointment_time);
            return (
              <li key={a.id} className={cn("rounded-xl border-2 border-foreground/70 bg-background p-4", past && "opacity-70")}>
                <span className={cn("inline-block rounded-md px-2 py-0.5 text-base font-bold", past ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground")}>{whenLabel(a.appointment_date, today)}</span>
                <p className="mt-2 text-2xl font-bold">{formatAppointmentDate(a.appointment_date)}{time ? `, ${time}` : ""}</p>
                <p className="mt-1 text-xl font-semibold">{a.institution}</p>
                {a.doctor && <p className="text-lg">Doctor: {a.doctor}</p>}
                {a.purpose && <p className="text-lg">Reason: {a.purpose}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {!past && (
                    <Button type="button" className="min-h-14 gap-2 text-lg font-bold" onClick={() => addToCalendar(a)}>
                      <CalendarPlus className="size-5" /> Add to phone calendar
                    </Button>
                  )}
                  <Button type="button" variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => remove(a)} aria-label={`Remove appointment at ${a.institution}`}>
                    <Trash2 className="size-5" /> Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-base text-muted-foreground">Calendar reminders ring the day before and 2 hours before. If the visit changes, remove the old calendar entry and add it again.</p>
    </section>
  );
}
