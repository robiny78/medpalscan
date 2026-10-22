ALTER TABLE public.medicines
  ADD COLUMN photo_path text,
  ADD COLUMN package_colour text,
  ADD COLUMN pill_shape text,
  ADD COLUMN imprint text;

ALTER TABLE public.medicines
  ADD CONSTRAINT medicines_photo_path_format CHECK (photo_path IS NULL OR photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  ADD CONSTRAINT medicines_package_colour_length CHECK (package_colour IS NULL OR char_length(package_colour) <= 60),
  ADD CONSTRAINT medicines_pill_shape_length CHECK (pill_shape IS NULL OR char_length(pill_shape) <= 60),
  ADD CONSTRAINT medicines_imprint_length CHECK (imprint IS NULL OR char_length(imprint) <= 60);

CREATE POLICY "own medicine photos select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'medicine-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own medicine photos insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'medicine-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own medicine photos update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'medicine-photos' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'medicine-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "own medicine photos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'medicine-photos' AND (storage.foldername(name))[1] = auth.uid()::text);