import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MEDICINE_CATEGORIES, type MedicineCategory } from "@/lib/medicine-categories";

export function MedicineCategoryPicker({ value, onChange, disabled, label = "Medicine category" }: {
  value: MedicineCategory;
  onChange: (value: MedicineCategory) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-lg font-bold">Category</p>
      <Select value={value} disabled={disabled ?? false} onValueChange={(v) => {
        const category = MEDICINE_CATEGORIES.find((c) => c.id === v);
        if (category) onChange(category.id);
      }}>
        <SelectTrigger aria-label={label} className="h-14 border-2 bg-card text-lg font-bold"><SelectValue /></SelectTrigger>
        <SelectContent>
          {MEDICINE_CATEGORIES.map((c) => <SelectItem key={c.id} value={c.id} className="min-h-12 text-lg">{c.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}