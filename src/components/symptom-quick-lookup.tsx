import { Link } from "@tanstack/react-router";
import { HeartPulse, Pill, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak-button";
import { medName, type Medicine } from "@/lib/med-types";
import { QUICK_CONDITIONS, quickMatches, type QuickCondition } from "@/lib/symptom-matcher";
import { conditionCautions } from "@/lib/condition-cautions";

export function SymptomQuickLookup({ condition, onChange, medicines, signedIn, loading, failed, onRetry, conditions = [] }: {
  condition: QuickCondition | null;
  onChange: (condition: QuickCondition | null) => void;
  medicines: Medicine[];
  signedIn: boolean;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  /** Saved pre-existing illness ids. */
  conditions?: readonly string[];
}) {
  const hasIllnesses = conditions.some((c) => c !== "none");
  const matches = condition ? quickMatches(condition, medicines) : [];
  return (
    <section aria-labelledby="quick-heading" className="space-y-4 border-y-2 border-border py-5">
      <h2 id="quick-heading" className="font-display text-2xl font-bold">Immediate relief · Cabinet lookup</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quick condition">
        {QUICK_CONDITIONS.map((c) => (
          <Button key={c.id} variant={condition === c.id ? "default" : "outline"} aria-pressed={condition === c.id}
            className="min-h-12 whitespace-normal border-2 px-4 text-lg font-bold" onClick={() => onChange(condition === c.id ? null : c.id)}>
            {c.label}
          </Button>
        ))}
        <Button variant="outline" className="min-h-12 border-2 text-lg" aria-pressed={condition === null} onClick={() => onChange(null)}>None</Button>
      </div>
      {condition && <div role="status" aria-live="polite" className="space-y-4">
        <p className="text-lg font-bold">{condition === "gastric"
          ? "Severe, sudden or persistent stomach pain needs medical care. Antacids are only for familiar acid indigestion."
          : condition === "fever"
            ? "Fever with confusion, breathing difficulty or a temperature above 39.5°C needs urgent medical help."
            : "A sudden severe headache, weakness or trouble speaking needs urgent medical help."}</p>
        {!signedIn ? <p className="text-lg"><Link to="/account" className="font-bold text-primary underline">Sign in</Link> to check your cabinet.</p>
          : loading ? <p className="text-lg">Loading your cabinet…</p>
          : failed ? <div><p className="text-lg">Your cabinet could not be loaded.</p><Button variant="outline" className="mt-2 min-h-12" onClick={onRetry}>Try again</Button></div>
          : <>
            <p className="text-lg">{matches.length} potentially relevant {matches.length === 1 ? "medicine" : "medicines"} with a known, valid expiry date.</p>
            {!matches.length && <p className="text-lg">No suitable quick matches. Expired medicines, unknown expiry dates, antibiotics and unsupported medicines are not shown. Ask a pharmacist or doctor.</p>}
            {matches.map(({ medicine: m, reason, duplicates, directions }) => {
              const duplicateText = duplicates.map((d) => `${d.shared.join(", ")} is also in ${medName(d.med)}. Taking both could cause a double dose.`).join(" ");
              const limit = "Your safe daily dose limit has not been verified. Check the original package or ask a pharmacist; do not infer a dose from strength.";
              const illnessText = conditionCautions(m, conditions).map((c) => c.message).join(" ");
              return <article key={m.id ?? medName(m)} className="space-y-3 rounded-lg border-2 border-primary bg-card p-4 text-lg">
                <h3 className="flex items-start gap-2 text-xl font-bold"><Pill className="mt-1 size-6 shrink-0" />{medName(m)}{m.strength ? ` · ${m.strength}` : ""}</h3>
                <p>{reason}</p>
                <p><strong>Saved directions:</strong> {directions ?? "Not recorded. Check the original label before use."}</p>
                <p><strong>Dose limit:</strong> {limit}</p>
                {illnessText && <p className="flex gap-2 font-bold text-destructive"><HeartPulse className="size-6 shrink-0" aria-hidden />{illnessText}</p>}
                {duplicateText && <p className="flex gap-2 font-bold text-destructive"><ShieldAlert className="size-6 shrink-0" />{duplicateText} Check with your pharmacist before combining medicines.</p>}
                {m.warnings.length > 0 && <ul className="list-disc space-y-1 pl-6">{m.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>}
                <p className="text-muted-foreground">Saved scan details may be incorrect. Follow your confirmed prescription. {hasIllnesses ? "Checked against the illnesses you saved below" : "Save your illnesses below so this lookup can check them"}; it cannot check doses already taken.</p>
                <SpeakButton label={`Read ${medName(m)} match aloud`} text={[medName(m), reason, directions, limit, illnessText, duplicateText, ...m.warnings].filter(Boolean).join(". ")} />
              </article>;
            })}
          </>}
      </div>}
    </section>
  );
}