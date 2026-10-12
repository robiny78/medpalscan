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

async function loadImage(file: File): Promise<{ src: CanvasImageSource; w: number; h: number; done: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() };
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
  return { src: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

async function resizeImage(file: File): Promise<{ base64: string; mediaType: string; preview: string }> {
  const { src, w, h, done } = await loadImage(file);
  const max = 1280;
  const scale = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(src, 0, 0, c.width, c.height);
  done();
  const dataUrl = c.toDataURL("image/jpeg", 0.8);
  c.width = c.height = 0; // free memory on iOS
  const base64 = dataUrl.split(",")[1] ?? "";
  if (base64.length < 100) throw new Error("empty image");
  return { base64, mediaType: "image/jpeg", preview: dataUrl };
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
      setNote((e as Error).message);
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
      toast.error("That photo could not be opened. On iPhone, try taking a new photo, or set Camera › Formats to “Most Compatible”.");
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
        <label
          className={`relative inline-flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-md bg-primary px-6 text-xl font-bold text-primary-foreground focus-within:ring-4 focus-within:ring-ring ${loading ? "pointer-events-none opacity-50" : ""}`}
        >
          <Camera className="size-8" /> Take a photo
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            disabled={loading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              onFile(f);
            }}
          />
        </label>
        <label
          className={`relative inline-flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-md border-2 border-foreground/80 bg-background px-6 text-xl font-bold focus-within:ring-4 focus-within:ring-ring ${loading ? "pointer-events-none opacity-50" : ""}`}
        >
          <ImageUp className="size-8" /> Upload a photo
          <input
            ref={uploadRef}
            type="file"
            accept="image/*,.heic,.heif"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            disabled={loading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              onFile(f);
            }}
          />
        </label>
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
