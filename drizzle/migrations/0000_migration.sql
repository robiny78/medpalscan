CREATE TABLE public.medicines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  brand_name text,
  generic_name text,
  strength text,
  treats text,
  prescriber text,
  dispensed_date text,
  expiry_date text,
  warnings text[] NOT NULL DEFAULT '{}',
  is_antibiotic boolean NOT NULL DEFAULT false,
  instructions text,
  in_cabinet boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'scan',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medicines TO authenticated;
GRANT ALL ON public.medicines TO service_role;
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own select" ON public.medicines FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own insert" ON public.medicines FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own update" ON public.medicines FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own delete" ON public.medicines FOR DELETE TO authenticated USING (auth.uid() = user_id);