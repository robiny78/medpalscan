import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MedicineCard } from "@/components/medicine-card";
import { SlotPicker } from "@/components/slot-picker";
import { useAuth } from "@/hooks/use-auth";
import { listMedicines, updatePillCount, updateSlots } from "@/lib/cabinet";
import { expiryStatus } from "@/lib/med-types";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cabinet")({
  head: () => ({
    meta: [
      { title: "MedPalScan — My Cabinet" },
      { name: "description", content: "See your saved medicines and which ones have expired." },
      { property: "og:title", content: "MedPalScan — My Cabinet" },
      { property: "og:description", content: "Your saved medicines, with clear expiry status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CabinetPage,
});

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
  const { user, loading } = useAuth();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["medicines", user?.id], queryFn: listMedicines, enabled: !!user });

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

  const items = (q.data ?? []).filter((m) => filter === "all" || expiryStatus(m.expiry_date) === filter);
  const counts = {
    all: q.data?.length ?? 0,
    valid: q.data?.filter((m) => expiryStatus(m.expiry_date) === "valid").length ?? 0,
    expired: q.data?.filter((m) => expiryStatus(m.expiry_date) === "expired").length ?? 0,
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold">My Cabinet</h1>
      <div role="tablist" className="grid grid-cols-3 gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "min-h-14 rounded-xl border-2 border-foreground/80 text-lg font-bold capitalize",
              filter === f ? "bg-foreground text-background" : "bg-card",
            )}
          >
            {f} ({counts[f]})
          </button>
        ))}
      </div>
      {q.isLoading && <p className="text-xl">Loading your medicines…</p>}
      {q.error && <p className="text-xl text-destructive">{(q.error as Error).message}</p>}
      {q.data && items.length === 0 && (
        <p className="rounded-xl bg-muted p-5 text-xl">
          Nothing here yet.{" "}
          <Link to="/" className="font-bold text-primary underline">
            Scan a medicine
          </Link>
        </p>
      )}
      <div className="space-y-5">
        {items.map((m) => (
          <div key={m.id}>
            <p className="mb-1 text-base text-muted-foreground">
              {m.source === "manual" ? "Typed in" : "Scanned"} on {new Date(m.created_at!).toLocaleDateString()}
            </p>
            <MedicineCard
              med={m}
              actions={
                <Button
                  size="lg"
                  variant="outline"
                  className="min-h-12 gap-2 border-2 text-base font-bold"
                  onClick={async () => {
                    if (!confirm("Remove this medicine from your cabinet?")) return;
                    const { error } = await supabase.from("medicines").delete().eq("id", m.id!);
                    if (error) toast.error(error.message);
                    else qc.invalidateQueries({ queryKey: ["medicines"] });
                  }}
                >
                  <Trash2 className="size-5" /> Remove
                </Button>
              }
            />
            <PillCounter id={m.id!} count={m.pill_count ?? null} />
            {m.id && (
              <div className="mt-3">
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
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
