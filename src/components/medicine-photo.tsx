import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { medicinePhotoUrl } from "@/lib/medicine-look";

export function MedicinePhoto({ path, name }: { path: string; name: string }) {
  const q = useQuery({ queryKey: ["medicine-photo", path], queryFn: () => medicinePhotoUrl(path), staleTime: 50 * 60 * 1000 });
  if (q.isError)
    return (
      <p className="flex items-center gap-2 rounded-xl bg-muted p-3 text-lg text-muted-foreground">
        <ImageOff className="size-6" /> Photo could not be loaded.
      </p>
    );
  if (!q.data) return <div className="h-56 w-full animate-pulse rounded-xl bg-muted" aria-label="Loading photo" />;
  return (
    <a href={q.data} target="_blank" rel="noopener noreferrer" className="block" aria-label={`Open larger photo of ${name}`}>
      <img src={q.data} alt={`Photo of ${name}`} className="h-56 w-full rounded-xl border-2 border-border bg-muted object-contain" />
    </a>
  );
}
