CREATE TABLE public.health_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 log_date date NOT NULL,
 sleep_hours numeric(3,1) CHECK (sleep_hours IS NULL OR (sleep_hours >= 0 AND sleep_hours <= 24)),
 weight_kg numeric(5,1) CHECK (weight_kg IS NULL OR (weight_kg >= 20 AND weight_kg <= 300)),
 headache smallint CHECK (headache IS NULL OR (headache >= 0 AND headache <= 3)),
 note text CHECK (note IS NULL OR char_length(note) <= 500),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT one_health_log_per_day UNIQUE (user_id, log_date)
);
CREATE INDEX health_logs_user_date_idx ON public.health_logs (user_id, log_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_logs TO authenticated;
GRANT ALL ON public.health_logs TO service_role;
ALTER TABLE public.health_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own health log select" ON public.health_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own health log insert" ON public.health_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own health log update" ON public.health_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own health log delete" ON public.health_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);