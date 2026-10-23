import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Stethoscope, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DictateButton } from "@/components/dictate-button";
import { SpeakButton } from "@/components/speak-button";
import { ADVICE_MAX, ADVICE_TAGS, adviceSchema } from "@/lib/after-visit";
import { addAdvice, listAdvice, removeAdvice } from "@/lib/after-visit-store";

export function DoctorAdvice({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ["doctor-advice", userId], queryFn: listAdvice });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const saved = q.data ?? [];
  const savedSet = new Set(saved.map((a) => a.advice.toLowerCase()));

  async function save(value: string, clear: boolean) {
    const parsed = adviceSchema.safeParse(value);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Please check the advice."); return; }
    setBusy(true);
    try {
      await addAdvice(parsed.data);
      await q.refetch();
      if (clear) setText("");
      toast.success("Advice saved.");
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    setBusy(true);
    try { await removeAdvice(id); await q.refetch(); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <section aria-labelledby="advice-title" className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="advice-title" className="flex items-center gap-3 text-2xl font-bold"><Stethoscope className="size-7 shrink-0" aria-hidden /> Doctor's advice</h2>
        {saved.length > 0 && <SpeakButton text={`Your doctor's advice. ${saved.map((a) => a.advice).join(". ")}.`} />}
      </div>
      <p className="mt-2 text-lg">Write down what your doctor told you, so you don't forget.</p>

      {q.isError && <div role="alert" className="mt-3 text-lg">Could not load your advice. <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={() => q.refetch()}>Try again</Button></div>}
      {saved.length > 0 && (
        <ul className="mt-4 space-y-3">
          {saved.map((a) => (
            <li key={a.id} className="flex items-start gap-3 rounded-xl border-2 border-foreground bg-background p-4">
              <p className="flex-1 text-2xl font-bold leading-snug">{a.advice}</p>
              <Button type="button" variant="outline" size="icon" className="size-14 shrink-0 border-2" disabled={busy} onClick={() => remove(a.id)} aria-label={`Remove advice: ${a.advice}`}>
                <Trash2 className="size-6" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-5 text-lg font-bold">Quick add — tap to save</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {ADVICE_TAGS.filter((t) => !savedSet.has(t.toLowerCase())).map((t) => (
          <Button key={t} type="button" variant="outline" className="min-h-12 gap-1 whitespace-normal border-2 text-left text-lg font-semibold" disabled={busy || q.isLoading} onClick={() => save(t, false)}>
            <Plus className="size-4 shrink-0" /> {t}
          </Button>
        ))}
      </div>

      <label htmlFor="advice-text" className="mt-5 block text-lg font-bold">Or write your own</label>
      <Textarea id="advice-text" value={text} maxLength={ADVICE_MAX} onChange={(e) => setText(e.target.value)} className="mt-2 min-h-24 border-2 text-xl" placeholder="e.g. Come back if the fever lasts more than 3 days" />
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <DictateButton what="doctor's advice" onText={(t) => setText((prev) => (prev ? `${prev} ${t}` : t).slice(0, ADVICE_MAX))} />
        <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={busy || !text.trim()} onClick={() => save(text, true)}>Save advice</Button>
      </div>
      <p className="mt-2 text-base text-muted-foreground">Tip: on iPhone you can also tap the microphone on the keyboard to speak.</p>
    </section>
  );
}
