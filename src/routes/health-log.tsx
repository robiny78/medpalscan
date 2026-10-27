import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { BedDouble, Brain, NotebookPen, Scale, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { HealthTrend } from "@/components/health-trend";
import { AfterVisitChecklist } from "@/components/after-visit-checklist";
import { BmiCard } from "@/components/bmi-card";
import { useAuth } from "@/hooks/use-auth";
import { localDateKey } from "@/lib/dose-log";
import {
  dayLabel, HEADACHE_LEVELS, lastDays, listHealthLogs, NOTE_MAX, saveHealthLog, SLEEP_CHOICES, validateWeight,
  type HealthLog, type HealthLogPatch,
} from "@/lib/health-log";
import { cn } from "@/lib/utils";

type LogView = "visits";

export const Route = createFileRoute("/health-log")({
  validateSearch: (search: Record<string, unknown>): { view?: LogView } => (search["view"] === "visits" ? { view: "visits" } : {}),
  head: () => ({
    meta: [
      { title: "MedPalScan — Health Log & Doctor Visits" },
      { name: "description", content: "Log sleep, weight and headaches, save follow-up appointments, doctor's advice and questions for your next visit." },
      { property: "og:title", content: "MedPalScan — Health Log & Doctor Visits" },
      { property: "og:description", content: "Daily health log with a 7-day trend, plus an after-visit checklist with appointments and Doctor Mode." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HealthLogPage,
});

function ViewSwitch({ view }: { view?: LogView | undefined }) {
  const tab = (active: boolean) => cn("inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-lg border-2 border-foreground/80 px-3 text-lg font-bold", active ? "bg-primary text-primary-foreground" : "bg-background");
  return (
    <nav aria-label="Log sections" className="flex gap-2">
      <Link to="/health-log" search={{}} aria-current={!view ? "page" : undefined} className={tab(!view)}>
        <NotebookPen className="size-5 shrink-0" aria-hidden /> Daily log
      </Link>
      <Link to="/health-log" search={{ view: "visits" }} aria-current={view === "visits" ? "page" : undefined} className={tab(view === "visits")}>
        <Stethoscope className="size-5 shrink-0" aria-hidden /> Doctor visits
      </Link>
    </nav>
  );
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-3 text-2xl font-bold">{icon} {title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Choice({ pressed, onClick, disabled, children }: { pressed: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn("min-h-14 border-2 px-2 text-xl font-bold", pressed && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground")}
    >
      {children}
    </Button>
  );
}

function HealthLogPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const { view } = Route.useSearch();
  const today = localDateKey();
  const days = lastDays(7);
  const weekStart = days[0] ?? today;
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["health-logs", user?.id, weekStart, today],
    queryFn: () => listHealthLogs(weekStart, today),
    enabled: !!user,
  });
  const logs = q.data ?? [];
  const entry: HealthLog | undefined = logs.find((l) => l.log_date === date);
  const lastWeight = [...logs].reverse().find((l) => l.weight_kg != null)?.weight_kg ?? null;

  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    setWeight(entry?.weight_kg != null ? entry.weight_kg.toFixed(1) : "");
    setNote(entry?.note ?? "");
  }, [date, entry?.weight_kg, entry?.note]);

  if (loading) return <p className="text-xl">Loading…</p>;
  if (!user)
    return (
      <div className="space-y-4">
        <h1 className="font-display text-4xl font-bold">Health Log</h1>
        <p className="text-xl">Sign in to log your sleep, weight and headaches, see your weekly trend, and keep your doctor visit checklist.</p>
        <Button asChild size="lg" className="min-h-14 text-xl font-bold">
          <Link to="/account">Sign in</Link>
        </Button>
      </div>
    );

  const when = dayLabel(date, today);
  async function save(patch: HealthLogPatch, message: string) {
    setBusy(true);
    try {
      await saveHealthLog(date, patch);
      await q.refetch();
      if ("weight_kg" in patch) await queryClient.invalidateQueries({ queryKey: ["latest-weight", user!.id] });
      toast.success(message);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function saveWeight() {
    const { value, error } = validateWeight(weight);
    if (error) {
      toast.error(error);
      return;
    }
    void save({ weight_kg: value }, value == null ? "Weight cleared." : `Weight ${value.toFixed(1)} kg saved for ${when}.`);
  }

  if (view === "visits")
    return (
      <div className="space-y-6">
        <section>
          <h1 className="font-display text-4xl font-bold">Doctor visits</h1>
          <p className="mt-2 text-xl">Keep your follow-up appointments, your doctor's advice and questions for next time in one place.</p>
        </section>
        <ViewSwitch view={view} />
        <AfterVisitChecklist userId={user.id} />
      </div>
    );

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-4xl font-bold">Health Log</h1>
        <p className="mt-2 text-xl">Tap to log how you are doing. Each answer saves straight away.</p>
      </section>
      <ViewSwitch view={view} />


      <div role="group" aria-label="Choose the day to log" className="flex gap-2 overflow-x-auto pb-1">
        {[...days].reverse().map((d) => (
          <Button
            key={d}
            type="button"
            variant="outline"
            aria-pressed={d === date}
            onClick={() => setDate(d)}
            className={cn("min-h-12 shrink-0 border-2 text-lg font-bold", d === date && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground")}
          >
            {dayLabel(d, today)}
          </Button>
        ))}
      </div>

      {q.isError && (
        <div role="alert" className="rounded-xl border-2 border-destructive p-4 text-lg">
          Could not load your log.{" "}
          <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={() => q.refetch()}>Try again</Button>
        </div>
      )}

      <Card icon={<BedDouble className="size-7" aria-hidden />} title={`Sleep — ${when}`}>
        <p className="text-lg">How many hours did you sleep last night?</p>
        <div role="group" aria-label="Hours of sleep" className="mt-3 grid grid-cols-4 gap-2">
          {SLEEP_CHOICES.map((h) => (
            <Choice
              key={h}
              pressed={entry?.sleep_hours === h}
              disabled={busy || q.isLoading}
              onClick={() => save({ sleep_hours: entry?.sleep_hours === h ? null : h }, entry?.sleep_hours === h ? "Sleep cleared." : `${h} hours of sleep saved for ${when}.`)}
            >
              {h === 10 ? "10+" : h} h
            </Choice>
          ))}
        </div>
      </Card>

      <Card icon={<Brain className="size-7" aria-hidden />} title={`Headache — ${when}`}>
        <p className="text-lg">How bad was any headache?</p>
        <div role="group" aria-label="Headache" className="mt-3 grid grid-cols-2 gap-2">
          {HEADACHE_LEVELS.map((lvl) => (
            <Choice
              key={lvl.value}
              pressed={entry?.headache === lvl.value}
              disabled={busy || q.isLoading}
              onClick={() => save({ headache: entry?.headache === lvl.value ? null : lvl.value }, entry?.headache === lvl.value ? "Headache cleared." : `Headache: ${lvl.label} saved for ${when}.`)}
            >
              {lvl.label}
            </Choice>
          ))}
        </div>
      </Card>

      <Card icon={<Scale className="size-7" aria-hidden />} title={`Weight — ${when}`}>
        <label htmlFor="weight" className="text-lg">Your weight in kilograms (optional)</label>
        <div className="mt-3 flex flex-wrap gap-2">
          <Input
            id="weight"
            inputMode="decimal"
            placeholder={lastWeight != null ? `Last: ${lastWeight.toFixed(1)}` : "e.g. 62.5"}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="min-h-14 w-40 border-2 text-2xl font-bold"
          />
          <span className="self-center text-xl font-bold">kg</span>
          <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={busy || q.isLoading} onClick={saveWeight}>
            Save weight
          </Button>
        </div>
      </Card>

      <BmiCard userId={user.id} today={today} />

      <Card icon={<NotebookPen className="size-7" aria-hidden />} title={`Note — ${when}`}>
        <label htmlFor="note" className="text-lg">Anything else to remember for your doctor? (optional)</label>
        <Textarea
          id="note"
          value={note}
          maxLength={NOTE_MAX}
          onChange={(e) => setNote(e.target.value)}
          className="mt-3 min-h-28 border-2 text-lg"
          placeholder="e.g. Felt dizzy after lunch"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-base text-muted-foreground">{note.length}/{NOTE_MAX}</span>
          <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={busy || q.isLoading} onClick={() => save({ note: note.trim() || null }, note.trim() ? "Note saved." : "Note cleared.")}>
            Save note
          </Button>
        </div>
      </Card>

      {q.data && <HealthTrend logs={logs} days={days} today={today} />}
    </div>
  );
}
