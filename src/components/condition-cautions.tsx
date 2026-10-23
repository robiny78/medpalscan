import { HeartPulse } from "lucide-react";
import { SpeakButton } from "@/components/speak-button";
import { cabinetConditionCautions, nsaidStack } from "@/lib/condition-cautions";
import type { Medicine } from "@/lib/med-types";

/** Warnings when saved illnesses may be affected by medicines' active ingredients. */
export function ConditionCautions({ meds, conditions, title = "Check with your doctor because of your illnesses" }: {
  meds: Medicine[];
  conditions: readonly string[];
  title?: string;
}) {
  const cautions = cabinetConditionCautions(meds, conditions);
  const stack = nsaidStack(meds, conditions);
  if (!cautions.length && !stack) return null;
  const lines = [...cautions.map((c) => c.message), ...(stack ? [stack.message] : [])];
  return (
    <div role="alert" className="space-y-3 rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-lg">
      <p className="flex items-center gap-2 text-xl font-bold text-destructive">
        <HeartPulse className="size-7 shrink-0" aria-hidden /> {title}
      </p>
      <ul className="list-disc space-y-2 pl-6">
        {lines.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
      <p className="text-base">Based on the illnesses you saved under Symptoms and the ingredients read from the label. It may not catch every risk.</p>
      <SpeakButton text={lines.join(" ")} label="Read illness warnings aloud" />
    </div>
  );
}
