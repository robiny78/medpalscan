import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { HelpCircle, Loader2 } from "lucide-react";
import { checkExpiryOutcome, type ExpiryOutcome } from "@/lib/med.functions";
import { daysUntilExpiry, ingredientsOf, medName, type Medicine } from "@/lib/med-types";
import { conditionLabel, getConditionProfile, NO_CONDITIONS } from "@/lib/pre-existing-conditions";
import { SpeakButton } from "./speak-button";

const RISK = {
  high: { label: "High risk", cls: "bg-destructive text-destructive-foreground" },
  moderate: { label: "Moderate risk", cls: "bg-warning text-warning-foreground" },
  low: { label: "Lower risk — still do not use", cls: "bg-muted text-foreground" },
} as const;

export function ExpiryOutcomeCheck({ med }: { med: Medicine }) {
  const run = useServerFn(checkExpiryOutcome);
  const [res, setRes] = useState<ExpiryOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function ask() {
    setBusy(true);
    setErr(null);
    try {
      const p = await getConditionProfile().catch(() => null);
      const conditions = (p?.conditions ?? []).filter((c) => c !== NO_CONDITIONS).map(conditionLabel).filter((l): l is string => !!l);
      setRes(
        await run({
          data: {
            name: medName(med),
            generic: med.generic_name,
            strength: med.strength,
            ingredients: ingredientsOf(med).slice(0, 20),
            expiry_date: med.expiry_date,
            days_until_expiry: daysUntilExpiry(med.expiry_date),
            is_antibiotic: !!med.is_antibiotic,
            instructions: med.instructions?.slice(0, 800) ?? null,
            conditions,
            condition_notes: p?.other_notes ?? null,
          },
        }),
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not get an answer. Please try again later.");
    } finally {
      setBusy(false);
    }
  }

  if (!res)
    return (
      <div className="w-full">
        <button onClick={ask} disabled={busy} className="inline-flex min-h-14 items-center gap-2 rounded-xl border-2 border-foreground bg-background px-4 text-lg font-bold">
          {busy ? <Loader2 className="size-6 animate-spin" /> : <HelpCircle className="size-6" />}
          {busy ? "Asking AI…" : "Ask AI: What if I use it after expiry?"}
        </button>
        {err && <p role="alert" className="mt-2 text-lg font-bold text-destructive">{err}</p>}
      </div>
    );

  const r = RISK[res.risk_level];
  const sections: [string, string[]][] = [
    ["Will it still work?", res.effectiveness],
    ["Possible harm", res.safety_risks],
    ["Because of your illnesses", res.illness_impact],
    ["What to do", res.what_to_do],
  ];
  const speech = [res.summary, ...sections.flatMap(([t, l]) => (l.length ? [t, ...l] : []))].join(". ");
  return (
    <section className="w-full rounded-xl border-2 border-foreground bg-background p-4" aria-live="polite">
      <span className={`inline-block rounded-full px-3 py-1 text-base font-bold ${r.cls}`}>{r.label}</span>
      <p className="mt-3 text-xl font-bold">{res.summary}</p>
      {sections.map(([title, list]) =>
        list.length ? (
          <div key={title} className="mt-3">
            <h4 className="text-lg font-bold">{title}</h4>
            <ul className="list-disc space-y-1 pl-5 text-lg">{list.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        ) : null,
      )}
      <p className="mt-3 text-base text-muted-foreground">General information only, not medical advice. Ask your pharmacist or doctor.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <SpeakButton text={speech} />
        <button onClick={() => setRes(null)} className="min-h-14 rounded-xl border-2 border-foreground px-4 text-lg font-bold">Close</button>
      </div>
    </section>
  );
}
