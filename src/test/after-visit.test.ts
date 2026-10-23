import { describe, expect, it } from "vitest";
import { appointmentSchema, createAppointmentCalendar, foldIcsLine, sortAppointments, whenLabel, type Appointment } from "@/lib/after-visit";
import { appointmentDraft } from "@/lib/appointment-scan";

const appt: Appointment = { id: "a1", appointment_date: "2099-11-04", appointment_time: "14:30", institution: "Bedok Polyclinic, Level 2", doctor: "Dr Tan", purpose: "Blood test review" };

describe("after-visit checklist", () => {
  it("calendar file alerts the day before and 2 hours before, at local time, with a generic title", () => {
    const ics = createAppointmentCalendar(appt, new Date(2099, 0, 1));
    expect(ics).toContain("DTSTART:20991104T143000\r\n");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics).toContain("TRIGGER:-PT2H");
    expect(ics).toContain("SUMMARY:Doctor appointment\r\n");
    expect(ics).toContain("LOCATION:Bedok Polyclinic\\, Level 2");
  });

  it("an appointment without a time becomes an all-day calendar entry", () => {
    const ics = createAppointmentCalendar({ ...appt, appointment_time: null }, new Date(2099, 0, 1));
    expect(ics).toContain("DTSTART;VALUE=DATE:20991104");
    expect(ics).toContain("DTEND;VALUE=DATE:20991105");
  });

  it("keeps calendar lines within 75 bytes, including Chinese text", () => {
    const folded = foldIcsLine(`LOCATION:${"陈笃生医院".repeat(10)}`);
    for (const line of folded.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it("requires a real date and a clinic name; time, doctor and reason are optional", () => {
    expect(appointmentSchema.safeParse({ appointment_date: "2099-02-30", appointment_time: "", institution: "SGH", doctor: "", purpose: "" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ appointment_date: "2099-02-28", appointment_time: "", institution: " ", doctor: "", purpose: "" }).success).toBe(false);
    expect(appointmentSchema.parse({ appointment_date: "2099-02-28", appointment_time: "", institution: "SGH", doctor: "", purpose: "" }))
      .toEqual({ appointment_date: "2099-02-28", appointment_time: null, institution: "SGH", doctor: null, purpose: null });
  });

  it("lists upcoming visits soonest first, then past visits", () => {
    const list = [
      { ...appt, id: "past", appointment_date: "2099-10-01" },
      { ...appt, id: "later", appointment_date: "2099-12-01" },
      { ...appt, id: "soon", appointment_date: "2099-10-23" },
    ];
    expect(sortAppointments(list, "2099-10-23").map((a) => a.id)).toEqual(["soon", "later", "past"]);
    expect(whenLabel("2099-10-24", "2099-10-23")).toBe("Tomorrow");
  });

  it("scanned slips with unreadable dates or times leave those fields empty for the user", () => {
    const r = appointmentDraft({ found: true, appointment_date: "4 Nov", appointment_time: "9:05", institution: "TTSH Clinic 1B", doctor: null, purpose: null, note: null });
    expect(r.found).toBe(true);
    expect(r.form).toEqual({ appointment_date: "", appointment_time: "09:05", institution: "TTSH Clinic 1B", doctor: "", purpose: "" });
    expect(appointmentDraft({ found: true, appointment_date: null, appointment_time: null, institution: null, doctor: null, purpose: null, note: null }).found).toBe(false);
  });
});
