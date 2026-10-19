CREATE TABLE public.healthcare_portals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
 url text NOT NULL CHECK (char_length(url) <= 2048 AND url ~ '^https://[^[:space:]]+$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (user_id, url)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.healthcare_portals TO authenticated;
GRANT ALL ON public.healthcare_portals TO service_role;
ALTER TABLE public.healthcare_portals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own portals select" ON public.healthcare_portals FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own portals insert" ON public.healthcare_portals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own portals update" ON public.healthcare_portals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own portals delete" ON public.healthcare_portals FOR DELETE TO authenticated USING (auth.uid() = user_id);