import { useMemo, useState } from "react";
import { AlertOctagon, CopyPlus, Minus, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak-button";
import {
  buildInteractionMatrix, FLAG_LABEL, INTERACTION_ADVICE, newItemInteractions,
  type FlaggedPair, type PairFlag, type PairFlagKind,
} from "@/lib/drug-interactions";
import { expiryStatus, medName, type Medicine } from "@/lib/med-types";
import { cn } from "@/lib/utils";

const KIND_STYLE: Record<PairFlagKind | "none", string> = {
  serious: "bg-destructive text-destructive-foreground border-destructive",
  same: "bg-destructive/15 text-destructive border-destructive",
  caution: "bg-warning text-warning-foreground border-warning-foreground/60",
  none: "bg-muted text-muted-foreground border-foreground/20",
};

function KindIcon({ kind, className }: { kind: PairFlagKind | "none"; className?: string }) {
  const Icon = kind === "serious" ? AlertOctagon : kind === "same" ? CopyPlus : kind === "caution" ? TriangleAlert : Minus;
  return <Icon className={cn("size-6 shrink-0", className)} aria-hidden />;
}

function KindBadge({ kind }: { kind: PairFlagKind }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border-2 px-2 py-0.5 text-sm font-bold uppercase", KIND_STYLE[kind])}>
      <KindIcon kind={kind} className="size-4" /> {FLAG_LABEL[kind]}
    </span>
  );
}

function flagLine(a: Medicine, b: Medicine, f: PairFlag) {
  if (f.kind === "same") return f.message;
  return `${medName(a)} (${f.aIngredients.join(", ")}) with ${medName(b)} (${f.bIngredients.join(", ")}): ${f.message}`;
}

function pairSpeech(p: { a: Medicine; b: Medicine; flags: PairFlag[] }) {
  return `${medName(p.a)} and ${medName(p.b)}. ${p.flags.map((f) => `${FLAG_LABEL[f.kind]}. ${flagLine(p.a, p.b, f)}`).join(" ")} ${INTERACTION_ADVICE}`;
}

function PairCard({ pair, selected }: { pair: FlaggedPair; selected: boolean }) {
  return (
    <li
      id={`pair-${pair.aIndex}-${pair.bIndex}`}
      className={cn("space-y-2 rounded-xl border-2 bg-card p-4 text-lg text-card-foreground",
        pair.worst === "caution" ? "border-warning-foreground/60" : "border-destructive",
        selected && "ring-4 ring-primary ring-offset-2")}
    >
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge kind={pair.worst} />
        <p className="text-xl font-bold">
          {pair.aIndex + 1}. {medName(pair.a)} <span aria-hidden>+</span><span className="sr-only">and</span> {pair.bIndex + 1}. {medName(pair.b)}
        </p>
      </div>
      <ul className="list-disc space-y-1 pl-6">
        {pair.flags.map((f) => <li key={f.ruleId}>{flagLine(pair.a, pair.b, f)}</li>)}
      </ul>
      <p className="text-base font-bold">{INTERACTION_ADVICE}</p>
      <SpeakButton text={pairSpeech(pair)} label="Read this warning aloud" />
    </li>
  );
}

/** Grid of every cabinet medicine checked against every other, with the flagged pairs explained below. */
export function InteractionMatrix({ meds }: { meds: Medicine[] }) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const matrix = useMemo(() => buildInteractionMatrix(meds), [meds]);

  if (meds.length < 2)
    return (
      <p className="rounded-xl bg-muted p-5 text-xl">
        Add at least two medicines to your Cabinet and we will check every pair for combinations to watch out for.
      </p>
    );

  const flaggedIdx = new Set(matrix.pairs.flatMap((p) => [p.aIndex, p.bIndex]));
  const shown = matrix.meds.map((m, i) => ({ m, i })).filter(({ i }) => !onlyFlagged || flaggedIdx.has(i));

  function openPair(i: number, j: number) {
    const [a, b] = i < j ? [i, j] : [j, i];
    const id = `pair-${a}-${b}`;
    setSelected(id);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  const total = matrix.pairs.length;
  const pairCount = (meds.length * (meds.length - 1)) / 2;

  return (
    <div className="space-y-5">
      <section
        role={matrix.counts.serious || matrix.counts.same ? "alert" : "status"}
        className={cn("rounded-xl border-2 p-4 text-lg",
          total ? (matrix.counts.serious || matrix.counts.same ? "border-destructive bg-destructive/10" : "border-warning-foreground/60 bg-warning/30") : "border-success bg-success/10")}
      >
        <p className="flex items-center gap-2 text-xl font-bold">
          {total ? <AlertOctagon className="size-7 shrink-0 text-destructive" aria-hidden /> : <ShieldCheck className="size-7 shrink-0 text-success" aria-hidden />}
          {total
            ? `${total} combination${total === 1 ? "" : "s"} to check`
            : "No combinations flagged in our list"}
        </p>
        <p className="mt-1">
          We checked {pairCount} pair{pairCount === 1 ? "" : "s"} from your {meds.length} medicines.
          {total ? ` ${matrix.counts.serious} serious, ${matrix.counts.same} double dose, ${matrix.counts.caution} caution.` : ""}
        </p>
        {!total && <p className="mt-1">Our list does not cover every medicine or herb, so still ask your pharmacist when you add something new.</p>}
      </section>

      <section aria-labelledby="matrix-legend" className="space-y-2">
        <h2 id="matrix-legend" className="text-lg font-bold">What the boxes mean</h2>
        <ul className="grid grid-cols-2 gap-2 text-base sm:grid-cols-4">
          {(["serious", "same", "caution", "none"] as const).map((k) => (
            <li key={k} className={cn("flex min-h-12 items-center gap-2 rounded-lg border-2 px-3 font-bold", KIND_STYLE[k])}>
              <KindIcon kind={k} /> {k === "none" ? "Nothing flagged" : FLAG_LABEL[k]}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="matrix-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="matrix-title" className="text-2xl font-bold">Combination chart</h2>
          {total > 0 && (
            <Button variant="outline" aria-pressed={onlyFlagged} onClick={() => setOnlyFlagged((v) => !v)}
              className={cn("min-h-12 border-2 text-base font-bold", onlyFlagged && "bg-foreground text-background hover:bg-foreground hover:text-background")}>
              {onlyFlagged ? "Show all medicines" : "Only medicines with warnings"}
            </Button>
          )}
        </div>
        <p className="text-base text-muted-foreground">Find a medicine's row, then look across. Tap a coloured box to read why.</p>
        <ol className="grid gap-1 text-lg sm:grid-cols-2">
          {shown.map(({ m, i }) => (
            <li key={m.id ?? i} className="flex gap-2">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">{i + 1}</span>
              <span className="font-bold">{medName(m)}{expiryStatus(m.expiry_date) === "expired" && <span className="font-normal text-destructive"> (expired)</span>}</span>
            </li>
          ))}
        </ol>
        <div className="overflow-x-auto rounded-xl border-2 border-foreground/80 bg-card">
          <table className="border-separate border-spacing-1 p-1">
            <caption className="sr-only">Medicine combination chart. Each box shows the warning for the row medicine with the column medicine.</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-card"><span className="sr-only">Medicine</span></th>
                {shown.map(({ m, i }) => (
                  <th key={i} scope="col" className="h-10 min-w-12 text-center text-lg font-bold">
                    <abbr title={medName(m)} className="no-underline">{i + 1}</abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(({ m: row, i }) => (
                <tr key={i}>
                  <th scope="row" className="sticky left-0 z-10 w-36 max-w-36 bg-card pr-2 text-left text-base font-bold">
                    <span className="flex items-center gap-1">
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">{i + 1}</span>
                      <span className="line-clamp-2 min-w-0 leading-tight">{medName(row)}</span>
                    </span>
                  </th>
                  {shown.map(({ m: col, i: j }) => {
                    if (i === j) return <td key={j} aria-label="Same medicine" className="size-12 rounded-md bg-foreground/15" />;
                    const flags = matrix.cells[i]![j]!;
                    const kind = flags[0]?.kind ?? "none";
                    const label = `${medName(row)} with ${medName(col)}: ${kind === "none" ? "nothing flagged" : FLAG_LABEL[kind]}`;
                    return (
                      <td key={j} className="p-0">
                        {kind === "none" ? (
                          <span role="img" aria-label={label} className={cn("flex size-12 items-center justify-center rounded-md border-2", KIND_STYLE.none)}>
                            <KindIcon kind="none" className="size-5" />
                          </span>
                        ) : (
                          <button type="button" aria-label={`${label}. Tap to read why.`} onClick={() => openPair(i, j)}
                            className={cn("flex size-12 items-center justify-center rounded-md border-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary", KIND_STYLE[kind])}>
                            <KindIcon kind={kind} />
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {total > 0 && (
        <section aria-labelledby="pairs-title" className="space-y-3">
          <h2 id="pairs-title" className="text-2xl font-bold">Combinations to check</h2>
          <ol className="space-y-3">
            {matrix.pairs.map((p) => (
              <PairCard key={`${p.aIndex}-${p.bIndex}`} pair={p} selected={selected === `pair-${p.aIndex}-${p.bIndex}`} />
            ))}
          </ol>
          <SpeakButton text={matrix.pairs.map(pairSpeech).join(" ")} label="Read all warnings aloud" />
        </section>
      )}

      <p className="rounded-xl bg-muted p-4 text-base">
        Checked from the ingredients saved for each medicine, using a short list of well-known combinations, including some herbs
        like ginkgo, danshen and licorice root. It may not catch every risk, and a box with nothing flagged does not mean the pair is safe.
      </p>
    </div>
  );
}

/** Warning shown on the Scan page when new medicines combine badly with each other or with the Cabinet. */
export function NewItemInteractionAlert({ newMeds, cabinet }: { newMeds: Medicine[]; cabinet: Medicine[] }) {
  const found = useMemo(() => newItemInteractions(newMeds, cabinet), [newMeds, cabinet]);
  if (!found.length) return null;
  const serious = found.some((f) => f.flags[0]!.kind === "serious");
  const speech = found.map((f) => pairSpeech({ a: f.newMed, b: f.other, flags: f.flags })).join(" ");
  return (
    <div role="alert" className={cn("space-y-3 rounded-xl border-2 p-4 text-lg", serious ? "border-destructive bg-destructive/10" : "border-warning-foreground/60 bg-warning/30")}>
      <p className="flex items-center gap-2 text-xl font-bold">
        <AlertOctagon className={cn("size-7 shrink-0", serious && "text-destructive")} aria-hidden /> Combination warning before you save
      </p>
      <ul className="space-y-3">
        {found.map((f) => (
          <li key={`${medName(f.newMed)}-${medName(f.other)}-${f.flags[0]!.ruleId}`} className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <KindBadge kind={f.flags[0]!.kind} />
              <b>{medName(f.newMed)} + {medName(f.other)}{f.other.id ? " (in your Cabinet)" : ""}</b>
            </div>
            {f.flags.map((fl) => <p key={fl.ruleId}>{flagLine(f.newMed, f.other, fl)}</p>)}
          </li>
        ))}
      </ul>
      <p className="text-base font-bold">{INTERACTION_ADVICE}</p>
      <SpeakButton text={speech} label="Read combination warnings aloud" />
    </div>
  );
}
