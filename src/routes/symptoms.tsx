import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useSessionState } from "@/hooks/use-session-state";
import { Mic, Loader2, ShieldAlert, Siren, Stethoscope, HeartHandshake, HeartPulse } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SpeakButton } from "@/components/speak-button";
import { useAuth } from "@/hooks/use-auth";
import { listMedicines } from "@/lib/cabinet";
import { DuplicateAlerts } from "@/components/duplicate-alerts";
import { ingredientsOf } from "@/lib/med-types";
import { checkSymptoms } from "@/lib/med.functions";
import { expiryStatus, medName, type SymptomAnalysis } from "@/lib/med-types";
import { cn } from "@/lib/utils";
import { SymptomQuickLookup } from "@/components/symptom-quick-lookup";
import { QUICK_CONDITIONS, type QuickCondition } from "@/lib/symptom-matcher";
import { PreExistingConditions } from "@/components/pre-existing-conditions";
import { ConditionCautions } from "@/components/condition-cautions";
import { useConditionProfile } from "@/hooks/use-condition-profile";
import { conditionLabel } from "@/lib/pre-existing-conditions";
import { EmergencyCallButton, HealthReport } from "@/components/health-report";

export const Route = createFileRoute("/symptoms")({
  head: () => ({
    meta: [
      { title: "MedPalScan — Symptom checker" },
      { name: "description", content: "A preliminary, informational symptom check against the medicines in your cabinet." },
      { property: "og:title", content: "MedPalScan — Symptom checker" },
      { property: "og:description", content: "Preliminary, informational symptom check against your medicine cabinet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SymptomsPage,
});

const GROUPS: { title: string; chips: string[] }[] = [
  { title: "Breathing & cough", chips: ["Dry cough", "Wet cough", "Sore throat", "Runny nose", "Short of breath"] },
  { title: "Phlegm colour", chips: ["Clear phlegm", "White phlegm", "Yellow phlegm", "Green phlegm", "Blood in phlegm"] },
  { title: "Fever & body", chips: ["Fever", "Chills", "Tiredness", "Dizziness", "Body aches"] },
  { title: "Pain", chips: ["Headache", "Chest pain", "Stomach pain", "Joint pain", "Back pain"] },
  { title: "Stomach", chips: ["Nausea", "Vomiting", "Diarrhoea", "Constipation", "Heartburn"] },
];

type SR = { start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; lang: string };

function SymptomsPage() {
  const { user } = useAuth();
  const cab = useQuery({ queryKey: ["medicines", user?.id], queryFn: listMedicines, enabled: !!user });
  const profile = useConditionProfile(user?.id);
  const conditionIds = profile.data?.conditions ?? [];
  const conditionLabels = conditionIds.map(conditionLabel).filter((l): l is string => !!l);
  const [picked, setPicked] = useSessionState<string[]>("symptoms:picked", []);
  const [quickCondition, setQuickCondition] = useSessionState<QuickCondition | null>("symptoms:quick", null);
  const [details, setDetails] = useSessionState("symptoms:details", "");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useSessionState<SymptomAnalysis | null>("symptoms:result", null);
  const [reportOpen, setReportOpen] = useSessionState("symptoms:reportOpen", false);
  const recRef = useRef<SR | null>(null);
  const hasAnything = picked.length > 0 || !!details.trim() || !!res || reportOpen || !!quickCondition;
  function clearAll() {
    if (!window.confirm("Clear all symptoms, the summary and the health report on this page? Your saved illnesses, log and medicines are not affected.")) return;
    setPicked([]); setDetails(""); setRes(null); setReportOpen(false); setQuickCondition(null);
    toast.success("Symptoms page cleared");
  }

  const noneKey = (title: string) => `No ${title.toLowerCase()} symptoms`;
  function selectQuickCondition(condition: QuickCondition | null) {
    setQuickCondition(condition);
    if (!condition) return;
    const symptom = QUICK_CONDITIONS.find((c) => c.id === condition)?.symptom;
    const group = GROUPS.find((g) => symptom && g.chips.includes(symptom));
    if (!symptom || !group) return;
    setPicked((p) => [...p.filter((s) => s !== noneKey(group.title) && s !== symptom), symptom]);
    setRes(null);
  }
  const toggle = (c: string, group: { title: string; chips: string[] }) =>
    setPicked((p) => {
      if (p.includes(c)) return p.filter((x) => x !== c);
      const none = noneKey(group.title);
      if (c === none) return [...p.filter((x) => !group.chips.includes(x)), c];
      return [...p.filter((x) => x !== none), c];
    });

  function voice() {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) return toast.error("Voice input isn't available in this browser. Please type instead.");
    if (listening) return recRef.current?.stop();
    const r = new Ctor();
    r.lang = "en-US";
    r.onresult = (e) => setDetails((d) => (d ? d + " " : "") + (e.results[0]?.[0]?.transcript ?? ""));
    r.onend = () => setListening(false);
    recRef.current = r;
    setListening(true);
    r.start();
  }

  async function analyse() {
    setLoading(true);
    setRes(null);
    try {
      const cabinet = (cab.data ?? []).map((m) => ({
        name: medName(m),
        generic: m.generic_name,
        strength: m.strength,
        treats: m.treats,
        is_antibiotic: m.is_antibiotic,
        expired: expiryStatus(m.expiry_date) === "expired",
        ingredients: ingredientsOf(m),
      }));
      const condition_notes = profile.data?.other_notes ?? null;
      setRes(await checkSymptoms({ data: { symptoms: picked, details, cabinet, conditions: conditionLabels, condition_notes } }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const speech = res
    ? [
        res.urgency === "emergency" ? "This may be an emergency. Call emergency services now." : "",
        res.summary,
        res.antibiotic_warning ?? "",
        res.condition_considerations?.length ? "Because of your illnesses: " + res.condition_considerations.join(". ") : "",
        res.matches.length ? "Medicines in your cabinet that may be relevant: " + res.matches.map((m) => `${m.medicine}. ${m.relevance}. Caution: ${m.caution}`).join(". ") : "",
        "Next steps: " + res.next_steps.join(". "),
        "This is information only, not medical advice.",
      ].join(" ")
    : "";

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-4xl font-bold">How are you feeling?</h1>
        <p className="mt-2 text-xl">Tap your symptoms. We'll check them against the medicines in your cabinet.</p>
      </section>

      <div className="flex gap-3 rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-lg font-bold text-destructive">
        <ShieldAlert className="size-7 shrink-0" />
        <p>Never take leftover antibiotics without a doctor's direction. This tool gives information only — it does not tell you what to take.</p>
      </div>

      <DuplicateAlerts meds={cab.data ?? []} />
      <ConditionCautions meds={cab.data ?? []} conditions={conditionIds} title="Medicines in your cabinet to check because of your illnesses" />

      <SymptomQuickLookup condition={quickCondition} onChange={selectQuickCondition}
        medicines={cab.data ?? []} signedIn={!!user} loading={cab.isPending}
        failed={cab.isError} onRetry={() => { void cab.refetch(); }} conditions={conditionIds} />

      {!user && (
        <p className="rounded-xl bg-muted p-4 text-lg">
          Your cabinet is empty because you haven't added your email.{" "}
          <Link to="/account" className="font-bold text-primary underline">
            Add your email
          </Link>{" "}
          to include your medicines.
        </p>
      )}

      {GROUPS.map((g) => (
        <fieldset key={g.title}>
          <legend className="mb-2 text-xl font-bold">{g.title}</legend>
          <div className="flex flex-wrap gap-2">
            {[...g.chips, noneKey(g.title)].map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={picked.includes(c)}
                onClick={() => toggle(c, g)}
                className={cn(
                  "min-h-12 rounded-full border-2 border-foreground/80 px-5 text-lg font-bold",
                  picked.includes(c) ? "bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {c === noneKey(g.title) ? "None" : c}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      <div>
        <label htmlFor="det" className="text-xl font-bold">
          Anything else? (type or speak)
        </label>
        <Textarea
          id="det"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="mt-2 min-h-28 border-2 text-xl md:text-xl"
          placeholder="e.g. Cough for 3 days, worse at night"
        />
        <Button type="button" variant="outline" size="lg" className="mt-2 min-h-12 gap-2 border-2 text-base font-bold" onClick={voice}>
          <Mic className={cn("size-5", listening && "text-destructive")} /> {listening ? "Listening… tap to stop" : "Speak instead"}
        </Button>
      </div>

      {user && (
        <p className="flex gap-2 rounded-xl bg-muted p-4 text-lg">
          <HeartPulse className="mt-1 size-6 shrink-0" aria-hidden />
          <span>
            {conditionIds.includes("none") ? (
              <>You saved <b>No known illnesses</b>. Update the list at the bottom of this page if that changes.</>
            ) : conditionLabels.length ? (
              <>The check will take your saved illnesses into account: <b>{conditionLabels.join(", ")}</b>.</>
            ) : (
              <>Save your long-term illnesses at the bottom of this page so the check can take them into account.</>
            )}
          </span>
        </p>
      )}

      {hasAnything && (
        <Button type="button" variant="outline" size="lg" className="min-h-14 w-full border-2 text-lg font-bold" onClick={clearAll}>
          Clear all and start again
        </Button>
      )}

      <Button size="lg" className="min-h-16 w-full text-xl font-bold" onClick={analyse} disabled={loading || (!picked.length && !details.trim())}>
        {loading ? (
          <>
            <Loader2 className="size-6 animate-spin" /> Checking…
          </>
        ) : (
          "Check my symptoms"
        )}
      </Button>

      {res && (
        <section className="space-y-4" aria-live="polite">
          {res.urgency === "emergency" ? (
            <div className="rounded-2xl bg-emergency p-5 text-emergency-foreground">
              <p className="flex items-center gap-2 text-2xl font-bold">
                <Siren className="size-8" /> This may be an emergency
              </p>
              <EmergencyCallButton className="mt-3" />
            </div>
          ) : res.urgency === "see_doctor" ? (
            <p className="flex items-center gap-2 rounded-2xl border-2 border-warning-foreground bg-warning/50 p-4 text-xl font-bold">
              <Stethoscope className="size-7" /> Please see a doctor or visit a clinic soon.
            </p>
          ) : (
            <p className="flex items-center gap-2 rounded-2xl border-2 border-success bg-success/10 p-4 text-xl font-bold">
              <HeartHandshake className="size-7" /> Likely manageable — ask your pharmacist if unsure.
            </p>
          )}

          <div className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
            <p className="text-xl">{res.summary}</p>
            {res.antibiotic_warning && (
              <p className="mt-4 flex gap-2 rounded-xl border-2 border-destructive bg-destructive/10 p-3 text-lg font-bold text-destructive">
                <ShieldAlert className="size-6 shrink-0" /> {res.antibiotic_warning}
              </p>
            )}
            {res.red_flags.length > 0 && (
              <>
                <h2 className="mt-5 text-xl font-bold">Get urgent help if you notice</h2>
                <ul className="mt-1 list-disc space-y-1 pl-6 text-lg">{res.red_flags.map((r, i) => <li key={i}>{r}</li>)}</ul>
              </>
            )}
            {!!res.condition_considerations?.length && (
              <>
                <h2 className="mt-5 flex items-center gap-2 text-xl font-bold"><HeartPulse className="size-6 shrink-0" aria-hidden /> Because of your illnesses</h2>
                <ul className="mt-1 list-disc space-y-1 pl-6 text-lg">{res.condition_considerations.map((c, i) => <li key={i}>{c}</li>)}</ul>
              </>
            )}
            <h2 className="mt-5 text-xl font-bold">From your cabinet</h2>
            {res.matches.length ? (
              <ul className="mt-2 space-y-3">
                {res.matches.map((m, i) => (
                  <li key={i} className="rounded-xl bg-muted p-3 text-lg">
                    <strong>{m.medicine}</strong> — {m.relevance}
                    <p className="mt-1 font-bold text-destructive">Caution: {m.caution}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-lg">No medicines in your cabinet appear relevant.</p>
            )}
            <h2 className="mt-5 text-xl font-bold">Next steps</h2>
            <ol className="mt-1 list-decimal space-y-1 pl-6 text-lg">{res.next_steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            <p className="mt-4 text-base text-muted-foreground">Preliminary information only. Not a diagnosis or prescription.</p>
            <div className="mt-4">
              <SpeakButton text={speech} label="Read results aloud" />
            </div>
          </div>
        </section>
      )}

      {user ? (
        <HealthReport userId={user.id} symptoms={picked} details={details} lastCheck={res} open={reportOpen} onOpenChange={setReportOpen} />
      ) : (
        <p className="rounded-xl bg-muted p-4 text-lg">
          <Link to="/account" className="font-bold text-primary underline">Sign in</Link> to create a health report from your symptoms, daily log and medicines.
        </p>
      )}

      <PreExistingConditions userId={user?.id ?? null} />
    </div>
  );
}
