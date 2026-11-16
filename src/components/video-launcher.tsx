import { useState } from "react";
import { Copy, ExternalLink, Share2, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createVideoLink, validateVideoLink, videoInvite } from "@/lib/video-launcher";

export function VideoLauncher() {
  const [link, setLink] = useState("");
  const [invitedLink, setInvitedLink] = useState("");
  const [error, setError] = useState<string | null>(null);

  function openCall(url: string) {
    // Synchronous navigation preserves mobile browser tap activation.
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    // Browsers may return null with noopener even when the new tab opened.
    void opened;
  }

  function start() {
    const url = createVideoLink();
    setLink(url);
    setError(null);
    openCall(url);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Call link copied.");
    } catch {
      setError("Could not copy. Select the call link below to copy it instead.");
    }
  }

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Video call", text: videoInvite(link) });
      } else {
        await copy();
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("Could not share. Use Copy call link instead.");
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    try {
      const url = validateVideoLink(invitedLink);
      setError(null);
      openCall(url);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <section aria-labelledby="video-title" className="space-y-4 border-t-2 border-foreground/40 py-5">
      <h2 id="video-title" className="flex items-center gap-3 text-2xl font-bold"><Video className="size-7 shrink-0" aria-hidden /> Video call</h2>
      <p className="text-lg">External service: Jitsi Meet. The person starting a room may need to sign in to Jitsi. Both people choose whether to allow their camera and microphone.</p>
      <p className="text-base text-muted-foreground">Only send the link to someone you trust: anyone with it may join. Caregiver access and its revocation do not control this external call. No medical records are attached to the invitation.</p>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" className="min-h-14 gap-2 whitespace-normal text-lg font-bold" onClick={start}>
          <Video className="size-6 shrink-0" aria-hidden /> {link ? "Start a new video call" : "Start video call"}
        </Button>
        {link && <Button asChild variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold"><a href={link} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-5" aria-hidden /> Reopen call</a></Button>}
      </div>
      {link && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Send call link</Button>
            <Button variant="outline" className="min-h-14 gap-2 border-2 text-lg font-bold" onClick={() => void copy()}><Copy className="size-5" aria-hidden /> Copy call link</Button>
          </div>
          <label htmlFor="current-call-link" className="block text-lg font-bold">Your call link</label>
          <Input id="current-call-link" value={link} readOnly onFocus={(e) => e.currentTarget.select()} className="h-14 border-2 text-base" />
        </div>
      )}
      <details className="border-t border-border pt-3">
        <summary className="min-h-12 cursor-pointer text-lg font-bold">Join a call someone sent you</summary>
        <form onSubmit={join} className="mt-2 space-y-3">
          <label htmlFor="invited-call-link" className="block text-lg font-bold">Jitsi call link</label>
          <Input id="invited-call-link" type="url" required value={invitedLink} onChange={(e) => setInvitedLink(e.target.value)} placeholder="https://meet.jit.si/…" autoCapitalize="none" autoComplete="off" className="h-14 border-2 text-lg md:text-lg" />
          <Button type="submit" className="min-h-14 gap-2 text-lg font-bold"><ExternalLink className="size-5" aria-hidden /> Join video call</Button>
        </form>
      </details>
      {error && <p role="alert" className="text-lg font-semibold text-destructive">{error}</p>}
    </section>
  );
}