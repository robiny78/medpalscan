import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckSquare, MessageCircleQuestion, Plus, Presentation, Square, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DictateButton } from "@/components/dictate-button";
import { QUESTION_MAX, QUESTION_TAGS, questionSchema, type VisitQuestion } from "@/lib/after-visit";
import { addQuestion, clearAnsweredQuestions, listQuestions, removeQuestion, setQuestionAnswered } from "@/lib/after-visit-store";
import { cn } from "@/lib/utils";

export function VisitQuestions({ userId }: { userId: string }) {
  const key = ["visit-questions", userId];
  const qc = useQueryClient();
  const q = useQuery({ queryKey: key, queryFn: listQuestions });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [doctorMode, setDoctorMode] = useState(false);
  const questions = q.data ?? [];
  const answered = questions.filter((x) => x.answered).length;
  const savedSet = new Set(questions.map((x) => x.question.toLowerCase()));

  async function save(value: string, clear: boolean) {
    const parsed = questionSchema.safeParse(value);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Please check the question."); return; }
    setBusy(true);
    try {
      await addQuestion(parsed.data);
      await q.refetch();
      if (clear) setText("");
      toast.success("Question added.");
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  async function toggle(item: VisitQuestion) {
    const next = !item.answered;
    qc.setQueryData<VisitQuestion[]>(key, (old) => old?.map((x) => (x.id === item.id ? { ...x, answered: next } : x)));
    try { await setQuestionAnswered(item.id, next); }
    catch (e) { toast.error((e as Error).message); void q.refetch(); }
  }

  async function run(action: () => Promise<void>, message?: string) {
    setBusy(true);
    try { await action(); await q.refetch(); if (message) toast.success(message); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <section aria-labelledby="questions-title" className="rounded-2xl border-2 border-foreground/80 bg-card p-5 shadow-[var(--shadow-card)]">
      <h2 id="questions-title" className="flex items-center gap-3 text-2xl font-bold"><MessageCircleQuestion className="size-7 shrink-0" aria-hidden /> Questions for my next visit</h2>
      <p className="mt-2 text-lg">Write questions before your visit. At the clinic, open Doctor Mode and tick each one off.</p>

      <Button type="button" size="lg" className="mt-4 min-h-16 w-full gap-3 text-xl font-bold" disabled={!questions.length} onClick={() => setDoctorMode(true)}>
        <Presentation className="size-7" /> Show Doctor Mode
      </Button>

      {q.isError && <div role="alert" className="mt-3 text-lg">Could not load your questions. <Button variant="outline" className="ml-2 min-h-12 border-2 font-bold" onClick={() => q.refetch()}>Try again</Button></div>}
      {questions.length > 0 && (
        <>
          <p className="mt-4 text-lg font-bold" aria-live="polite">{answered} of {questions.length} answered</p>
          <ul className="mt-2 space-y-2">
            {questions.map((item) => (
              <li key={item.id} className="flex items-stretch gap-2">
                <QuestionToggle item={item} onToggle={() => toggle(item)} size="normal" />
                <Button type="button" variant="outline" size="icon" className="size-14 shrink-0 self-center border-2" disabled={busy} onClick={() => run(() => removeQuestion(item.id))} aria-label={`Remove question: ${item.question}`}>
                  <Trash2 className="size-6" />
                </Button>
              </li>
            ))}
          </ul>
          {answered > 0 && (
            <Button type="button" variant="outline" className="mt-3 min-h-12 border-2 text-lg font-bold" disabled={busy} onClick={() => run(clearAnsweredQuestions, "Answered questions cleared.")}>
              Clear answered questions
            </Button>
          )}
        </>
      )}

      <label htmlFor="question-text" className="mt-5 block text-lg font-bold">Add a question</label>
      <Input id="question-text" value={text} maxLength={QUESTION_MAX} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) { e.preventDefault(); void save(text, true); } }}
        className="mt-2 min-h-14 border-2 text-xl md:text-xl" placeholder="e.g. Ask about morning dizziness" />
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <DictateButton what="question" onText={(t) => setText((prev) => (prev ? `${prev} ${t}` : t).slice(0, QUESTION_MAX))} />
        <Button type="button" size="lg" className="min-h-14 text-xl font-bold" disabled={busy || !text.trim()} onClick={() => save(text, true)}>Add question</Button>
      </div>
      <p className="mt-4 text-lg font-bold">Common questions — tap to add</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {QUESTION_TAGS.filter((t) => !savedSet.has(t.toLowerCase())).map((t) => (
          <Button key={t} type="button" variant="outline" className="min-h-12 gap-1 whitespace-normal border-2 text-left text-lg font-semibold" disabled={busy || q.isLoading} onClick={() => save(t, false)}>
            <Plus className="size-4 shrink-0" /> {t}
          </Button>
        ))}
      </div>

      {doctorMode && <DoctorMode questions={questions} onToggle={toggle} onClose={() => setDoctorMode(false)} />}
    </section>
  );
}

function QuestionToggle({ item, onToggle, size }: { item: VisitQuestion; onToggle: () => void; size: "normal" | "large" }) {
  const Icon = item.answered ? CheckSquare : Square;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={item.answered}
      onClick={onToggle}
      className={cn(
        "flex flex-1 items-start gap-3 rounded-xl border-2 text-left font-bold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring",
        size === "large" ? "min-h-20 border-4 p-5 text-3xl leading-snug" : "min-h-14 p-3 text-xl",
        item.answered ? "border-success bg-success/10 text-muted-foreground" : "border-foreground bg-background",
      )}
    >
      <Icon className={cn("shrink-0", size === "large" ? "mt-1 size-9" : "mt-0.5 size-7", item.answered && "text-success")} aria-hidden />
      <span className={cn(item.answered && "line-through")}>{item.question}</span>
    </button>
  );
}

function DoctorMode({ questions, onToggle, onClose }: { questions: VisitQuestion[]; onToggle: (q: VisitQuestion) => void; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const answered = questions.filter((x) => x.answered).length;
  const ordered = [...questions.filter((x) => !x.answered), ...questions.filter((x) => x.answered)];

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="doctor-mode-title" className="fixed inset-0 z-[60] overflow-y-auto bg-background p-5 sm:p-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="doctor-mode-title" className="font-display text-4xl font-bold">My questions for the doctor</h2>
            <p className="mt-2 text-2xl font-bold" aria-live="polite">{answered} of {questions.length} answered</p>
          </div>
          <Button ref={closeRef} type="button" variant="outline" className="min-h-16 shrink-0 gap-2 border-2 text-xl font-bold" onClick={onClose}>
            <X className="size-7" /> Close
          </Button>
        </div>
        <p className="mt-3 text-xl">Tap a question when it has been answered.</p>
        <ul className="mt-5 space-y-3">
          {ordered.map((item) => (
            <li key={item.id} className="flex"><QuestionToggle item={item} onToggle={() => onToggle(item)} size="large" /></li>
          ))}
        </ul>
        {answered === questions.length && questions.length > 0 && (
          <p role="status" className="mt-5 rounded-xl border-4 border-success p-5 text-2xl font-bold">All questions answered.</p>
        )}
        <Button type="button" size="lg" className="mt-6 min-h-16 w-full text-xl font-bold" onClick={onClose}>Close Doctor Mode</Button>
      </div>
    </div>
  );
}
