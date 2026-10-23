import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ClipboardList, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DictateButton } from "@/components/dictate-button";
import { SpeakButton } from "@/components/speak-button";
import { cn } from "@/lib/utils";
import {
  CONDITIONS,
  NO_CONDITIONS,
  NOTES_MAX,
  describeProfile,
  getConditionProfile,
  saveConditionProfile,
  toggleCondition,
  type ConditionId,
} from "@/lib/pre-existing-conditions";

export function PreExistingConditions({ userId }: { userId: string | null }) {
  const q = useQuery({ queryKey: ["pre-existing-conditions", userId], queryFn: getConditionProfile, enabled: !!userId });
  const [picked, setPicked] = useState<ConditionId[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.data === undefined) return;
    setPicked(q.data?.conditions ?? []);
    setNotes(q.data?.other_notes ?? "");
  }, [q.data]);

  const savedPicked = q.data?.conditions ?? [];
  const savedNotes = q.data?.other_notes ?? "";
  const changed = [...picked].sort().join() !== [...savedPicked].sort().join() || notes.trim() !== savedNotes;

  async function save() {
    setBusy(true);
    try {
      await saveConditionProfile({ conditions: picked, other_notes: notes });
      await q.refetch();
      toast.success("Your illnesses are saved to your account.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const options: { id: ConditionId; label: string }[] = [...CONDITIONS, { id: NO_CONDITIONS, label: "No known illnesses" }];

  return (
    <section aria-labelledby="conditions-title" className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="conditions-title" className="flex items-center gap-3 text-2xl font-bold">
          <ClipboardList className="size-7 shrink-0" aria-hidden /> My pre-existing illnesses
        </h2>
        {q.data && <SpeakButton text={describeProfile(q.data)} />}
      </div>
      <p className="mt-2 text-lg">Tap any long-term illness you have. This stays saved in your account until you change it.</p>

      {!userId ? (
        <p className="mt-3 rounded-xl bg-muted p-4 text-lg">
          <Link to="/account" className="font-bold text-primary underline">Sign in</Link> to save your illnesses.
        </p>
      ) : q.isPending ? (
        <p className="mt-3 flex items-center gap-2 text-lg"><Loader2 className="size-5 animate-spin" /> Loading your illnesses…</p>
      ) : q.isError ? (
        <div role="alert" className="mt-3 text-lg">
          Could not load your illnesses.{" "}
          <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={() => q.refetch()}>Try again</Button>
        </div>
      ) : (
        <>
          <fieldset className="mt-4">
            <legend className="sr-only">Pre-existing illnesses</legend>
            <div className="flex flex-wrap gap-2">
              {options.map((c) => {
                const on = picked.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPicked((p) => toggleCondition(p, c.id))}
                    className={cn(
                      "inline-flex min-h-12 items-center gap-1 rounded-full border-2 border-foreground/80 px-5 text-lg font-bold",
                      on ? "bg-primary text-primary-foreground" : "bg-card",
                    )}
                  >
                    {on && <Check className="size-5" aria-hidden />} {c.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label htmlFor="conditions-notes" className="mt-5 block text-lg font-bold">
            Other illnesses, allergies or details (type or speak)
          </label>
          <Textarea
            id="conditions-notes"
            value={notes}
            maxLength={NOTES_MAX}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-2 min-h-28 border-2 text-xl md:text-xl"
            placeholder="e.g. Allergic to penicillin. Had knee surgery in 2020."
          />
          <p className="mt-1 text-base text-muted-foreground">{notes.length} / {NOTES_MAX}</p>
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <DictateButton what="illnesses" onText={(t) => setNotes((prev) => (prev ? `${prev} ${t}` : t).slice(0, NOTES_MAX))} />
            <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={busy || !changed} onClick={save}>
              {busy ? <><Loader2 className="size-5 animate-spin" /> Saving…</> : "Save my illnesses"}
            </Button>
          </div>
          {q.data?.updated_at && !changed && (
            <p className="mt-2 text-base font-semibold">
              Saved {new Date(q.data.updated_at).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
