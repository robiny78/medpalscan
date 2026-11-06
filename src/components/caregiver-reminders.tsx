import { useState } from "react";
import { Bell, CalendarPlus, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SLOTS } from "@/lib/med-types";
import type { CaregiverView } from "@/lib/caregiver";
import { DEFAULT_REMINDERS, type ReminderSettings } from "@/lib/calendar-reminders";
import { createCaregiverCalendar } from "@/lib/caregiver-calendar";

export function CaregiverReminders({ view, shareId }: { view: CaregiverView; shareId: string }) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<ReminderSettings>({ ...DEFAULT_REMINDERS, enabled_slots: [...DEFAULT_REMINDERS.enabled_slots] });
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState(false);
  if (!view.sections.includes("medicines") || !view.medicines) return null;
  const availableSlots = SLOTS.filter((slot) => view.medicines?.some((m) => m.time_slots.includes(slot.id)));

  async function exportCalendar(share: boolean) {
    setBusy(true);
    try {
      const calendar = createCaregiverCalendar(view, shareId, settings);
      if (!calendar.count) { toast.error("No unexpired scheduled medicines at the selected alert times."); return; }
      const file = new File([calendar.text], "MedPalScan-caregiver-reminders.ics", { type: "text/calendar;charset=utf-8" });
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "MedPalScan caregiver reminders" });
      } else {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      setExported(true);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) toast.error("Could not prepare reminders. Check the times or try Download calendar.");
    } finally { setBusy(false); }
  }

  return <div className="border-t-2 border-foreground/40 pt-4">
    <Button variant="outline" className="min-h-14 gap-2 whitespace-normal border-2 text-lg font-bold" aria-expanded={open} aria-controls="caregiver-calendar-options" onClick={() => setOpen(!open)}>
      <Bell className="size-5 shrink-0" aria-hidden /> Calendar reminders for me
    </Button>
    {open && <div id="caregiver-calendar-options" className="mt-4 space-y-4">
      <h3 className="text-xl font-bold">Caregiver alerts · next 30 days</h3>
      <p className="text-lg">Choose alert times for your own phone calendar. These do not change the shared medicine schedule.</p>
      {!availableSlots.length && <p className="text-lg font-bold">No medicines are scheduled yet.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {availableSlots.map((slot) => <div key={slot.id} className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={`caregiver-alert-${slot.id}`} className="text-xl font-bold">{slot.label}</label>
            <Switch aria-label={`${slot.label} caregiver alerts`} className="min-h-12 w-12" checked={settings.enabled_slots.includes(slot.id)} disabled={busy} onCheckedChange={(on) => { setExported(false); setSettings({ ...settings, enabled_slots: on ? [...settings.enabled_slots, slot.id] : settings.enabled_slots.filter((id) => id !== slot.id) }); }} />
          </div>
          <Input id={`caregiver-alert-${slot.id}`} type="time" className="min-h-14 w-full min-w-0 border-2 text-xl md:text-xl" value={settings[slot.id]} disabled={busy || !settings.enabled_slots.includes(slot.id)} onChange={(e) => { setExported(false); setSettings({ ...settings, [slot.id]: e.target.value }); }} />
        </div>)}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button className="min-h-14 gap-2 whitespace-normal text-lg font-bold" disabled={busy || !availableSlots.some((s) => settings.enabled_slots.includes(s.id))} onClick={() => exportCalendar(true)}><CalendarPlus className="size-5 shrink-0" aria-hidden />Add schedule to my calendar</Button>
        <Button variant="outline" className="min-h-14 gap-2 whitespace-normal border-2 text-lg font-bold" disabled={busy || !availableSlots.some((s) => settings.enabled_slots.includes(s.id))} onClick={() => exportCalendar(false)}><Download className="size-5 shrink-0" aria-hidden />Download calendar</Button>
      </div>
      <p className="text-lg text-muted-foreground">Import the file into a calendar app that supports calendar files, then check that alerts are enabled. On iPhone, Calendar may not appear in the share menu. Times follow your calendar’s local time; titles contain no names or medicine details.</p>
      <p className="text-lg font-bold">This is a calendar copy, not missed-dose tracking. Changes or revoked access do not stop imported alerts. Remove the old events before importing an updated copy; refresh after 30 days.</p>
      <p className="text-lg text-muted-foreground">Follow prescribed directions. Never give an extra dose because of an alert. Alert sound and delivery depend on phone settings.</p>
      {exported && <p role="status" className="text-lg font-bold">Calendar file prepared. Confirm the import and check the first alert on your phone.</p>}
    </div>}
  </div>;
}