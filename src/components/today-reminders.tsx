import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CalendarPlus, Download, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SLOTS, type Medicine } from "@/lib/med-types";
import { createReminderCalendar, type ReminderSettings } from "@/lib/calendar-reminders";
import { loadReminderPreferences, saveReminderPreferences } from "@/lib/reminder-preferences";

export function TodayReminders({ medicines, userId }: { medicines: Medicine[]; userId: string }) {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["reminder-preferences", userId], queryFn: loadReminderPreferences });
  const [draft, setDraft] = useState<ReminderSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [exported, setExported] = useState(false);
  const settings = draft ?? query.data;

  async function save() {
    if (!settings) return;
    setBusy(true);
    try {
      await saveReminderPreferences(settings);
      qc.setQueryData(["reminder-preferences", userId], settings);
      setDraft(null);
      toast.success("Reminder times saved. Update your calendar copy if you changed them.");
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }

  async function exportCalendar(share: boolean) {
    if (!settings) return;
    setBusy(true);
    try {
      const calendar = createReminderCalendar(medicines, settings);
      if (!calendar.count) { toast.error("No scheduled medicines at the enabled alert times."); return; }
      const file = new File([calendar.text], "MedPalScan-reminders.ics", { type: "text/calendar;charset=utf-8" });
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "MedPalScan reminders" });
      } else {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url; anchor.download = file.name;
        document.body.appendChild(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      setExported(true);
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) toast.error("Could not share the calendar. Try Download calendar instead.");
    } finally { setBusy(false); }
  }

  return <section className="border-y-2 border-foreground/60 py-6" aria-labelledby="reminders-title">
    <h2 id="reminders-title" className="flex items-center gap-3 text-3xl font-bold"><Bell className="size-7 shrink-0" /> Medication alerts</h2>
    <p className="mt-2 text-lg">Phone calendar · daily reminders for the next 30 days</p>
    {query.isLoading && <p role="status" className="mt-3 text-lg">Loading reminder times…</p>}
    {query.isError && <div role="alert" className="mt-3"><p>Could not load your reminder times.</p><Button variant="outline" className="mt-2 min-h-12" onClick={() => query.refetch()}>Try again</Button></div>}
    {settings && <>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {SLOTS.map((slot) => <div key={slot.id} className="flex flex-wrap items-center gap-3">
          <label htmlFor={`alert-${slot.id}`} className="flex-1 text-xl font-bold"><span aria-hidden>{slot.emoji}</span> {slot.label}</label>
          <Switch aria-label={`${slot.label} alerts`} className="min-h-12 w-12" checked={settings.enabled_slots.includes(slot.id)} disabled={busy} onCheckedChange={(on) => setDraft({ ...settings, enabled_slots: on ? [...settings.enabled_slots, slot.id] : settings.enabled_slots.filter((id) => id !== slot.id) })} />
          <Input id={`alert-${slot.id}`} type="time" className="min-h-12 w-full border-2 text-xl md:text-xl" value={settings[slot.id]} disabled={busy || !settings.enabled_slots.includes(slot.id)} onChange={(e) => setDraft({ ...settings, [slot.id]: e.target.value })} />
        </div>)}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button className="min-h-14 gap-2 whitespace-normal text-lg font-bold" disabled={busy || !draft} onClick={save}><Save className="size-5 shrink-0" />{busy ? "Please wait…" : "Save alert times"}</Button>
        <Button variant="outline" className="min-h-14 gap-2 whitespace-normal border-2 text-lg font-bold" disabled={busy || !!draft || medicines.length === 0 || settings.enabled_slots.length === 0} onClick={() => exportCalendar(true)}><CalendarPlus className="size-5 shrink-0" />Add to phone calendar</Button>
        <Button variant="outline" className="min-h-14 gap-2 whitespace-normal border-2 text-lg font-bold" disabled={busy || !!draft || medicines.length === 0 || settings.enabled_slots.length === 0} onClick={() => exportCalendar(false)}><Download className="size-5 shrink-0" />Download calendar</Button>
      </div>
      <p className="mt-4 text-lg text-muted-foreground">Calendar copy only—not live notifications. Import the file into your calendar and check that its alerts are enabled. On iPhone, Calendar may not appear in the share menu; import the downloaded file with a calendar app that supports it. Sound and delivery depend on your calendar and phone settings.</p>
      <p className="mt-2 text-lg font-bold">Changed a time, a medicine, or cleared Today? Remove the old MedPalScan calendar events before importing a new copy. Calendar alerts do not stop automatically.</p>
      <p className="mt-2 text-lg text-muted-foreground">Times follow your phone calendar’s local time. Alerts contain no medicine names. Follow your prescribed directions, not an alert, and never take an extra dose because of a reminder.</p>
      {exported && <p role="status" className="mt-3 text-lg font-bold">Calendar file prepared. Confirm the import and check the first alert in your calendar.</p>}
    </>}
  </section>;
}