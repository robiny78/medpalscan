import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SlotPicker } from "@/components/slot-picker";
import { DuplicateAlerts } from "@/components/duplicate-alerts";
import { SpeakButton } from "@/components/speak-button";
import { TodayReminders } from "@/components/today-reminders";
import { DoseCheckOff } from "@/components/dose-check-off";
import { useAuth } from "@/hooks/use-auth";
import { clearTodaySchedule, listMedicines, updateSlots } from "@/lib/cabinet";
import { doseKey, indexDoses, listDoseLogs, localDateKey, type DoseLog } from "@/lib/dose-log";
import { expiryStatus, medName, SLOTS, type Medicine } from "@/lib/med-types";

export const Route = createFileRoute("/today")({
  head: () => ({
    meta: [
      { title: "MedPalScan — Today's Meds" },
      { name: "description", content: "See which medicines to take in the morning, afternoon, evening and at bedtime." },
      { property: "og:title", content: "MedPalScan — Today's Meds" },
      { property: "og:description", content: "A clear, time-of-day medicine schedule for older adults." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TodayPage,
});

function MedRow({ m, slot, date, log, onChange, onDoseChanged }: {
  m: Medicine;
  slot: (typeof SLOTS)[number];
  date: string;
  log: DoseLog | undefined;
  onChange: (slots: string[]) => void;
  onDoseChanged: () => Promise<unknown>;
}) {
  const [edit, setEdit] = useState(false);
  return (
    <li className="rounded-xl border-2 border-foreground/60 bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-2xl font-bold">{medName(m)}</p>
          {m.strength && <p className="text-lg font-bold text-primary">{m.strength}</p>}
          {m.instructions && <p className="text-lg">{m.instructions}</p>}
        </div>
        <Button variant="outline" size="lg" className="min-h-12 gap-2 border-2 font-bold" onClick={() => setEdit((e) => !e)}>
          <Pencil className="size-5" /> Times
        </Button>
      </div>
      {m.id && (
        <DoseCheckOff medicineId={m.id} medicineName={medName(m)} slot={slot.id} slotLabel={slot.label} date={date} log={log} onChanged={onDoseChanged} />
      )}
      {edit && (
        <div className="mt-3">
          <SlotPicker value={m.time_slots} onChange={onChange} />
        </div>
      )}
    </li>
  );
}

function DeleteAllSection({ count, onDeleted }: { count: number; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function clearAll() {
    setBusy(true);
    try {
      await clearTodaySchedule();
      toast.success("Today's schedule cleared. Your Cabinet medicines are kept.");
      setConfirming(false);
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border-2 border-destructive/60 bg-card p-5">
      <h2 className="text-2xl font-bold">Recovered? Clear Today's schedule</h2>
      <p className="mt-1 text-lg">
        Removes all {count} {count === 1 ? "medicine" : "medicines"} from Today's schedule only. Your saved Cabinet medicines stay.
      </p>
      {confirming ? (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="destructive" size="lg" className="min-h-14 gap-2 text-xl font-bold" disabled={busy} onClick={clearAll}>
            <Trash2 className="size-5" /> {busy ? "Clearing…" : "Yes, clear Today's schedule"}
          </Button>
          <Button variant="outline" size="lg" className="min-h-14 border-2 text-xl font-bold" disabled={busy} onClick={() => setConfirming(false)}>
            Keep my schedule
          </Button>
        </div>
      ) : (
        <Button variant="destructive" size="lg" className="mt-4 min-h-14 gap-2 text-xl font-bold" onClick={() => setConfirming(true)}>
          <Trash2 className="size-5" /> Clear all from Today
        </Button>
      )}
    </section>
  );
}

function TodayPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["medicines", user?.id], queryFn: listMedicines, enabled: !!user });
  const today = localDateKey();
  const doses = useQuery({ queryKey: ["dose-logs", user?.id, today], queryFn: () => listDoseLogs(today), enabled: !!user });
  const doseIndex = indexDoses(doses.data ?? []);
  const refreshDoses = () => doses.refetch();

  if (loading) return <p className="text-xl">Loading…</p>;
  if (!user)
    return (
      <div className="space-y-4">
        <h1 className="font-display text-4xl font-bold">Today's Meds</h1>
        <p className="text-xl">Add your email to build your daily medicine schedule.</p>
        <Button asChild size="lg" className="min-h-14 text-xl font-bold">
          <Link to="/account">Add my email</Link>
        </Button>
      </div>
    );

  const meds = (q.data ?? []).filter((m) => m.in_cabinet !== false && expiryStatus(m.expiry_date) !== "expired" && m.time_slots?.length);

  async function change(m: Medicine, slots: string[]) {
    if (!m.id) return;
    try {
      await updateSlots(m.id, slots);
      qc.invalidateQueries({ queryKey: ["medicines"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-4xl font-bold">Today's Meds</h1>
        <p className="mt-2 text-xl">Your medicines grouped by time of day. Always follow your doctor's or pharmacist's directions.</p>
      </section>
      <DuplicateAlerts meds={meds} />
      {q.data && <TodayReminders key={user.id} medicines={meds} userId={user.id} />}
      {q.isLoading && <p className="text-xl">Loading your medicines…</p>}

      {doses.isError && (
        <div role="alert" className="rounded-xl border-2 border-destructive p-4 text-lg">
          Could not load today's Taken / Skip records.{" "}
          <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={refreshDoses}>Try again</Button>
        </div>
      )}

      {SLOTS.map((s) => {
        const list = meds.filter((m) => m.time_slots?.includes(s.id));
        const recorded = list.filter((m) => m.id && doseIndex.has(doseKey(m.id, s.id))).length;
        return (
          <section key={s.id} className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-3 text-3xl font-bold">
                <span aria-hidden className="text-5xl">{s.emoji}</span> {s.label}
              </h2>
              {list.length > 0 && <SpeakButton text={`${s.label}: ${list.map((m) => `${medName(m)}${m.strength ? `, ${m.strength}` : ""}`).join(". ")}.`} />}
            </div>
            {list.length > 0 && (
              <p className="mt-1 text-lg font-bold">{recorded} of {list.length} recorded today</p>
            )}
            {list.length ? (
              <ul className="mt-4 space-y-3">
                {list.map((m) => (
                  <MedRow
                    key={m.id}
                    m={m}
                    slot={s}
                    date={today}
                    log={m.id ? doseIndex.get(doseKey(m.id, s.id)) : undefined}
                    onChange={(v) => change(m, v)}
                    onDoseChanged={refreshDoses}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-lg text-muted-foreground">Nothing at this time.</p>
            )}
          </section>
        );
      })}

      {q.data && meds.length === 0 && (
        <p className="rounded-xl bg-muted p-5 text-xl">
          No medicines scheduled.{" "}
          <Link to="/cabinet" className="font-bold text-primary underline">View your Cabinet</Link>
        </p>
      )}
      {q.data && meds.length > 0 && (
        <DeleteAllSection count={meds.length} onDeleted={() => qc.invalidateQueries({ queryKey: ["medicines"] })} />
      )}
    </div>
  );
}
