CREATE TABLE public.care_appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 appointment_date date NOT NULL,
 appointment_time time,
 institution text NOT NULL CHECK (char_length(institution) BETWEEN 1 AND 120),
 doctor text CHECK (doctor IS NULL OR char_length(doctor) <= 80),
 purpose text CHECK (purpose IS NULL OR char_length(purpose) <= 200),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX care_appointments_user_date_idx ON public.care_appointments (user_id, appointment_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_appointments TO authenticated;
GRANT ALL ON public.care_appointments TO service_role;
ALTER TABLE public.care_appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own appointments select" ON public.care_appointments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own appointments insert" ON public.care_appointments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own appointments update" ON public.care_appointments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own appointments delete" ON public.care_appointments FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.doctor_advice (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 advice text NOT NULL CHECK (char_length(advice) BETWEEN 1 AND 300),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX doctor_advice_user_idx ON public.doctor_advice (user_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doctor_advice TO authenticated;
GRANT ALL ON public.doctor_advice TO service_role;
ALTER TABLE public.doctor_advice ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own advice select" ON public.doctor_advice FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own advice insert" ON public.doctor_advice FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own advice update" ON public.doctor_advice FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own advice delete" ON public.doctor_advice FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.visit_questions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 200),
 answered boolean NOT NULL DEFAULT false,
 answered_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX visit_questions_user_idx ON public.visit_questions (user_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visit_questions TO authenticated;
GRANT ALL ON public.visit_questions TO service_role;
ALTER TABLE public.visit_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own questions select" ON public.visit_questions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own questions insert" ON public.visit_questions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own questions update" ON public.visit_questions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own questions delete" ON public.visit_questions FOR DELETE TO authenticated USING (auth.uid() = user_id);