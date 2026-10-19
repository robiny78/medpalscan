import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_REMINDERS, reminderSchema, type ReminderSettings } from "./calendar-reminders";

export async function loadReminderPreferences(): Promise<ReminderSettings> {
  const { data, error } = await supabase.from("medication_reminder_preferences").select("morning,afternoon,evening,bedtime,enabled_slots").maybeSingle();
  if (error) throw new Error(error.message);
  return data ? reminderSchema.parse(data) : { ...DEFAULT_REMINDERS, enabled_slots: [...DEFAULT_REMINDERS.enabled_slots] };
}

export async function saveReminderPreferences(raw: ReminderSettings) {
  const settings = reminderSchema.parse(raw);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Please sign in to save reminder times.");
  const { error } = await supabase.from("medication_reminder_preferences").upsert({ ...settings, user_id: user.id });
  if (error) throw new Error(error.message);
}