import { useState } from "react";
import { Check, SkipForward, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatRecordedTime, recordDose, undoDose, type DoseLog, type DoseStatus } from "@/lib/dose-log";

export function DoseCheckOff({ medicineId, medicineName, slot, slotLabel, date, log, onChanged }: {
  medicineId: string;
  medicineName: string;
  slot: string;
  slotLabel: string;
  date: string;
  log: DoseLog | undefined;
  onChanged: () => Promise<unknown> | void;
}) {
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>, message?: string) {
    setBusy(true);
    try {
      await action();
      await onChanged();
      if (message) toast.success(message);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const mark = (status: DoseStatus) =>
    run(() => recordDose(medicineId, slot, date, status), status === "taken" ? `${medicineName} marked as taken.` : `${medicineName} skipped.`);

  if (log) {
    const taken = log.status === "taken";
    return (
      <div className={`mt-3 rounded-lg border-2 p-3 ${taken ? "border-primary bg-primary/10" : "border-foreground/60 bg-muted"}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="flex items-center gap-2 text-xl font-bold">
            {taken ? <Check className="size-6 shrink-0 text-primary" /> : <SkipForward className="size-6 shrink-0" />}
            {taken ? "Taken" : "Skipped"} at {formatRecordedTime(log.recorded_at)}
          </p>
          <Button variant="outline" size="lg" className="min-h-12 gap-2 border-2 font-bold" disabled={busy} onClick={() => run(() => undoDose(log.id))} aria-label={`Undo ${slotLabel} record for ${medicineName}`}>
            <Undo2 className="size-5" /> {busy ? "Please wait…" : "Undo"}
          </Button>
        </div>
        {!taken && <p className="mt-2 text-lg">Do not take a double dose later to make up for it. Check the label or ask your pharmacist.</p>}
      </div>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-2 gap-3">
      <Button size="lg" className="min-h-16 gap-2 text-xl font-bold" disabled={busy} onClick={() => mark("taken")} aria-label={`Taken: ${medicineName}, ${slotLabel}`}>
        <Check className="size-6" /> Taken
      </Button>
      <Button variant="outline" size="lg" className="min-h-16 gap-2 border-2 text-xl font-bold" disabled={busy} onClick={() => mark("skipped")} aria-label={`Skip: ${medicineName}, ${slotLabel}`}>
        <SkipForward className="size-6" /> Skip
      </Button>
    </div>
  );
}
