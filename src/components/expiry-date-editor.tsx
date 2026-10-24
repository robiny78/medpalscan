import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { updateExpiryDate } from "@/lib/cabinet";
import { describeExpiry, formatExpiry, parseExpiry } from "@/lib/expiry-edit";
import { medName, type Medicine } from "@/lib/med-types";

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString("en-GB", { month: "long" }));
const selectClass =
  "min-h-14 w-full rounded-xl border-2 border-foreground/80 bg-card px-3 text-lg font-bold text-card-foreground focus:outline-none focus:ring-4 focus:ring-ring";

export function ExpiryDateEditor({ med }: { med: Medicine & { id: string } }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 16 }, (_, i) => thisYear - 5 + i);
  const name = medName(med);

  function start() {
    const p = parseExpiry(med.expiry_date);
    setYear(p ? String(p.year) : "");
    setMonth(p ? String(p.month) : "");
    setDay(p?.day ? String(p.day) : "");
    setOpen(true);
  }

  const chosen = year && month ? formatExpiry({ year: +year, month: +month, day: day ? +day : null }) : null;
  const daysInMonth = year && month ? new Date(+year, +month, 0).getDate() : 31;

  async function save(value: string | null) {
    setBusy(true);
    try {
      await updateExpiryDate(med.id, value);
      await qc.invalidateQueries({ queryKey: ["medicines"] });
      toast.success(value ? `Expiry date saved: ${describeExpiry(value)}` : "Expiry date cleared");
      setOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!open)
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="text-lg font-bold">Expiry date: {describeExpiry(med.expiry_date)}</span>
        <Button size="lg" variant="outline" className="min-h-12 gap-2 border-2 text-base font-bold" onClick={start}
          aria-label={`Change expiry date for ${name}`}>
          <CalendarClock className="size-5" /> Change expiry date
        </Button>
      </div>
    );

  return (
    <section aria-label={`Change expiry date for ${name}`} className="mt-3 space-y-4 rounded-2xl border-2 border-primary bg-card p-4">
      <h3 className="text-xl font-bold">Change expiry date</h3>
      <p className="text-base text-muted-foreground">Copy the date printed on the pack. If it only shows month and year, leave the day as "Not on label".</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-base font-bold">Day</span>
          <select className={selectClass} value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="">Not on label</option>
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-base font-bold">Month</span>
          <select className={selectClass} value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">Choose month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-base font-bold">Year</span>
          <select className={selectClass} value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Choose year</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </label>
      </div>
      {year && month && !chosen && (
        <p role="alert" className="text-lg font-bold text-destructive">That day does not exist in this month. Please pick another day.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button size="lg" className="min-h-14 gap-2 text-lg font-bold" disabled={!chosen || busy} onClick={() => save(chosen)}>
          <Save className="size-5" /> Save expiry date
        </Button>
        <Button size="lg" variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" disabled={busy} onClick={() => setOpen(false)}>
          <X className="size-5" /> Cancel
        </Button>
        {med.expiry_date && (
          <Button size="lg" variant="outline" className="min-h-14 border-2 text-lg font-bold" disabled={busy}
            onClick={() => confirm("Clear the expiry date? It will show as 'Expiry unknown'.") && save(null)}>
            Clear date
          </Button>
        )}
      </div>
    </section>
  );
}
