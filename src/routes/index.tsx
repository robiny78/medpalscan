import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Camera, ImageUp, Search, Loader2, Save, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MedicineCard } from "@/components/medicine-card";
import { scanMedicine } from "@/lib/med.functions";
import type { ScanResult } from "@/lib/med-types";
import { useAuth } from "@/hooks/use-auth";
import { saveMedicine } from "@/lib/cabinet";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MedScan — Scan a medicine" },
      { name: "description", content: "Take a photo of a medicine label or box to see what it is, in plain language." },
      { property: "og:title", content: "MedScan — Scan a medicine" },
      { property: "og:description", content: "Easy medicine identification for older adults." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScanPage,
});

async function resizeImage(file: File): Promise<{ base64: string; mediaType: string; preview: string }> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
  const max = 1600;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const dataUrl = c.toDataURL("image/jpeg", 0.85);
  return { base64: dataUrl.split(",")[1] ?? "", mediaType: "image/jpeg", preview: dataUrl };
}

function ScanPage() {
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ScanResult[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<number[]>([]);
  const { user } = useAuth();

  async function run(input: { imageBase64?: string; mediaType?: string; query?: string }, source: string) {
    setLoading(true);
    setResults([]);
    setNote(null);
    setSaved([]);
    setFailed(false);
    try {
      const r = await scanMedicine({ data: input });
      const found = r.medicines.map((m) => ({ ...m, source }));
      setResults(found);
      setNote(r.note ?? found.find((m) => !m.identified)?.note ?? null);
      if (!found.some((m) => m.identified)) setFailed(true);
    } catch (e) {
      setFailed(true);
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    try {
      const { base64, mediaType, preview } = await resizeImage(f);
      setPreview(preview);
      run({ imageBase64: base64, mediaType }, "scan");
    } catch {
      toast.error("That photo could not be opened. Please try another.");
    }
  }

  async function onSave(i: number) {
    const m = results[i];
    if (!m) return;
    try {
      await saveMedicine(m, m.source ?? "scan");
      setSaved((s) => [...s, i]);
      toast.success("Saved to My Cabinet");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const identified = results.map((m, i) => ({ m, i })).filter((x) => x.m.identified);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-4xl font-bold">Scan a medicine</h1>
        <p className="mt-2 text-xl">Take a clear photo of the label, box, or blister pack — you can fit several medicines in one photo.</p>
      </section>

      <div className="flex gap-3 rounded-xl border-2 border-warning-foreground/40 bg-warning/40 p-4 text-lg">
        <Lightbulb className="size-7 shrink-0" />
        <ul className="list-disc space-y-1 pl-5">
          <li>Use good light and hold the phone steady.</li>
          <li>Show the medicine name and the expiry date.</li>
          <li>Scanning several? Lay them side by side with labels facing up.</li>
          <li>For prescriptions, include the pharmacy label.</li>
        </ul>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Button size="lg" className="min-h-20 gap-3 text-xl font-bold" onClick={() => cameraRef.current?.click()} disabled={loading}>
          <Camera className="size-8" /> Take a photo
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="min-h-20 gap-3 border-2 border-foreground/80 text-xl font-bold"
          onClick={() => uploadRef.current?.click()}
          disabled={loading}
        >
          <ImageUp className="size-8" /> Upload a photo
        </Button>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <input ref={uploadRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </div>

      <form
        className="rounded-2xl border-2 border-foreground/80 bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) {
            setPreview(null);
            run({ query: query.trim() }, "manual");
          }
        }}
      >
        <label htmlFor="q" className="text-xl font-bold">
          Or type the medicine name
        </label>
        <div className="mt-2 flex gap-2">
          <Input
            id="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Amoxicillin"
            className="h-14 border-2 text-xl md:text-xl"
          />
          <Button type="submit" size="lg" className="h-14 gap-2 text-lg font-bold" disabled={loading || !query.trim()}>
            <Search className="size-6" /> Search
          </Button>
        </div>
      </form>

      {preview && <img src={preview} alt="Your photo" className="max-h-64 rounded-xl border-2 border-foreground/40" />}

      {loading && (
        <div className="flex items-center gap-3 rounded-xl bg-muted p-5 text-xl font-bold" role="status">
          <Loader2 className="size-7 animate-spin" /> Reading your medicines… please wait.
        </div>
      )}

      {failed && !loading && (
        <div className="rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-lg">
          <p className="font-bold">We could not clearly identify this medicine.</p>
          {note && <p className="mt-1">{note}</p>}
          <p className="mt-1">Try another photo, or type the name in the box above.</p>
        </div>
      )}

      {!loading && identified.length > 1 && (
        <p className="text-2xl font-bold">We found {identified.length} medicines in your photo</p>
      )}
      {!loading && !failed && note && identified.length > 0 && <p className="rounded-xl bg-muted p-4 text-lg">{note}</p>}

      {!loading &&
        identified.map(({ m, i }) => (
          <MedicineCard
            key={i}
            med={m}
            actions={
              user ? (
                <Button size="lg" className="min-h-12 gap-2 text-base font-bold" onClick={() => onSave(i)} disabled={saved.includes(i)}>
                  <Save className="size-5" /> {saved.includes(i) ? "Saved" : "Save to My Cabinet"}
                </Button>
              ) : (
                <Button asChild size="lg" variant="secondary" className="min-h-12 text-base font-bold">
                  <Link to="/account">Add your email to save</Link>
                </Button>
              )
            }
          />
        ))}
    </div>
  );
}
