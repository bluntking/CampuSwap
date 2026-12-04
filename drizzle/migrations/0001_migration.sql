CREATE POLICY "Members view listing photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'listing-images' AND public.is_campus_member());
CREATE POLICY "Members upload own listing photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'listing-images' AND public.is_campus_member() AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members delete own listing photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'listing-images' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_staff(auth.uid())));

REVOKE EXECUTE ON FUNCTION public.admin_analytics() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.admin_analytics() TO authenticated;