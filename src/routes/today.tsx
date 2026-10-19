import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SlotPicker } from "@/components/slot-picker";
import { DuplicateAlerts } from "@/components/duplicate-alerts";
import { SpeakButton } from "@/components/speak-button";
import { useAuth } from "@/hooks/use-auth";
import { deleteAllMedicines, listMedicines, updateSlots } from "@/lib/cabinet";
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

function MedRow({ m, onChange }: { m: Medicine; onChange: (slots: string[]) => void }) {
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
      await deleteAllMedicines();
      toast.success("All medicines removed. Wishing you good health!");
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
      <h2 className="text-2xl font-bold">Recovered? Clear everything</h2>
      <p className="mt-1 text-lg">
        Removes all {count} {count === 1 ? "medicine" : "medicines"} from your cabinet and schedule. This cannot be undone.
      </p>
      {confirming ? (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="destructive" size="lg" className="min-h-14 gap-2 text-xl font-bold" disabled={busy} onClick={clearAll}>
            <Trash2 className="size-5" /> {busy ? "Removing…" : "Yes, delete everything"}
          </Button>
          <Button variant="outline" size="lg" className="min-h-14 border-2 text-xl font-bold" disabled={busy} onClick={() => setConfirming(false)}>
            Keep my medicines
          </Button>
        </div>
      ) : (
        <Button variant="destructive" size="lg" className="mt-4 min-h-14 gap-2 text-xl font-bold" onClick={() => setConfirming(true)}>
          <Trash2 className="size-5" /> Delete all medicines
        </Button>
      )}
    </section>
  );
}

function TodayPage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["medicines", user?.id], queryFn: listMedicines, enabled: !!user });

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

  const meds = (q.data ?? []).filter((m) => m.in_cabinet !== false && expiryStatus(m.expiry_date) !== "expired");
  const unscheduled = meds.filter((m) => !m.time_slots?.length);

  async function change(m: Medicine, slots: string[]) {
    try {
      await updateSlots(m.id!, slots);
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
      {q.isLoading && <p className="text-xl">Loading your medicines…</p>}

      {SLOTS.map((s) => {
        const list = meds.filter((m) => m.time_slots?.includes(s.id));
        return (
          <section key={s.id} className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-3 text-3xl font-bold">
                <span aria-hidden className="text-5xl">{s.emoji}</span> {s.label}
              </h2>
              {list.length > 0 && <SpeakButton text={`${s.label}: ${list.map((m) => `${medName(m)}${m.strength ? `, ${m.strength}` : ""}`).join(". ")}.`} />}
            </div>
            {list.length ? (
              <ul className="mt-4 space-y-3">
                {list.map((m) => <MedRow key={m.id} m={m} onChange={(v) => change(m, v)} />)}
              </ul>
            ) : (
              <p className="mt-3 text-lg text-muted-foreground">Nothing at this time.</p>
            )}
          </section>
        );
      })}

      {unscheduled.length > 0 && (
        <section className="rounded-2xl border-2 border-warning-foreground/50 bg-warning/40 p-5">
          <h2 className="text-2xl font-bold">Not scheduled yet</h2>
          <p className="text-lg">Tap “Times” to choose when you take each one.</p>
          <ul className="mt-4 space-y-3">
            {unscheduled.map((m) => <MedRow key={m.id} m={m} onChange={(v) => change(m, v)} />)}
          </ul>
        </section>
      )}
      {q.data && meds.length === 0 && (
        <p className="rounded-xl bg-muted p-5 text-xl">
          No medicines yet.{" "}
          <Link to="/" className="font-bold text-primary underline">Scan a medicine</Link>
        </p>
      )}
      {q.data && q.data.length > 0 && (
        <DeleteAllSection count={q.data.length} onDeleted={() => qc.invalidateQueries({ queryKey: ["medicines"] })} />
      )}
    </div>
  );
}
