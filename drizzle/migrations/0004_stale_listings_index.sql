-- Index for 14-day stale listing marketplace filter (updated_at >= cutoff)
-- and updated admin_analytics() stale_listings metric to align with updated_at.

CREATE INDEX IF NOT EXISTS listings_status_updated_idx
  ON public.listings (status, updated_at DESC);

CREATE OR REPLACE FUNCTION public.admin_analytics()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE result json;
BEGIN
  IF NOT public.current_user_has_role('admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT json_build_object(
    'total_listings', (SELECT count(*) FROM public.listings),
    'active_listings', (SELECT count(*) FROM public.listings WHERE status = 'active'),
    'sold_listings', (SELECT count(*) FROM public.listings WHERE status = 'sold'),
    'removed_listings', (SELECT count(*) FROM public.listings WHERE status = 'removed'),
    'avg_hours_to_sell', (SELECT round((extract(epoch FROM avg(sold_at - created_at)) / 3600)::numeric, 1) FROM public.listings WHERE status = 'sold' AND sold_at IS NOT NULL),
    'iso_total', (SELECT count(*) FROM public.iso_requests),
    'iso_open', (SELECT count(*) FROM public.iso_requests WHERE status = 'open'),
    'iso_fulfilled', (SELECT count(*) FROM public.iso_requests WHERE status = 'fulfilled'),
    'whatsapp_clicks', (SELECT count(*) FROM public.whatsapp_inquiries WHERE template <> 'copy_phone'),
    'phone_copies', (SELECT count(*) FROM public.whatsapp_inquiries WHERE template = 'copy_phone'),
    'stale_listings', (SELECT count(*) FROM public.listings WHERE status = 'active' AND updated_at < now() - interval '14 days'),
    'members', (SELECT count(*) FROM public.profiles),
    'by_category', (SELECT coalesce(json_agg(row_to_json(c)), '[]'::json) FROM (
        SELECT cat.name, count(l.id) AS total, count(l.id) FILTER (WHERE l.status = 'sold') AS sold
        FROM public.categories cat LEFT JOIN public.listings l ON l.category_slug = cat.slug
        GROUP BY cat.name, cat.sort_order ORDER BY cat.sort_order) c)
  ) INTO result;
  RETURN result;
END; $$;
