import { AlertOctagon } from "lucide-react";
import { cabinetDuplicates, medName, type InteractionAlert, type Medicine } from "@/lib/med-types";

export function DuplicateAlerts({ meds }: { meds: Medicine[] }) {
  const dups = cabinetDuplicates(meds);
  if (!dups.length) return null;
  return (
    <div role="alert" className="rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-lg">
      <p className="flex items-center gap-2 text-xl font-bold text-destructive">
        <AlertOctagon className="size-7 shrink-0" /> Same ingredient in more than one medicine
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {dups.map((d) => (
          <li key={d.ingredient}>
            <b className="capitalize">{d.ingredient}</b> is in {d.meds.map(medName).join(" and ")}. Taking both could mean a double dose — ask your pharmacist.
          </li>
        ))}
      </ul>
    </div>
  );
}

export function InteractionList({ alerts }: { alerts: InteractionAlert[] }) {
  if (!alerts.length) return null;
  return (
    <div role="alert" className="space-y-2 rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-lg">
      <p className="flex items-center gap-2 text-xl font-bold text-destructive">
        <AlertOctagon className="size-7 shrink-0" /> Check with your pharmacist before taking together
      </p>
      {alerts.map((a, i) => (
        <p key={i}>
          <span className="mr-2 rounded bg-destructive px-2 py-0.5 text-sm font-bold uppercase text-destructive-foreground">{a.severity}</span>
          <b>{a.medicines.join(" + ")}:</b> {a.message}
        </p>
      ))}
    </div>
  );
}
