CREATE TABLE public.body_profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  height_cm numeric NOT NULL CHECK (height_cm >= 90 AND height_cm <= 250),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.body_profiles TO authenticated;
GRANT ALL ON public.body_profiles TO service_role;
ALTER TABLE public.body_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own body select" ON public.body_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own body insert" ON public.body_profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own body update" ON public.body_profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own body delete" ON public.body_profiles FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.caregiver_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  owner_email text,
  caregiver_email text NOT NULL CHECK (length(caregiver_email) <= 254 AND caregiver_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  sections text[] NOT NULL DEFAULT '{}'::text[] CHECK (cardinality(sections) >= 1 AND sections <@ ARRAY['medicines','doses','health','illnesses','visits']::text[]),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, caregiver_email)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.caregiver_shares TO authenticated;
GRANT ALL ON public.caregiver_shares TO service_role;
ALTER TABLE public.caregiver_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner shares select" ON public.caregiver_shares FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "owner shares insert" ON public.caregiver_shares FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "owner shares update" ON public.caregiver_shares FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "owner shares delete" ON public.caregiver_shares FOR DELETE TO authenticated USING (auth.uid() = owner_id);

CREATE OR REPLACE FUNCTION public.my_verified_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT lower(u.email) FROM auth.users u WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL
$$;

CREATE OR REPLACE FUNCTION public.caregiver_shares_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.owner_id := OLD.owner_id;
    NEW.owner_email := OLD.owner_email;
    NEW.caregiver_email := OLD.caregiver_email;
    NEW.created_at := OLD.created_at;
    RETURN NEW;
  END IF;
  NEW.caregiver_email := lower(btrim(NEW.caregiver_email));
  SELECT lower(u.email) INTO NEW.owner_email FROM auth.users u WHERE u.id = NEW.owner_id;
  IF NEW.caregiver_email = NEW.owner_email THEN
    RAISE EXCEPTION 'You cannot share with your own email.' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.caregiver_shares s WHERE s.owner_id = NEW.owner_id) >= 10 THEN
    RAISE EXCEPTION 'You can share with up to 10 caregivers.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER caregiver_shares_before_write BEFORE INSERT OR UPDATE ON public.caregiver_shares
  FOR EACH ROW EXECUTE FUNCTION public.caregiver_shares_before_write();

CREATE OR REPLACE FUNCTION public.shared_with_me()
RETURNS TABLE (share_id uuid, owner_email text, sections text[], created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.owner_email, s.sections, s.created_at
  FROM public.caregiver_shares s
  WHERE s.caregiver_email = public.my_verified_email()
  ORDER BY s.created_at
$$;

CREATE OR REPLACE FUNCTION public.leave_caregiver_share(_share_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.caregiver_shares s WHERE s.id = _share_id AND s.caregiver_email = public.my_verified_email()
$$;

CREATE OR REPLACE FUNCTION public.caregiver_view(_share_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s public.caregiver_shares;
  me text := public.my_verified_email();
  result jsonb;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO s FROM public.caregiver_shares c WHERE c.id = _share_id AND c.caregiver_email = me;
  IF NOT FOUND THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;

  result := jsonb_build_object('owner_email', s.owner_email, 'sections', to_jsonb(s.sections));

  IF 'medicines' = ANY (s.sections) THEN
    result := result || jsonb_build_object('medicines', (
      SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) FROM (
        SELECT m.id, m.brand_name, m.generic_name, m.strength, m.treats, m.instructions, m.expiry_date,
               m.time_slots, m.pill_count, m.category, m.package_colour, m.pill_shape, m.imprint,
               m.warnings, m.active_ingredients, m.is_antibiotic
        FROM public.medicines m WHERE m.user_id = s.owner_id AND m.in_cabinet
        ORDER BY coalesce(m.brand_name, m.generic_name) LIMIT 300) x));
  END IF;

  IF 'doses' = ANY (s.sections) THEN
    result := result || jsonb_build_object('doses', (
      SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) FROM (
        SELECT d.medicine_id, coalesce(m.brand_name, m.generic_name, 'Medicine') AS medicine_name,
               d.slot, d.dose_date, d.status, d.recorded_at
        FROM public.dose_logs d LEFT JOIN public.medicines m ON m.id = d.medicine_id
        WHERE d.user_id = s.owner_id AND d.dose_date >= current_date - 31
        ORDER BY d.dose_date DESC, d.recorded_at DESC LIMIT 500) x));
  END IF;

  IF 'health' = ANY (s.sections) THEN
    result := result || jsonb_build_object(
      'health_logs', (
        SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) FROM (
          SELECT h.log_date, h.sleep_hours, h.weight_kg, h.headache, h.note
          FROM public.health_logs h WHERE h.user_id = s.owner_id AND h.log_date >= current_date - 31
          ORDER BY h.log_date DESC) x),
      'latest_weight', (
        SELECT to_jsonb(x) FROM (
          SELECT h.log_date, h.weight_kg FROM public.health_logs h
          WHERE h.user_id = s.owner_id AND h.weight_kg IS NOT NULL
          ORDER BY h.log_date DESC LIMIT 1) x),
      'height_cm', (SELECT b.height_cm FROM public.body_profiles b WHERE b.user_id = s.owner_id));
  END IF;

  IF 'illnesses' = ANY (s.sections) THEN
    result := result || jsonb_build_object('illnesses', (
      SELECT to_jsonb(x) FROM (
        SELECT p.conditions, p.other_notes, p.updated_at
        FROM public.pre_existing_conditions p WHERE p.user_id = s.owner_id) x));
  END IF;

  IF 'visits' = ANY (s.sections) THEN
    result := result || jsonb_build_object(
      'appointments', (
        SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) FROM (
          SELECT a.appointment_date, a.appointment_time, a.institution, a.doctor, a.purpose
          FROM public.care_appointments a WHERE a.user_id = s.owner_id AND a.appointment_date >= current_date - 1
          ORDER BY a.appointment_date, a.appointment_time LIMIT 50) x),
      'advice', (
        SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) FROM (
          SELECT v.advice, v.created_at FROM public.doctor_advice v WHERE v.user_id = s.owner_id
          ORDER BY v.created_at DESC LIMIT 50) x),
      'questions', (
        SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) FROM (
          SELECT q.question, q.created_at FROM public.visit_questions q
          WHERE q.user_id = s.owner_id AND NOT q.answered
          ORDER BY q.created_at LIMIT 50) x));
  END IF;

  RETURN result;
END $$;

REVOKE EXECUTE ON FUNCTION public.my_verified_email() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.shared_with_me() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.leave_caregiver_share(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.caregiver_view(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.caregiver_shares_before_write() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_verified_email() TO authenticated;
GRANT EXECUTE ON FUNCTION public.shared_with_me() TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_caregiver_share(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.caregiver_view(uuid) TO authenticated;