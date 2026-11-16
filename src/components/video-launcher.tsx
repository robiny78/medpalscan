import { useState } from "react";
import { ExternalLink, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createWhatsAppLink } from "@/lib/video-launcher";

export function VideoLauncher() {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  function openWhatsApp(e: React.FormEvent) {
    e.preventDefault();
    try {
      const url = createWhatsAppLink(phone);
      setError(null);
      // No async work before opening: preserve the explicit mobile tap.
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check the phone number and try again.");
    }
  }

  return (
    <section aria-labelledby="video-title" className="space-y-4 border-t-2 border-foreground/40 py-5">
      <h2 id="video-title" className="flex items-center gap-3 text-2xl font-bold"><Video className="size-7 shrink-0" aria-hidden /> WhatsApp video call</h2>
      <p className="text-lg">Open the chat, then tap WhatsApp’s video-camera button. Both people need WhatsApp; the call does not start automatically.</p>
      <form onSubmit={openWhatsApp} className="space-y-3">
        <label htmlFor="whatsapp-phone" className="block text-lg font-bold">Their WhatsApp number (with country code)</label>
        <Input id="whatsapp-phone" type="tel" inputMode="tel" required maxLength={30} autoComplete="off" value={phone} onChange={(e) => { setPhone(e.target.value); setError(null); }} aria-invalid={!!error} aria-describedby={error ? "whatsapp-error" : undefined} placeholder="+65 …" className="h-14 border-2 text-lg md:text-lg" />
        <Button type="submit" size="lg" className="min-h-14 max-w-full gap-2 whitespace-normal text-lg font-bold"><ExternalLink className="size-5 shrink-0" aria-hidden /> Open WhatsApp chat</Button>
      </form>
      <p className="text-base text-muted-foreground">The number is not saved here. No medical records are sent. WhatsApp calls are separate from caregiver access and use an internet connection.</p>
      {error && <p id="whatsapp-error" role="alert" className="text-lg font-semibold text-destructive">{error}</p>}
    </section>
  );
}