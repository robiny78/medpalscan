import { AlertTriangle } from "lucide-react";
import { SpeakButton } from "@/components/speak-button";
import { cn } from "@/lib/utils";
import { dayLabel, headacheLabel, summarizeWeek, type HealthLog } from "@/lib/health-log";

const HEADACHE_STYLE = ["bg-success text-success-foreground", "bg-warning text-warning-foreground", "bg-destructive/80 text-destructive-foreground", "bg-destructive text-destructive-foreground"];

export function HealthTrend({ logs, days, today }: { logs: HealthLog[]; days: string[]; today: string }) {
  const byDay = new Map(logs.map((l) => [l.log_date, l]));
  const s = summarizeWeek(logs, days);
  const sleepText = s.sleepAverage == null ? "No sleep logged this week." : `Average sleep ${s.sleepAverage} hours over ${s.sleepDays} ${s.sleepDays === 1 ? "night" : "nights"}.`;
  const headacheText = `Headache on ${s.headacheDays} of the last 7 days.`;
  const weightText = s.weightLast == null
    ? "No weight logged this week."
    : s.weightChange == null
      ? `Weight ${s.weightLast.toFixed(1)} kg.`
      : `Weight ${s.weightFirst!.toFixed(1)} to ${s.weightLast.toFixed(1)} kg (${s.weightChange > 0 ? "+" : ""}${s.weightChange.toFixed(1)} kg).`;
  const spoken = [sleepText, headacheText, weightText, ...s.prompts].join(" ");

  return (
    <section aria-labelledby="trend-title" className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trend-title" className="text-3xl font-bold">Last 7 days</h2>
        <SpeakButton text={spoken} />
      </div>

      {s.prompts.length > 0 && (
        <ul className="mt-4 space-y-3">
          {s.prompts.map((p) => (
            <li key={p} role="alert" className="flex gap-3 rounded-xl border-2 border-destructive bg-background p-4 text-lg font-semibold">
              <AlertTriangle className="size-6 shrink-0 text-destructive" aria-hidden /> {p}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mt-6 text-2xl font-bold">Sleep</h3>
      <p className="text-lg">{sleepText}</p>
      <div className="mt-3 grid grid-cols-7 items-end gap-1" aria-hidden>
        {days.map((d) => {
          const h = byDay.get(d)?.sleep_hours ?? null;
          return (
            <div key={d} className="flex flex-col items-center gap-1">
              <span className="text-base font-bold">{h == null ? "–" : h}</span>
              <div className="flex h-28 w-full items-end rounded-md bg-muted">
                {h != null && <div className="w-full rounded-md bg-primary" style={{ height: `${Math.max(6, Math.min(100, (h / 12) * 100))}%` }} />}
              </div>
            </div>
          );
        })}
      </div>
      <DayLabels days={days} today={today} />

      <h3 className="mt-6 text-2xl font-bold">Headache</h3>
      <p className="text-lg">{headacheText}</p>
      <div className="mt-3 grid grid-cols-7 gap-1" aria-hidden>
        {days.map((d) => {
          const v = byDay.get(d)?.headache ?? null;
          return (
            <div key={d} className={cn("grid min-h-14 place-items-center rounded-md px-0.5 text-center text-xs font-bold leading-tight sm:text-sm", v == null ? "border-2 border-dashed border-foreground/40" : HEADACHE_STYLE[v])}>
              {v == null ? "–" : headacheLabel(v) === "Moderate" ? "Mod." : headacheLabel(v)}
            </div>
          );
        })}
      </div>
      <DayLabels days={days} today={today} />

      <h3 className="mt-6 text-2xl font-bold">Weight</h3>
      <p className="text-lg">{weightText}</p>
      <div className="mt-3 grid grid-cols-7 gap-1" aria-hidden>
        {days.map((d) => {
          const w = byDay.get(d)?.weight_kg ?? null;
          return (
            <div key={d} className="grid min-h-12 place-items-center rounded-md bg-muted px-0.5 text-center text-xs font-bold sm:text-sm">
              {w == null ? "–" : w.toFixed(1)}
            </div>
          );
        })}
      </div>
      <DayLabels days={days} today={today} />

      <p className="mt-6 text-base text-muted-foreground">
        This log is for your own records and to share with your doctor. It does not diagnose any condition.
      </p>
    </section>
  );
}

function DayLabels({ days, today }: { days: string[]; today: string }) {
  return (
    <div className="mt-1 grid grid-cols-7 gap-1" aria-hidden>
      {days.map((d) => (
        <span key={d} className="text-center text-xs font-semibold leading-tight sm:text-sm">
          {d === today ? "Today" : (dayLabel(d, today).split(" ")[0] ?? "").replace(",", "")}
        </span>
      ))}
    </div>
  );
}
