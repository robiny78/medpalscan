import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertOctagon, Check, Grid3x3, Minus, Pencil, Pill, Plus, Search, Trash2, X } from "lucide-react";
import { InteractionMatrix } from "@/components/interaction-matrix";
import { buildInteractionMatrix } from "@/lib/drug-interactions";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MedicineCard } from "@/components/medicine-card";
import { SlotPicker } from "@/components/slot-picker";
import { useAuth } from "@/hooks/use-auth";
import { deleteMedicine, listMedicines, updateMedicineCategory, updatePillCount, updateSlots } from "@/lib/cabinet";
import { expiryStatus } from "@/lib/med-types";
import { MedicineLookEditor } from "@/components/medicine-look-editor";
import { ExpiryDateEditor } from "@/components/expiry-date-editor";
import { cn } from "@/lib/utils";
import { MedicineCategoryPicker } from "@/components/medicine-category-picker";
import { filterMedicines, MEDICINE_CATEGORIES, medicineCategory, type CategoryFilter } from "@/lib/medicine-categories";
import { medName } from "@/lib/med-types";
import { ConditionCautions } from "@/components/condition-cautions";
import { useConditionProfile } from "@/hooks/use-condition-profile";

type CabinetView = "interactions";

export const Route = createFileRoute("/cabinet")({
  validateSearch: (search: Record<string, unknown>): { view?: CabinetView } =>
    search["view"] === "interactions" ? { view: "interactions" } : {},
  head: () => ({
    meta: [
      { title: "MedPalScan — My Cabinet & Interactions" },
      { name: "description", content: "See your saved medicines, which ones have expired, and a chart of medicine combinations to check." },
      { property: "og:title", content: "MedPalScan — My Cabinet & Interactions" },
      { property: "og:description", content: "Your saved medicines with expiry status and a drug-to-drug interaction chart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CabinetPage,
});

function ViewSwitch({ view, flagged }: { view?: CabinetView | undefined; flagged: number }) {
  const tab = (active: boolean) => cn("inline-flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-lg border-2 border-foreground/80 px-2 text-center text-lg font-bold leading-tight", active ? "bg-primary text-primary-foreground" : "bg-background");
  return (
    <nav aria-label="Cabinet sections" className="grid grid-cols-2 gap-2">
      <Link to="/cabinet" search={{}} aria-current={!view ? "page" : undefined} className={tab(!view)}>
        <Pill className="size-5 shrink-0" aria-hidden /> My medicines
      </Link>
      <Link to="/cabinet" search={{ view: "interactions" }} aria-current={view === "interactions" ? "page" : undefined} className={tab(view === "interactions")}>
        <Grid3x3 className="size-5 shrink-0" aria-hidden /> Interactions
        {flagged > 0 && (
          <span className="rounded-full bg-destructive px-2 text-base text-destructive-foreground" aria-label={`${flagged} to check`}>{flagged}</span>
        )}
      </Link>
    </nav>
  );
}

const FILTERS = ["all", "valid", "expired"] as const;

function PillCounter({ id, count }: { id: string; count: number | null }) {
  const qc = useQueryClient();
  const [n, setN] = useState<number | null>(count);

  async function change(delta: number) {
    const next = Math.max(0, (n ?? 0) + delta);
    setN(next);
    try {
      await updatePillCount(id, next);
      qc.invalidateQueries({ queryKey: ["medicines"] });
    } catch (e) {
      toast.error((e as Error).message);
      setN(count);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <span className="text-lg font-bold">Pills left:</span>
      <Button size="lg" variant="outline" className="min-h-12 min-w-14 border-2" aria-label="One pill fewer" onClick={() => change(-1)}>
        <Minus className="size-6" />
      </Button>
      <span className="min-w-12 text-center text-2xl font-bold" aria-live="polite">
        {n === null ? "—" : n}
      </span>
      <Button size="lg" variant="outline" className="min-h-12 min-w-14 border-2" aria-label="One pill more" onClick={() => change(1)}>
        <Plus className="size-6" />
      </Button>
      <span className="text-base text-muted-foreground">Tap − or + after taking pills, so we can warn you when supply is low.</span>
    </div>
  );
}

function CabinetPage() {
  const { view } = Route.useSearch();
  const { user, loading } = useAuth();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [categorySaving, setCategorySaving] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["medicines", user?.id], queryFn: listMedicines, enabled: !!user });
  const profile = useConditionProfile(user?.id);
  // Always the whole cabinet: search and filters never narrow safety checks.
  const matrix = useMemo(() => buildInteractionMatrix(q.data ?? []), [q.data]);
  const flagged = matrix.pairs.length;

  if (loading) return <p className="text-xl">Loading…</p>;
  if (!user)
    return (
      <div className="space-y-4">
        <h1 className="font-display text-4xl font-bold">My Cabinet</h1>
        <p className="text-xl">Add your email to keep a list of your medicines and past scans.</p>
        <Button asChild size="lg" className="min-h-14 text-xl font-bold">
          <Link to="/account">Add my email</Link>
        </Button>
      </div>
    );

  if (view === "interactions")
    return (
      <div className="space-y-5">
        <section>
          <h1 className="font-display text-4xl font-bold">Medicine combinations</h1>
          <p className="mt-2 text-xl">Every medicine in your Cabinet checked against every other one, including TCM and Western.</p>
        </section>
        <ViewSwitch view={view} flagged={flagged} />
        {q.isLoading && <p className="text-xl">Loading your medicines…</p>}
        {q.error && <p className="text-xl text-destructive">{(q.error as Error).message}</p>}
        {q.data && <InteractionMatrix meds={q.data} />}
      </div>
    );

  const term = search.trim().toLowerCase();
  const searched = (q.data ?? []).filter((m) => !term || [m.brand_name, m.generic_name, m.treats, m.package_colour, m.pill_shape, m.imprint, ...(m.active_ingredients ?? [])]
    .some((v) => v?.toLowerCase().includes(term)));
  const items = filterMedicines(searched, categoryFilter, filter);
  const categoryItems = filterMedicines(searched, categoryFilter, "all");
  const counts = {
    all: categoryItems.length,
    valid: categoryItems.filter((m) => expiryStatus(m.expiry_date) === "valid").length,
    expired: categoryItems.filter((m) => expiryStatus(m.expiry_date) === "expired").length,
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold">My Cabinet</h1>
      <ViewSwitch view={view} flagged={flagged} />
      {flagged > 0 && (
        <Link to="/cabinet" search={{ view: "interactions" }}
          className={cn("flex items-center gap-3 rounded-xl border-2 p-4 text-lg font-bold",
            matrix.counts.serious || matrix.counts.same ? "border-destructive bg-destructive/10 text-destructive" : "border-warning-foreground/60 bg-warning/30 text-warning-foreground")}>
          <AlertOctagon className="size-7 shrink-0" aria-hidden />
          <span>{flagged} medicine combination{flagged === 1 ? "" : "s"} to check. Tap to see the chart.</span>
        </Link>
      )}
      <ConditionCautions meds={q.data ?? []} conditions={profile.data?.conditions ?? []} />
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-muted-foreground" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, ingredient, use, colour or markings" aria-label="Search my medicines"
          className="min-h-14 w-full rounded-xl border-2 border-foreground/80 bg-card pl-12 pr-4 text-lg text-card-foreground" />
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-bold">Medicine category</h2>
        <div role="group" aria-label="Filter by medicine category" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[{ id: "all" as const, label: "All types" }, ...MEDICINE_CATEGORIES].map((c) => (
            <Button key={c.id} variant={categoryFilter === c.id ? "default" : "outline"}
              aria-pressed={categoryFilter === c.id} onClick={() => setCategoryFilter(c.id)}
              className={cn("min-h-14 whitespace-normal border-2 px-2 text-base font-bold",
                categoryFilter === c.id ? "hover:bg-primary hover:text-primary-foreground" : "text-foreground")}>
              {c.label} ({filterMedicines(searched, c.id, filter).length})
            </Button>
          ))}
        </div>
      </div>
      <div role="tablist" className="grid grid-cols-3 gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f}
            variant="outline"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "min-h-14 rounded-xl border-2 border-foreground/80 text-lg font-bold capitalize",
              filter === f ? "bg-foreground text-background hover:bg-foreground hover:text-background" : "bg-card text-card-foreground",
            )}
          >
            {f} ({counts[f]})
          </Button>
        ))}
      </div>
      {q.isLoading && <p className="text-xl">Loading your medicines…</p>}
      {q.error && <p className="text-xl text-destructive">{(q.error as Error).message}</p>}
      {q.data && items.length === 0 && (
        <p className="rounded-xl bg-muted p-5 text-xl">
          {q.data.length ? "No medicines match these filters." : "Nothing here yet."}{" "}
          <Link to="/" className="font-bold text-primary underline">
            Scan a medicine
          </Link>
        </p>
      )}
      <div className="space-y-5">
        {items.map((m) => (
          <div key={m.id}>
            <p className="mb-1 text-base text-muted-foreground">
              {m.source === "manual" ? "Typed in" : "Scanned"}{m.created_at ? ` on ${new Date(m.created_at).toLocaleDateString()}` : ""}
            </p>
            <MedicineCard
              med={m}
              actions={
                <Button
                  size="lg"
                  className="min-h-12 gap-2 text-base font-bold"
                  aria-expanded={editing === m.id}
                  onClick={() => setEditing(editing === m.id ? null : (m.id ?? null))}
                >
                  {editing === m.id ? <X className="size-5" /> : <Pencil className="size-5" />}
                  {editing === m.id ? "Close editing" : "Edit details"}
                </Button>
              }
            />
            {m.id && editing === m.id && (
              <section aria-label={`Edit ${medName(m)}`} className="mt-2 space-y-4 rounded-2xl border-2 border-primary bg-card p-4">
                <div>
                  <p className="mb-2 text-lg font-bold">Today's schedule</p>
                  <SlotPicker value={m.time_slots ?? []} onChange={async (slots) => {
                    if (!m.id) return;
                    try {
                      await updateSlots(m.id, slots);
                      qc.invalidateQueries({ queryKey: ["medicines"] });
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }} />
                </div>
                <PillCounter id={m.id} count={m.pill_count ?? null} />
                <ExpiryDateEditor key={`${m.id}-${m.expiry_date ?? ""}`} med={{ ...m, id: m.id }} />
                <MedicineCategoryPicker value={medicineCategory(m)} disabled={categorySaving !== null}
                  label={`Category for ${medName(m)}`} onChange={async (category) => {
                    if (!m.id) return;
                    setCategorySaving(m.id);
                    try {
                      await updateMedicineCategory(m.id, category);
                      await qc.invalidateQueries({ queryKey: ["medicines"] });
                      toast.success("Medicine category saved");
                    } catch (e) {
                      toast.error((e as Error).message);
                    } finally {
                      setCategorySaving(null);
                    }
                  }} />
                <MedicineLookEditor med={{ ...m, id: m.id }} userId={user.id} />
                <div className="flex flex-wrap gap-2 border-t-2 border-border pt-4">
                  <Button size="lg" className="min-h-12 gap-2 text-base font-bold" onClick={() => setEditing(null)}>
                    <Check className="size-5" /> Done
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="min-h-12 gap-2 border-2 border-destructive text-base font-bold text-destructive"
                    onClick={async () => {
                      if (!m.id) return;
                      if (!confirm("Remove this medicine from your cabinet?")) return;
                      try {
                        await deleteMedicine(m.id, m.photo_path);
                        setEditing(null);
                        qc.invalidateQueries({ queryKey: ["medicines"] });
                      } catch (e) {
                        toast.error((e as Error).message);
                      }
                    }}
                  >
                    <Trash2 className="size-5" /> Remove medicine
                  </Button>
                </div>
              </section>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
