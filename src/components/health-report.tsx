import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ClipboardList, FileHeart, HeartHandshake, Loader2, MapPin, MessageCircleQuestion, Phone, Send, Siren, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak-button";
import { listMedicines } from "@/lib/cabinet";
import { getHeight, getLatestWeight } from "@/lib/bmi";
import { lastDays, listHealthLogs } from "@/lib/health-log";
import { listDoseLogsBetween, localDateKey } from "@/lib/dose-log";
import { addQuestion, listAdvice, listAppointments, listQuestions } from "@/lib/after-visit-store";
import { QUESTION_MAX } from "@/lib/after-visit";
import { buildHealthReport, LEVEL_TEXT, reportText, type ReportLevel } from "@/lib/health-report";
import { openEmergencyDialler, savedEmergencyNumber } from "@/lib/emergency-call";
import { shareOrDownload } from "@/lib/share-file";
import { useConditionProfile } from "@/hooks/use-condition-profile";
import type { SymptomAnalysis } from "@/lib/med-types";
import { cn } from "@/lib/utils";

/** Dials the number chosen in the red emergency bar (Singapore 995 if none). */
export function EmergencyCallButton({ className }: { className?: string }) {
  const [number, setNumber] = useState("995");
  useEffect(() => setNumber(savedEmergencyNumber()), []);
  return (
    <a
      href={`tel:${number}`}
      onClick={(e) => {
        e.preventDefault();
        openEmergencyDialler(savedEmergencyNumber());
      }}
      className={cn("inline-flex min-h-14 items-center gap-2 rounded-xl bg-emergency-foreground px-5 text-xl font-bold text-emergency", className)}
    >
      <Phone className="size-6" aria-hidden /> Call Emergency · {number}
    </a>
  );
}

const LEVEL_STYLE: Record<ReportLevel, string> = {
  urgent: "bg-emergency text-emergency-foreground",
  see_doctor: "border-2 border-warning-foreground bg-warning/50",
  mention: "border-2 border-primary bg-primary/10",
  monitor: "border-2 border-success bg-success/10",
};
const LEVEL_BADGE: Record<ReportLevel, string> = { urgent: "Urgent", see_doctor: "See a doctor", mention: "Mention", monitor: "Note" };
const LEVEL_ICON = { urgent: Siren, see_doctor: Stethoscope, mention: ClipboardList, monitor: HeartHandshake } as const;

type Props = { userId: string; symptoms: string[]; details: string; lastCheck: SymptomAnalysis | null; open?: boolean; onOpenChange?: (open: boolean) => void };

export function HealthReport(props: Props) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = props.open ?? localOpen;
  const setOpen = props.onOpenChange ?? setLocalOpen;
  return (
    <section aria-labelledby="report-title" className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 id="report-title" className="flex items-center gap-3 text-3xl font-bold">
        <FileHeart className="size-8 shrink-0" aria-hidden /> My health report
      </h2>
      <p className="mt-2 text-lg">
        Brings together the symptoms above, your illnesses, your daily log, BMI, medicines and doctor visits — and tells you whether anything should be checked by a doctor.
      </p>
      {open ? (
        <ReportBody {...props} />
      ) : (
        <Button size="lg" className="mt-4 min-h-16 w-full text-xl font-bold" onClick={() => setOpen(true)}>
          Create my health report
        </Button>
      )}
    </section>
  );
}

function ReportBody({ userId, symptoms, details, lastCheck }: Props) {
  const qc = useQueryClient();
  const today = localDateKey();
  const week = lastDays(7);
  const from = week[0] ?? today;
  const profile = useConditionProfile(userId);
  const meds = useQuery({ queryKey: ["medicines", userId], queryFn: listMedicines });
  const logs = useQuery({ queryKey: ["health-logs", userId, from, today], queryFn: () => listHealthLogs(from, today) });
  const height = useQuery({ queryKey: ["height", userId], queryFn: () => getHeight(userId) });
  const weight = useQuery({ queryKey: ["latest-weight", userId], queryFn: () => getLatestWeight(userId) });
  const doses = useQuery({ queryKey: ["dose-logs-range", userId, from, today], queryFn: () => listDoseLogsBetween(from, today) });
  const appts = useQuery({ queryKey: ["care-appointments", userId], queryFn: listAppointments });
  const questions = useQuery({ queryKey: ["visit-questions", userId], queryFn: listQuestions });
  const advice = useQuery({ queryKey: ["doctor-advice", userId], queryFn: listAdvice });
  const [adding, setAdding] = useState(false);

  const all = [profile, meds, logs, height, weight, doses, appts, questions, advice];
  if (all.some((q) => q.isPending)) {
    return <p className="mt-4 flex items-center gap-2 text-xl"><Loader2 className="size-6 animate-spin" aria-hidden /> Putting your report together…</p>;
  }
  if (all.some((q) => q.isError)) {
    return (
      <div role="alert" className="mt-4 rounded-xl border-2 border-destructive p-4 text-lg">
        Some of your records could not be loaded, so the report would be incomplete.{" "}
        <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={() => all.forEach((q) => q.isError && void q.refetch())}>Try again</Button>
      </div>
    );
  }

  const report = buildHealthReport({
    today, week, symptoms, details, lastCheck,
    conditions: profile.data?.conditions ?? [],
    conditionNotes: profile.data?.other_notes ?? null,
    logs: logs.data ?? [],
    heightCm: height.data ?? null,
    latestWeight: weight.data ?? null,
    medicines: meds.data ?? [],
    doses: doses.data ?? [],
    appointments: appts.data ?? [],
    questions: questions.data ?? [],
    advice: advice.data ?? [],
  });
  const head = LEVEL_TEXT[report.level];
  const Icon = LEVEL_ICON[report.level];
  const text = reportText(report, today);
  const saved = new Set((questions.data ?? []).map((q) => q.question.toLowerCase()));
  const newQuestions = report.reasons.map((r) => r.question.slice(0, QUESTION_MAX)).filter((q, i, a) => !saved.has(q.toLowerCase()) && a.indexOf(q) === i);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "My MedPalScan health report", text });
        return;
      }
      await shareOrDownload(new File([text], `health-report-${today}.txt`, { type: "text/plain" }), "My MedPalScan health report");
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("The report could not be shared. Please try again.");
    }
  }

  async function addToQuestions() {
    setAdding(true);
    try {
      for (const q of newQuestions) await addQuestion(q);
      await qc.invalidateQueries({ queryKey: ["visit-questions", userId] });
      toast.success(`${newQuestions.length} ${newQuestions.length === 1 ? "question" : "questions"} added to Log → Doctor visits.`);
    } catch {
      toast.error("Your questions could not be saved. Please try again.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="mt-4 space-y-4" aria-live="polite">
      <div className={cn("rounded-2xl p-5", LEVEL_STYLE[report.level])}>
        <p className="flex items-center gap-2 text-2xl font-bold"><Icon className="size-8 shrink-0" aria-hidden /> {head.title}</p>
        <p className="mt-2 text-lg font-semibold">{head.action}</p>
        {report.level === "urgent" && <EmergencyCallButton className="mt-3" />}
        {report.level === "see_doctor" && (
          <Button asChild size="lg" className="mt-3 min-h-14 gap-2 text-xl font-bold">
            <Link to="/nearby"><MapPin className="size-6" aria-hidden /> Find a clinic nearby</Link>
          </Button>
        )}
      </div>

      {report.reasons.length > 0 && (
        <div>
          <h3 className="text-2xl font-bold">Why</h3>
          <ul className="mt-2 space-y-2">
            {report.reasons.map((r) => (
              <li key={r.text} className={cn("flex gap-3 rounded-xl border-2 bg-background p-4 text-lg font-semibold", r.level === "urgent" || r.level === "see_doctor" ? "border-destructive" : "border-foreground/40")}>
                <AlertTriangle className={cn("size-6 shrink-0", r.level === "urgent" || r.level === "see_doctor" ? "text-destructive" : "text-foreground")} aria-hidden />
                <span>
                  <span className="mr-2 inline-block rounded-md bg-muted px-2 text-base font-bold">{LEVEL_BADGE[r.level]}</span>
                  {r.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.facts.map((f) => (
        <div key={f.title} className="rounded-xl bg-muted p-4">
          <h3 className="text-xl font-bold">{f.title}</h3>
          <ul className="mt-1 list-disc space-y-1 pl-6 text-lg">{f.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      ))}

      <div className="grid gap-2 sm:flex sm:flex-wrap">
        <SpeakButton text={text} label="Read report aloud" />
        <Button type="button" variant="outline" size="lg" className="min-h-12 gap-2 border-2 text-base font-bold" onClick={share}>
          <Send className="size-5" aria-hidden /> Send to doctor or caregiver
        </Button>
        {newQuestions.length > 0 && (
          <Button type="button" variant="outline" size="lg" className="min-h-12 gap-2 border-2 text-base font-bold" disabled={adding} onClick={addToQuestions}>
            <MessageCircleQuestion className="size-5" aria-hidden /> {adding ? "Adding…" : `Add ${newQuestions.length} to my doctor questions`}
          </Button>
        )}
      </div>
      <p className="text-base text-muted-foreground">
        Built only from what you have entered in MedPalScan. It is not a diagnosis — your doctor decides what needs investigating. Change your symptoms above and the report updates.
      </p>
    </div>
  );
}
