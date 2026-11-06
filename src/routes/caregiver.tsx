import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ArrowLeft, CalendarCheck, HeartPulse, NotebookPen, Pill, ShieldAlert, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BmiResult } from "@/components/bmi-card";
import { CaregiverReminders } from "@/components/caregiver-reminders";
import { useAuth } from "@/hooks/use-auth";
import { calculateBmi } from "@/lib/bmi";
import { groupDosesByDate, loadCaregiverView, sectionLabel } from "@/lib/caregiver";
import { formatRecordedTime, localDateKey } from "@/lib/dose-log";
import { dayLabel, headacheLabel } from "@/lib/health-log";
import { conditionLabel } from "@/lib/pre-existing-conditions";
import { formatAppointmentDate, formatAppointmentTime } from "@/lib/after-visit";
import { describeLook, expiringSoon, expiryStatus, lowSupply, medName, SLOTS } from "@/lib/med-types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/caregiver")({
  validateSearch: (search: Record<string, unknown>): { share?: string } =>
    typeof search["share"] === "string" && UUID.test(search["share"]) ? { share: search["share"] } : {},
  head: () => ({
    meta: [
      { title: "MedPalScan — Caregiver view" },
      { name: "description", content: "View-only caregiver page for medicines, dose history and health information shared with you." },
      { property: "og:title", content: "MedPalScan — Caregiver view" },
      { property: "og:description", content: "See the medicines and health details a family member has chosen to share with you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CaregiverPage,
});

const slotLabel = (id: string) => SLOTS.find((s) => s.id === id)?.label ?? id;

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-3 text-2xl font-bold">{icon} {title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Back() {
  return (
    <Button asChild variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold">
      <Link to="/account"><ArrowLeft className="size-5" aria-hidden /> Back to Account</Link>
    </Button>
  );
}

function CaregiverPage() {
  const { user, loading } = useAuth();
  const { share } = Route.useSearch();
  const q = useQuery({ queryKey: ["caregiver-view", user?.id, share], queryFn: () => {
    if (!share) throw new Error("A shared account is required.");
    return loadCaregiverView(share);
  }, enabled: !!user && !!share, retry: false });
  const today = localDateKey();

  if (loading) return <p className="text-xl">Loading…</p>;
  if (!user)
    return (
      <div className="space-y-4">
        <h1 className="font-display text-4xl font-bold">Caregiver view</h1>
        <p className="text-xl">Sign in with the email address that was given caregiver access.</p>
        <Button asChild size="lg" className="min-h-14 text-xl font-bold"><Link to="/account">Sign in</Link></Button>
      </div>
    );
  if (!share || q.isError)
    return (
      <div className="space-y-4">
        <h1 className="font-display text-4xl font-bold">Caregiver view</h1>
        <p role="alert" className="text-xl">You no longer have access to this person's information, or the link is not right.</p>
        <Back />
      </div>
    );
  if (q.isLoading || !q.data) return <p className="text-xl">Loading…</p>;

  const v = q.data;
  const bmi = calculateBmi(v.latest_weight?.weight_kg ?? null, v.height_cm ?? null);

  return (
    <div className="space-y-6">
      <Back />
      <section>
        <h1 className="font-display text-4xl font-bold">Caregiver view</h1>
        <p className="mt-2 break-all text-xl">Shared by <strong>{v.owner_email}</strong></p>
        <p className="mt-1 text-lg">View only. You can see: {v.sections.map(sectionLabel).filter(Boolean).join(", ")}.</p>
      </section>

      {v.sections.includes("medicines") && v.medicines && (
        <Section icon={<Pill className="size-7" aria-hidden />} title="Medicines and schedule">
          {v.medicines.length === 0 && <p className="text-lg">No medicines saved.</p>}
          <ul className="space-y-3">
            {v.medicines.map((m) => {
              const st = expiryStatus(m.expiry_date);
              const look = describeLook(m);
              return (
                <li key={m.id} className="rounded-xl border-2 border-foreground/60 bg-background p-4 text-lg">
                  <p className="text-xl font-bold">{medName(m)}{m.strength ? ` ${m.strength}` : ""}</p>
                  {m.treats && <p>For: {m.treats}</p>}
                  <p>When: {m.time_slots.length ? m.time_slots.map(slotLabel).join(", ") : "Not scheduled"}</p>
                  {m.instructions && <p>Directions: {m.instructions}</p>}
                  {look && <p>Looks like: {look}</p>}
                  <div className="mt-2 flex flex-wrap gap-2 font-bold">
                    {st === "expired" && <span className="rounded-md bg-destructive px-2 py-1 text-destructive-foreground">Expired</span>}
                    {st === "valid" && expiringSoon(m.expiry_date) && <span className="rounded-md bg-warning px-2 py-1 text-warning-foreground">Expires soon</span>}
                    {lowSupply(m.pill_count) && <span className="rounded-md bg-warning px-2 py-1 text-warning-foreground">Low supply: {m.pill_count} left</span>}
                    {m.is_antibiotic && <span className="rounded-md border-2 border-foreground px-2 py-1">Antibiotic</span>}
                  </div>
                  <p className="mt-1">Expiry: {m.expiry_date ?? "Unknown"}{m.pill_count != null && !lowSupply(m.pill_count) ? ` · ${m.pill_count} pills left` : ""}</p>
                </li>
              );
            })}
          </ul>
          <CaregiverReminders key={share} view={v} shareId={share} />
        </Section>
      )}

      {v.doses && (
        <Section icon={<CalendarCheck className="size-7" aria-hidden />} title="Taken / Skip history (30 days)">
          {v.doses.length === 0 && <p className="text-lg">No doses marked yet.</p>}
          {groupDosesByDate(v.doses).map((g) => (
            <div key={g.date} className="rounded-xl border-2 border-foreground/60 bg-background p-4">
              <p className="text-xl font-bold">{dayLabel(g.date, today)} — {g.taken} taken, {g.skipped} skipped</p>
              <ul className="mt-2 space-y-1 text-lg">
                {g.items.map((d) => (
                  <li key={`${d.medicine_id}-${d.slot}`}>
                    <strong className={d.status === "skipped" ? "text-destructive" : "text-success"}>{d.status === "taken" ? "Taken" : "Skipped"}</strong>
                    {" "}{d.medicine_name} · {slotLabel(d.slot)} · recorded {formatRecordedTime(d.recorded_at)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {v.health_logs && (
        <Section icon={<NotebookPen className="size-7" aria-hidden />} title="Health log and BMI">
          {bmi != null ? <BmiResult bmi={bmi} /> : <p className="text-lg">BMI not available yet (height or weight not saved).</p>}
          {v.health_logs.length === 0 && <p className="text-lg">Nothing logged in the last 30 days.</p>}
          <ul className="space-y-2">
            {v.health_logs.map((h) => {
              const parts = [
                h.sleep_hours != null && `Sleep ${h.sleep_hours} h`,
                h.headache != null && `Headache: ${headacheLabel(h.headache)}`,
                h.weight_kg != null && `Weight ${Number(h.weight_kg).toFixed(1)} kg`,
              ].filter(Boolean);
              return (
                <li key={h.log_date} className="rounded-xl border-2 border-foreground/40 bg-background p-3 text-lg">
                  <p className="font-bold">{dayLabel(h.log_date, today)}</p>
                  {parts.length > 0 && <p>{parts.join(" · ")}</p>}
                  {h.note && <p>Note: {h.note}</p>}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {"illnesses" in v && (
        <Section icon={<HeartPulse className="size-7" aria-hidden />} title="Pre-existing illnesses">
          {v.illnesses?.conditions.length ? (
            <ul className="flex flex-wrap gap-2">
              {v.illnesses.conditions.map((c) => conditionLabel(c)).filter(Boolean).map((l) => (
                <li key={l} className="rounded-lg border-2 border-foreground/60 px-3 py-2 text-lg font-bold">{l}</li>
              ))}
            </ul>
          ) : <p className="text-lg">No illnesses saved.</p>}
          {v.illnesses?.other_notes && <p className="text-lg">Notes: {v.illnesses.other_notes}</p>}
        </Section>
      )}

      {v.appointments && (
        <Section icon={<Stethoscope className="size-7" aria-hidden />} title="Doctor visits">
          <h3 className="text-xl font-bold">Upcoming appointments</h3>
          {v.appointments.length === 0 && <p className="text-lg">None saved.</p>}
          <ul className="space-y-2">
            {v.appointments.map((a, i) => (
              <li key={i} className="rounded-xl border-2 border-foreground/60 bg-background p-3 text-lg">
                <p className="font-bold">{formatAppointmentDate(a.appointment_date)}{a.appointment_time ? `, ${formatAppointmentTime(a.appointment_time)}` : ""}</p>
                <p>{a.institution}{a.doctor ? ` · ${a.doctor}` : ""}</p>
                {a.purpose && <p>{a.purpose}</p>}
              </li>
            ))}
          </ul>
          <h3 className="text-xl font-bold">Doctor's advice</h3>
          {!v.advice?.length ? <p className="text-lg">None saved.</p> : (
            <ul className="list-disc space-y-1 pl-6 text-lg">{v.advice.map((a, i) => <li key={i}>{a.advice}</li>)}</ul>
          )}
          <h3 className="text-xl font-bold">Questions for next visit</h3>
          {!v.questions?.length ? <p className="text-lg">No open questions.</p> : (
            <ul className="list-disc space-y-1 pl-6 text-lg">{v.questions.map((x, i) => <li key={i}>{x.question}</li>)}</ul>
          )}
        </Section>
      )}

      <p className="flex gap-2 text-base text-muted-foreground">
        <ShieldAlert className="size-5 shrink-0" aria-hidden />
        This is a copy of what they saved in MedPalScan. Do not change their medicines based on this page — check with their doctor or pharmacist.
      </p>
    </div>
  );
}
