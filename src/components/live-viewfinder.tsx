import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Quality = { ok: boolean; msg: string };

/** Checks the centre of the frame for blur (Laplacian variance), glare and darkness. */
function assess(video: HTMLVideoElement, c: HTMLCanvasElement): Quality {
  const W = 160, H = 120;
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx || !video.videoWidth) return { ok: false, msg: "Starting camera…" };
  const vw = video.videoWidth, vh = video.videoHeight;
  ctx.drawImage(video, vw * 0.15, vh * 0.2, vw * 0.7, vh * 0.6, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  let sum = 0, bright = 0;
  for (let i = 0; i < W * H; i++) {
    const l = 0.299 * (d[i * 4] ?? 0) + 0.587 * (d[i * 4 + 1] ?? 0) + 0.114 * (d[i * 4 + 2] ?? 0);
    g[i] = l; sum += l; if (l > 245) bright++;
  }
  const mean = sum / (W * H);
  let lsum = 0, lsq = 0, n = 0;
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const v = 4 * (g[i] ?? 0) - (g[i - 1] ?? 0) - (g[i + 1] ?? 0) - (g[i - W] ?? 0) - (g[i + W] ?? 0);
      lsum += v; lsq += v * v; n++;
    }
  const variance = lsq / n - (lsum / n) ** 2;
  if (mean < 45) return { ok: false, msg: "Too dark — move to better light" };
  if (bright / (W * H) > 0.06) return { ok: false, msg: "Glare — tilt the pack away from the light" };
  if (variance < 70) return { ok: false, msg: "Blurry — hold still or move a little closer" };
  return { ok: true, msg: "Looks clear — tap Capture" };
}

export function LiveViewfinder({ onCapture, onClose }: { onCapture: (f: File) => void; onClose: (failed?: boolean) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [q, setQ] = useState<Quality>({ ok: false, msg: "Starting camera…" });
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let cancelled = false;
    canvasRef.current = document.createElement("canvas");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = videoRef.current;
        if (!v) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        v.srcObject = stream;
        await v.play();
        if (cancelled) return;
        setReady(true);
        timer = window.setInterval(() => videoRef.current && canvasRef.current && setQ(assess(videoRef.current, canvasRef.current)), 400);
      } catch {
        if (!cancelled) setErr("We couldn't open the live camera. Please allow camera access, or use “Take a photo” instead.");
      }
    })();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    setCapturing(true);
    try {
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Camera capture unavailable");
      ctx.drawImage(v, 0, 0);
      c.toBlob((b) => {
        c.width = c.height = 0;
        setCapturing(false);
        if (!b) {
          setErr("The camera could not save this photo. Close the camera and use Take a photo or Upload a photo.");
          return;
        }
        onCapture(new File([b], "scan.jpg", { type: "image/jpeg" }));
      }, "image/jpeg", 0.95);
    } catch {
      c.width = c.height = 0;
      setCapturing(false);
      setErr("The camera could not save this photo. Close the camera and use Take a photo or Upload a photo.");
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Live camera" className="fixed inset-0 z-50 flex flex-col bg-foreground">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} playsInline muted autoPlay className="h-full w-full object-contain" />
        <div className="pointer-events-none absolute inset-x-[15%] inset-y-[20%] rounded-2xl border-4 border-dashed border-background shadow-[0_0_0_9999px_rgb(0_0_0/0.45)]">
          <span className="absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-background px-3 py-1 text-lg font-bold text-foreground">
            Align labels here
          </span>
        </div>
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "absolute inset-x-4 bottom-4 rounded-xl px-4 py-3 text-center text-xl font-bold",
            err ? "bg-destructive text-destructive-foreground" : q.ok ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground",
          )}
        >
          {err ?? q.msg}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 bg-card p-4">
        <Button size="lg" variant="outline" className="min-h-16 gap-2 border-2 text-xl font-bold" onClick={() => onClose(!!err)}>
          <X className="size-7" /> Close
        </Button>
        <Button size="lg" className="min-h-16 gap-2 text-xl font-bold" onClick={capture} disabled={!!err || !ready || capturing}>
          <Camera className="size-7" /> {capturing ? "Capturing…" : "Capture"}
        </Button>
      </div>
    </div>
  );
}
