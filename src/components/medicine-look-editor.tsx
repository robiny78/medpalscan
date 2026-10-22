import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Eye, ImageUp, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { describeLook, medName, type Medicine } from "@/lib/med-types";
import { PACKAGE_COLOURS, PILL_SHAPES, removeMedicinePhoto, updateMedicineLook, uploadMedicinePhoto } from "@/lib/medicine-look";

function Chips({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <div>
      <p className="mb-2 text-lg font-bold">{label}</p>
      <div role="group" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((o) => (
          <Button key={o} type="button" variant={value === o ? "default" : "outline"} aria-pressed={value === o}
            onClick={() => onChange(value === o ? null : o)}
            className={cn("min-h-12 whitespace-normal border-2 px-2 text-base font-bold",
              value === o ? "hover:bg-primary hover:text-primary-foreground" : "text-foreground")}>
            {o}
          </Button>
        ))}
      </div>
    </div>
  );
}

function PhotoButton({ label, icon, capture, disabled, onFile }: { label: string; icon: React.ReactNode; capture?: boolean; disabled: boolean; onFile: (f: File) => void }) {
  return (
    <label className={cn("relative inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-foreground/80 bg-background px-4 text-lg font-bold focus-within:ring-4 focus-within:ring-ring",
      disabled && "pointer-events-none opacity-50")}>
      {icon} {label}
      <input type="file" aria-label={label} accept={capture ? "image/*" : "image/*,.heic,.heif"}
        {...(capture ? { capture: "environment" as const } : {})} disabled={disabled}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }} />
    </label>
  );
}

export function MedicineLookEditor({ med, userId }: { med: Medicine & { id: string }; userId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [colour, setColour] = useState<string | null>(null);
  const [shape, setShape] = useState<string | null>(null);
  const [imprint, setImprint] = useState("");
  const [busy, setBusy] = useState<"photo" | "save" | null>(null);
  const look = describeLook(med);

  function start() {
    setColour(med.package_colour ?? null);
    setShape(med.pill_shape ?? null);
    setImprint(med.imprint ?? "");
    setOpen(true);
  }

  async function photo(file: File) {
    setBusy("photo");
    try {
      await uploadMedicinePhoto(userId, med.id, file, med.photo_path);
      await qc.invalidateQueries({ queryKey: ["medicines"] });
      toast.success("Photo saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function dropPhoto() {
    if (!med.photo_path || !confirm("Remove this photo?")) return;
    setBusy("photo");
    try {
      await removeMedicinePhoto(med.id, med.photo_path);
      await qc.invalidateQueries({ queryKey: ["medicines"] });
      toast.success("Photo removed");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    try {
      await updateMedicineLook(med.id, { package_colour: colour, pill_shape: shape, imprint });
      await qc.invalidateQueries({ queryKey: ["medicines"] });
      toast.success("Saved how it looks");
      setOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-3 rounded-2xl border-2 border-foreground/60 bg-card p-4" aria-label={`How ${medName(med)} looks`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xl font-bold"><Eye className="size-6 text-primary" /> How it looks</h3>
        {!open && (
          <Button size="lg" variant="outline" className="min-h-12 border-2 text-base font-bold" onClick={start}>
            {look || med.photo_path ? "Change photo or look" : "Add photo and look"}
          </Button>
        )}
      </div>
      {!open && !look && !med.photo_path && (
        <p className="mt-2 text-lg text-muted-foreground">Add a photo, pack colour, shape and markings so you can tell this medicine apart from others.</p>
      )}
      {open && (
        <div className="mt-4 space-y-5">
          <div>
            <p className="mb-2 text-lg font-bold">Photo of the pack or pill</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <PhotoButton label={med.photo_path ? "Take new photo" : "Take a photo"} icon={<Camera className="size-6" />} capture disabled={busy !== null} onFile={photo} />
              <PhotoButton label="Choose a photo" icon={<ImageUp className="size-6" />} disabled={busy !== null} onFile={photo} />
            </div>
            {busy === "photo" && <p className="mt-2 text-lg font-bold" aria-live="polite">Saving photo…</p>}
            {med.photo_path && (
              <Button variant="outline" size="lg" className="mt-2 min-h-12 gap-2 border-2 text-base font-bold" disabled={busy !== null} onClick={dropPhoto}>
                <Trash2 className="size-5" /> Remove photo
              </Button>
            )}
          </div>
          <Chips label="Pack colour" options={PACKAGE_COLOURS} value={colour} onChange={setColour} />
          <Chips label="Pill shape or form" options={PILL_SHAPES} value={shape} onChange={setShape} />
          <label className="block">
            <span className="text-lg font-bold">Letters or numbers printed on the pill or pack (optional)</span>
            <Input value={imprint} maxLength={60} placeholder="e.g. P 500" onChange={(e) => setImprint(e.target.value)}
              className="mt-1 h-14 border-2 text-xl md:text-xl" />
          </label>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" className="min-h-14 gap-2 text-xl font-bold" disabled={busy !== null} onClick={save}>
              <Save className="size-6" /> {busy === "save" ? "Saving…" : "Save how it looks"}
            </Button>
            <Button size="lg" variant="outline" className="min-h-14 border-2 text-xl font-bold" disabled={busy !== null} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
