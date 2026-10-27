import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ruler } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpeakButton } from "@/components/speak-button";
import { BMI_CLASSES, calculateBmi, classifyBmi, getHeight, getLatestWeight, saveHeight, validateHeight, type BmiClass } from "@/lib/bmi";
import { dayLabel } from "@/lib/health-log";
import { cn } from "@/lib/utils";

const CLASS_STYLE: Record<BmiClass, string> = {
  underweight: "border-warning bg-warning text-warning-foreground",
  healthy: "border-success bg-success text-success-foreground",
  overweight: "border-warning bg-warning text-warning-foreground",
  obese: "border-destructive bg-destructive text-destructive-foreground",
};

export function BmiResult({ bmi }: { bmi: number }) {
  const cls = classifyBmi(bmi);
  return (
    <div className="space-y-3">
      <div className={cn("rounded-xl border-2 p-4", CLASS_STYLE[cls.id])}>
        <p className="text-lg font-semibold">Your BMI</p>
        <p className="text-5xl font-bold">{bmi.toFixed(1)}</p>
        <p className="mt-1 text-2xl font-bold">{cls.label}</p>
        <p className="text-lg">{cls.risk}</p>
      </div>
      <ul aria-label="BMI groups for Asian adults" className="grid gap-1">
        {BMI_CLASSES.map((c) => (
          <li
            key={c.id}
            aria-current={c.id === cls.id ? "true" : undefined}
            className={cn("flex justify-between gap-2 rounded-lg border-2 px-3 py-2 text-lg", c.id === cls.id ? "border-foreground font-bold" : "border-border")}
          >
            <span>{c.label}</span>
            <span>{c.range}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BmiCard({ userId, today }: { userId: string; today: string }) {
  const queryClient = useQueryClient();
  const heightQ = useQuery({ queryKey: ["height", userId], queryFn: () => getHeight(userId) });
  const weightQ = useQuery({ queryKey: ["latest-weight", userId], queryFn: () => getLatestWeight(userId) });
  const [height, setHeight] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (heightQ.data != null) setHeight(String(heightQ.data));
  }, [heightQ.data]);

  const weight = weightQ.data?.weight_kg ?? null;
  const bmi = calculateBmi(weight, heightQ.data);
  const cls = bmi != null ? classifyBmi(bmi) : null;

  async function onSave() {
    const { value, error } = validateHeight(height);
    if (error || value == null) {
      toast.error(error);
      return;
    }
    setBusy(true);
    try {
      await saveHeight(userId, value);
      setHeight(String(value));
      await queryClient.invalidateQueries({ queryKey: ["height", userId] });
      toast.success(`Height ${value} cm saved.`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-3 text-2xl font-bold"><Ruler className="size-7" aria-hidden /> Body Mass Index (BMI)</h2>
        {bmi != null && cls && <SpeakButton text={`Your BMI is ${bmi.toFixed(1)}. ${cls.label}. ${cls.risk}`} />}
      </div>

      <label htmlFor="height" className="mt-3 block text-lg">Your height in centimetres (saved once)</label>
      <div className="mt-2 flex flex-wrap gap-2">
        <Input
          id="height"
          inputMode="decimal"
          placeholder="e.g. 160"
          value={height}
          onChange={(e) => setHeight(e.target.value)}
          className="min-h-14 w-40 border-2 text-2xl font-bold"
        />
        <span className="self-center text-xl font-bold">cm</span>
        <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={busy || heightQ.isLoading} onClick={onSave}>
          Save height
        </Button>
      </div>

      <p className="mt-4 text-lg">
        {weightQ.data
          ? <>Using your latest weight: <strong>{weightQ.data.weight_kg.toFixed(1)} kg</strong> ({dayLabel(weightQ.data.log_date, today)}).</>
          : "Save your weight above to see your BMI."}
      </p>

      {bmi != null && <div className="mt-3"><BmiResult bmi={bmi} /></div>}
      {heightQ.data == null && !heightQ.isLoading && <p className="mt-2 text-lg font-semibold">Save your height to see your BMI.</p>}

      <p className="mt-4 text-base text-muted-foreground">
        Uses Singapore's guide for Asian adults. BMI is less accurate during pregnancy, for very muscular people and for older adults. Ask your doctor what weight is right for you.
      </p>
    </section>
  );
}
