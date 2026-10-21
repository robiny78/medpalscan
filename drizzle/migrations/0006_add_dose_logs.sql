CREATE TABLE public.dose_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 medicine_id uuid NOT NULL REFERENCES public.medicines(id) ON DELETE CASCADE,
 slot text NOT NULL CHECK (slot IN ('morning','afternoon','evening','bedtime')),
 dose_date date NOT NULL,
 status text NOT NULL CHECK (status IN ('taken','skipped')),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT one_dose_per_slot_per_day UNIQUE (user_id, medicine_id, slot, dose_date)
);
CREATE INDEX dose_logs_user_date_idx ON public.dose_logs (user_id, dose_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dose_logs TO authenticated;
GRANT ALL ON public.dose_logs TO service_role;
ALTER TABLE public.dose_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own dose select" ON public.dose_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own dose insert" ON public.dose_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = medicine_id AND m.user_id = auth.uid()));
CREATE POLICY "own dose update" ON public.dose_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.medicines m WHERE m.id = medicine_id AND m.user_id = auth.uid()));
CREATE POLICY "own dose delete" ON public.dose_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);