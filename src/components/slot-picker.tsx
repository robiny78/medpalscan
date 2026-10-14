import { SLOTS } from "@/lib/med-types";
import { cn } from "@/lib/utils";

export function SlotPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div role="group" aria-label="When to take" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {SLOTS.map((s) => {
        const on = value.includes(s.id);
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== s.id) : [...value, s.id])}
            className={cn(
              "min-h-14 rounded-xl border-2 border-foreground/80 px-2 text-lg font-bold",
              on ? "bg-primary text-primary-foreground" : "bg-card",
            )}
          >
            <span aria-hidden>{s.emoji}</span> {s.label}
          </button>
        );
      })}
    </div>
  );
}
