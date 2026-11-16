import { useEffect, useState } from "react";
import { ContactRound, ExternalLink, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createWhatsAppLink } from "@/lib/video-launcher";
import { contactPhoneNumbers, getPhoneContacts } from "@/lib/phone-contacts";

export function VideoLauncher() {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [canPick, setCanPick] = useState(false);
  const [picking, setPicking] = useState(false);
  const [numbers, setNumbers] = useState<string[]>([]);

  useEffect(() => { setCanPick(!!getPhoneContacts()); }, []);

  async function chooseContact() {
    const contacts = getPhoneContacts();
    if (!contacts) { setCanPick(false); return; }
    setPicking(true);
    setError(null);
    try {
      // Call directly from the tap, before any await, to preserve user activation.
      const selected = await contacts.select(["tel"], { multiple: false });
      if (!selected.length) return;
      const phones = contactPhoneNumbers(selected);
      setNumbers(phones);
      if (!phones.length) {
        setError("This contact has no phone number. Choose another contact or enter a number.");
        return;
      }
      setPhone(phones[0] ?? "");
    } catch (err) {
      if (!(typeof err === "object" && err !== null && "name" in err && err.name === "AbortError")) {
        setError("Contacts could not be opened. Try again, enter a number, or open WhatsApp directly.");
      }
    } finally { setPicking(false); }
  }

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
      <div className="space-y-3">
        {canPick ? (
          <Button type="button" size="lg" variant="outline" disabled={picking} onClick={() => { void chooseContact(); }} className="min-h-14 max-w-full gap-2 whitespace-normal border-2 text-lg font-bold">
            <ContactRound className="size-6 shrink-0" aria-hidden /> {picking ? "Opening contacts…" : "Choose from phone contacts"}
          </Button>
        ) : (
          <>
            <p className="text-lg">Phone contacts aren’t available in this browser. On iPhone, choose the person inside WhatsApp or enter their number below.</p>
            <Button type="button" size="lg" variant="outline" onClick={() => { window.location.href = "whatsapp://"; }} className="min-h-14 max-w-full gap-2 whitespace-normal border-2 text-lg font-bold"><ContactRound className="size-6 shrink-0" aria-hidden /> Open WhatsApp</Button>
            <p className="text-base text-muted-foreground">If WhatsApp doesn’t open, open it from your phone’s home screen.</p>
          </>
        )}
        {numbers.length > 1 && <fieldset className="space-y-2">
          <legend className="text-lg font-bold">Choose their WhatsApp number</legend>
          {numbers.map((number) => <label key={number} className="flex min-h-14 items-center gap-3 break-all text-lg"><input type="radio" name="contact-phone" value={number} checked={phone === number} onChange={() => { setPhone(number); setError(null); }} className="size-6 shrink-0 accent-primary" />{number}</label>)}
        </fieldset>}
      </div>
      <form onSubmit={openWhatsApp} className="space-y-3">
        <label htmlFor="whatsapp-phone" className="block text-lg font-bold">Their WhatsApp number (with country code)</label>
        <Input id="whatsapp-phone" type="tel" inputMode="tel" required maxLength={30} autoComplete="off" value={phone} onChange={(e) => { setPhone(e.target.value); setError(null); }} aria-invalid={!!error} aria-describedby={error ? "whatsapp-error" : undefined} placeholder="+65 …" className="h-14 border-2 text-lg md:text-lg" />
        <Button type="submit" size="lg" className="min-h-14 max-w-full gap-2 whitespace-normal text-lg font-bold"><ExternalLink className="size-5 shrink-0" aria-hidden /> Open WhatsApp chat</Button>
      </form>
      <p className="text-base text-muted-foreground">Only the contact’s selected phone numbers are used, and they are not saved here. Check the country code before opening the chat. No medical records are sent. WhatsApp calls are separate from caregiver access and use an internet connection.</p>
      {error && <p id="whatsapp-error" role="alert" className="text-lg font-semibold text-destructive">{error}</p>}
    </section>
  );
}