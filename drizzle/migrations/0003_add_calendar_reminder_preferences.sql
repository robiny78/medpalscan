CREATE TABLE public.medication_reminder_preferences (
 user_id uuid PRIMARY KEY DEFAULT auth.uid(),
 morning text NOT NULL DEFAULT '08:00',
 afternoon text NOT NULL DEFAULT '13:00',
 evening text NOT NULL DEFAULT '19:00',
 bedtime text NOT NULL DEFAULT '22:00',
 enabled_slots text[] NOT NULL DEFAULT ARRAY['morning','afternoon','evening','bedtime']::text[],
 CONSTRAINT valid_reminder_times CHECK (morning ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND afternoon ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND evening ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND bedtime ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 CONSTRAINT valid_reminder_slots CHECK (enabled_slots <@ ARRAY['morning','afternoon','evening','bedtime']::text[])
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medication_reminder_preferences TO authenticated;
GRANT ALL ON public.medication_reminder_preferences TO service_role;
ALTER TABLE public.medication_reminder_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reminder select" ON public.medication_reminder_preferences FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own reminder insert" ON public.medication_reminder_preferences FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own reminder update" ON public.medication_reminder_preferences FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own reminder delete" ON public.medication_reminder_preferences FOR DELETE TO authenticated USING (auth.uid() = user_id);