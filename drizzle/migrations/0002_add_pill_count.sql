ALTER TABLE public.medicines ADD COLUMN pill_count integer;
COMMENT ON COLUMN public.medicines.pill_count IS 'User-kept count of pills/doses remaining; NULL when not tracked';