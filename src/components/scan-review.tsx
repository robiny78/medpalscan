import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Pencil, Save, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MedicineCard } from "@/components/medicine-card";
import { SlotPicker } from "@/components/slot-picker";
import { InteractionList } from "@/components/duplicate-alerts";
import { ingredientsOf, medName, sharedIngredients, type InteractionAlert, type Medicine, type ScanResult } from "@/lib/med-types";
import { checkInteractions } from "@/lib/med.functions";
import { saveMedicine } from "@/lib/cabinet";
import { MedicineCategoryPicker } from "@/components/medicine-category-picker";
import { medicineCategory } from "@/lib/medicine-categories";
import { ConditionCautions } from "@/components/condition-cautions";
import { useAuth } from "@/hooks/use-auth";
import { useConditionProfile } from "@/hooks/use-condition-profile";

const FIELDS: { key: keyof Medicine; label: string; type?: string; placeholder?: string }[] = [
  { key: "brand_name", label: "Brand name" },
  { key: "generic_name", label: "Generic name" },
  { key: "strength", label: "Dosage strength", placeholder: "e.g. 500 mg" },
  { key: "instructions", label: "How often / how to take", placeholder: "e.g. 1 tablet twice a day" },
  { key: "expiry_date", label: "Expiry date", placeholder: "YYYY-MM-DD" },
  { key: "dispensed_date", label: "Dispensed date", placeholder: "YYYY-MM-DD" },
  { key: "prescriber", label: "Doctor / clinic" },
];

export function ScanReview({ initial, cabinet, signedIn, onSaved }: { initial: ScanResult; cabinet: Medicine[]; signedIn: boolean; onSaved: () => void }) {
  const { user } = useAuth();
  const profile = useConditionProfile(signedIn ? user?.id : null);
  const [med, setMed] = useState<ScanResult>(initial);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [alerts, setAlerts] = useState<InteractionAlert[]>([]);
  const [ingredientsText, setIngredientsText] = useState(initial.active_ingredients.join(", "));

  const dups = sharedIngredients(med, cabinet);

  useEffect(() => {
    if (!cabinet.length) return;
    checkInteractions({
      data: {
        med: { name: medName(initial), ingredients: ingredientsOf(initial) },
        cabinet: cabinet.slice(0, 100).map((c) => ({ name: medName(c), ingredients: ingredientsOf(c) })),
      },
    })
      .then((r) => setAlerts(r.alerts))
      .catch(() => {});
  }, [initial, cabinet]);

  function set(key: keyof Medicine, v: string) {
    setMed((m) => ({ ...m, [key]: v.trim() ? v : null }));
  }

  async function save() {
    try {
      await saveMedicine(med, med.source ?? "scan");
      setSaved(true);
      onSaved();
      toast.success("Saved to My Cabinet");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-3">
      {dups.length > 0 && (
        <div role="alert" className="rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-lg font-bold text-destructive">
          Double-dose warning: {medName(med)} contains{" "}
          {dups.map((d) => `${d.shared.join(", ")} (also in ${medName(d.med)})`).join("; ")}. Don't take both unless your doctor or pharmacist says so.
        </div>
      )}
      <ConditionCautions meds={[med]} conditions={profile.data?.conditions ?? []} title={`Check before taking ${medName(med)} because of your illnesses`} />
      <InteractionList alerts={alerts} />

      <MedicineCard
        med={med}
        actions={
          !signedIn ? (
            <Button asChild size="lg" variant="secondary" className="min-h-12 text-base font-bold">
              <Link to="/account">Add your email to save</Link>
            </Button>
          ) : (
            <Button size="lg" variant="outline" className="min-h-12 gap-2 border-2 text-base font-bold" onClick={() => setEditing((e) => !e)} disabled={saved}>
              <Pencil className="size-5" /> {editing ? "Hide details" : "Check & correct details"}
            </Button>
          )
        }
      />

      {signedIn && !saved && (
        <section className="space-y-4 rounded-2xl border-2 border-primary bg-card p-5">
          <h3 className="text-2xl font-bold">Before saving</h3>
          <MedicineCategoryPicker value={medicineCategory(med)} onChange={(category) => setMed((m) => ({ ...m, category }))} />
          {editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <label key={f.key} className="block">
                  <span className="text-base font-bold">{f.label}</span>
                  <Input
                    value={(med[f.key] as string | null) ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.key, e.target.value)}
                    className="mt-1 h-14 border-2 text-xl md:text-xl"
                  />
                </label>
              ))}
              <label className="block">
                <span className="text-base font-bold">Pills left in the pack (optional)</span>
                <Input
                  inputMode="numeric"
                  value={med.pill_count ?? ""}
                  placeholder="e.g. 24"
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    setMed((m) => ({ ...m, pill_count: v === "" ? null : Math.max(0, Number(v) || 0) }));
                  }}
                  className="mt-1 h-14 border-2 text-xl md:text-xl"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-base font-bold">Active ingredients (comma separated)</span>
                <Input
                  value={ingredientsText}
                  onChange={(e) => {
                    setIngredientsText(e.target.value);
                    setMed((m) => ({ ...m, active_ingredients: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }));
                  }}
                  className="mt-1 h-14 border-2 text-xl md:text-xl"
                />
              </label>
            </div>
          )}
          <div>
            <p className="mb-2 text-lg font-bold">When do you take it?</p>
            <SlotPicker value={med.time_slots} onChange={(time_slots) => setMed((m) => ({ ...m, time_slots }))} />
          </div>
          <Button size="lg" className="min-h-14 w-full gap-2 text-xl font-bold" onClick={save}>
            <Save className="size-6" /> Confirm & save to My Cabinet
          </Button>
        </section>
      )}
      {saved && (
        <p className="flex items-center gap-2 rounded-xl bg-success p-4 text-xl font-bold text-success-foreground">
          <CheckCircle2 className="size-7" /> Saved to My Cabinet
        </p>
      )}
    </div>
  );
}
