CREATE TABLE public.pre_existing_conditions (
 user_id uuid PRIMARY KEY DEFAULT auth.uid(),
 conditions text[] NOT NULL DEFAULT '{}'::text[] CHECK (cardinality(conditions) <= 30),
 other_notes text CHECK (other_notes IS NULL OR char_length(other_notes) <= 1000),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pre_existing_conditions TO authenticated;
GRANT ALL ON public.pre_existing_conditions TO service_role;
ALTER TABLE public.pre_existing_conditions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own conditions select" ON public.pre_existing_conditions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own conditions insert" ON public.pre_existing_conditions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own conditions update" ON public.pre_existing_conditions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own conditions delete" ON public.pre_existing_conditions FOR DELETE TO authenticated USING (auth.uid() = user_id);