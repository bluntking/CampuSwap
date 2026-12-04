-- CampuSwap Security & Integrity Remediation Migration (M-1, M-2, M-3, L-2, L-3, L-4)
-- Idempotent migration; safe to run against existing deployments without altering prior migration files.

-- ============ M-1: Prevent RPC role enumeration via has_role / is_staff ============
-- Provide zero-argument current-user helpers for RLS policies so authenticated callers
-- can only check their own roles, never arbitrary user_ids.
CREATE OR REPLACE FUNCTION public.current_user_has_role(_role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_current_user_staff()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('moderator', 'admin')
  )
$$;

REVOKE ALL ON FUNCTION public.current_user_has_role(public.app_role) FROM anon, PUBLIC;
REVOKE ALL ON FUNCTION public.is_current_user_staff() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_has_role(public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_current_user_staff() TO authenticated, service_role;

-- Harden and revoke direct execute on parameterized helpers from anon / public / authenticated.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT (
    (_user_id IS NOT DISTINCT FROM auth.uid() OR current_setting('request.jwt.claim.role', true) = 'service_role')
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
  )
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT (
    (_user_id IS NOT DISTINCT FROM auth.uid() OR current_setting('request.jwt.claim.role', true) = 'service_role')
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('moderator', 'admin'))
  )
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, PUBLIC, authenticated;
REVOKE ALL ON FUNCTION public.is_staff(uuid) FROM anon, PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO service_role;

-- Update RLS policies to use zero-argument current-user role helpers
DROP POLICY IF EXISTS "Members read own profile, staff read all" ON public.profiles;
CREATE POLICY "Members read own profile, staff read all" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_campus_member() AND (id = auth.uid() OR public.is_current_user_staff()));

DROP POLICY IF EXISTS "Users read own roles, admins read all" ON public.user_roles;
CREATE POLICY "Users read own roles, admins read all" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_has_role('admin'));

DROP POLICY IF EXISTS "Admins grant roles" ON public.user_roles;
CREATE POLICY "Admins grant roles" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campus_member() AND public.current_user_has_role('admin'));

DROP POLICY IF EXISTS "Admins revoke roles" ON public.user_roles;
CREATE POLICY "Admins revoke roles" ON public.user_roles
  FOR DELETE TO authenticated
  USING (
    public.is_campus_member()
    AND public.current_user_has_role('admin')
    AND NOT (user_id = auth.uid() AND role = 'admin')
  );

DROP POLICY IF EXISTS "Admins add categories" ON public.categories;
CREATE POLICY "Admins add categories" ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campus_member() AND public.current_user_has_role('admin'));

DROP POLICY IF EXISTS "Admins edit categories" ON public.categories;
CREATE POLICY "Admins edit categories" ON public.categories
  FOR UPDATE TO authenticated
  USING (public.is_campus_member() AND public.current_user_has_role('admin'));

DROP POLICY IF EXISTS "Members read visible listings" ON public.listings;
CREATE POLICY "Members read visible listings" ON public.listings
  FOR SELECT TO authenticated
  USING (
    public.is_campus_member()
    AND (status IN ('active', 'sold') OR user_id = auth.uid() OR public.is_current_user_staff())
  );

DROP POLICY IF EXISTS "Owners and staff update listings" ON public.listings;
CREATE POLICY "Owners and staff update listings" ON public.listings
  FOR UPDATE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_current_user_staff()));

DROP POLICY IF EXISTS "Owners and staff delete listings" ON public.listings;
CREATE POLICY "Owners and staff delete listings" ON public.listings
  FOR DELETE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_current_user_staff()));

DROP POLICY IF EXISTS "Members read open requests" ON public.iso_requests;
CREATE POLICY "Members read open requests" ON public.iso_requests
  FOR SELECT TO authenticated
  USING (
    public.is_campus_member()
    AND (status = 'open' OR user_id = auth.uid() OR public.is_current_user_staff())
  );

DROP POLICY IF EXISTS "Owners and staff update requests" ON public.iso_requests;
CREATE POLICY "Owners and staff update requests" ON public.iso_requests
  FOR UPDATE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_current_user_staff()));

DROP POLICY IF EXISTS "Owners and staff delete requests" ON public.iso_requests;
CREATE POLICY "Owners and staff delete requests" ON public.iso_requests
  FOR DELETE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_current_user_staff()));

DROP POLICY IF EXISTS "Admins read inquiries" ON public.whatsapp_inquiries;
CREATE POLICY "Admins read inquiries" ON public.whatsapp_inquiries
  FOR SELECT TO authenticated
  USING (public.current_user_has_role('admin'));

DROP POLICY IF EXISTS "Admins update settings" ON public.app_settings;
CREATE POLICY "Admins update settings" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.is_campus_member() AND public.current_user_has_role('admin'));

-- Update admin_analytics() to check current_user_has_role('admin')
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
    'stale_listings', (SELECT count(*) FROM public.listings WHERE status = 'active' AND created_at < now() - interval '14 days'),
    'members', (SELECT count(*) FROM public.profiles),
    'by_category', (SELECT coalesce(json_agg(row_to_json(c)), '[]'::json) FROM (
        SELECT cat.name, count(l.id) AS total, count(l.id) FILTER (WHERE l.status = 'sold') AS sold
        FROM public.categories cat LEFT JOIN public.listings l ON l.category_slug = cat.slug
        GROUP BY cat.name, cat.sort_order ORDER BY cat.sort_order) c)
  ) INTO result;
  RETURN result;
END; $$;

-- ============ M-2: Serialize first-member admin bootstrap in handle_new_profile ============
INSERT INTO public.app_settings (key, value)
SELECT 'admin_bootstrapped', 'true'
WHERE EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
ON CONFLICT (key) DO UPDATE SET value = 'true';

CREATE OR REPLACE FUNCTION public.handle_new_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('handle_new_profile_admin'));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student') ON CONFLICT DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
     AND NOT EXISTS (SELECT 1 FROM public.app_settings WHERE key = 'admin_bootstrapped' AND value = 'true') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.app_settings (key, value) VALUES ('admin_bootstrapped', 'true')
    ON CONFLICT (key) DO UPDATE SET value = 'true';
  END IF;
  RETURN NEW;
END; $$;

-- ============ M-3: Require verified/confirmed email in is_campus_member() ============
CREATE OR REPLACE FUNCTION public.is_campus_member()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce(lower(auth.jwt() ->> 'email') LIKE '_%@greatlakes.edu.in', false)
    AND coalesce((auth.jwt() -> 'user_metadata' ->> 'email_verified')::boolean, true)
    AND EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = auth.uid()
        AND u.email_confirmed_at IS NOT NULL
        AND lower(u.email) LIKE '_%@greatlakes.edu.in'
    )
$$;

REVOKE ALL ON FUNCTION public.is_campus_member() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_campus_member() TO authenticated, service_role;

-- ============ L-2: Allow service_role maintenance in guard & posting triggers ============
CREATE OR REPLACE FUNCTION public.listing_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p record;
  is_service boolean := current_setting('request.jwt.claim.role', true) = 'service_role';
  staff boolean := is_service OR public.is_current_user_staff();
BEGIN
  IF NEW.deal_type = 'freebie' THEN NEW.price := 0; END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT full_name, batch INTO p FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Complete your profile before posting'; END IF;
    NEW.seller_name := p.full_name; NEW.seller_batch := p.batch;
    NEW.created_at := now(); NEW.sold_at := NULL; NEW.removed_reason := NULL;
    RETURN NEW;
  END IF;
  NEW.user_id := OLD.user_id; NEW.created_at := OLD.created_at;
  SELECT full_name, batch INTO p FROM public.profiles WHERE id = OLD.user_id;
  NEW.seller_name := coalesce(p.full_name, OLD.seller_name);
  NEW.seller_batch := coalesce(p.batch, OLD.seller_batch);
  IF NOT is_service AND auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.title := OLD.title; NEW.category_slug := OLD.category_slug; NEW.deal_type := OLD.deal_type;
    NEW.price := OLD.price; NEW.mrp := OLD.mrp; NEW.condition := OLD.condition;
    NEW.description := OLD.description; NEW.whatsapp := OLD.whatsapp; NEW.images := OLD.images;
    IF NEW.status NOT IN ('removed', 'active') THEN NEW.status := OLD.status; END IF;
  ELSIF NOT is_service THEN
    IF OLD.status = 'removed' AND NEW.status <> 'removed' AND NOT staff THEN
      RAISE EXCEPTION 'This listing was removed by a moderator';
    END IF;
    IF NEW.status = 'removed' AND OLD.status <> 'removed' AND NOT staff THEN NEW.status := OLD.status; END IF;
  END IF;
  IF NEW.status = 'sold' AND OLD.status <> 'sold' THEN NEW.sold_at := now(); END IF;
  IF NEW.status = 'sold' AND OLD.status = 'sold' THEN NEW.sold_at := OLD.sold_at; END IF;
  IF NEW.status = 'active' THEN NEW.sold_at := NULL; NEW.removed_reason := NULL; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.iso_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p record;
  is_service boolean := current_setting('request.jwt.claim.role', true) = 'service_role';
  staff boolean := is_service OR public.is_current_user_staff();
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT full_name, batch INTO p FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Complete your profile before posting'; END IF;
    NEW.requester_name := p.full_name; NEW.requester_batch := p.batch;
    NEW.created_at := now(); NEW.fulfilled_at := NULL; NEW.cancelled_at := NULL;
    RETURN NEW;
  END IF;
  NEW.user_id := OLD.user_id; NEW.created_at := OLD.created_at;
  SELECT full_name, batch INTO p FROM public.profiles WHERE id = OLD.user_id;
  NEW.requester_name := coalesce(p.full_name, OLD.requester_name);
  NEW.requester_batch := coalesce(p.batch, OLD.requester_batch);
  IF NOT is_service AND auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.item_name := OLD.item_name; NEW.category_slug := OLD.category_slug; NEW.urgency := OLD.urgency;
    NEW.max_budget := OLD.max_budget; NEW.description := OLD.description; NEW.whatsapp := OLD.whatsapp;
    IF NEW.status NOT IN ('removed', 'open') THEN NEW.status := OLD.status; END IF;
  ELSIF NOT is_service THEN
    IF OLD.status = 'removed' AND NEW.status <> 'removed' AND NOT staff THEN
      RAISE EXCEPTION 'This request was removed by a moderator';
    END IF;
    IF NEW.status = 'removed' AND OLD.status <> 'removed' AND NOT staff THEN NEW.status := OLD.status; END IF;
  END IF;
  IF NEW.status = 'fulfilled' AND OLD.status <> 'fulfilled' THEN NEW.fulfilled_at := now(); END IF;
  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN NEW.cancelled_at := now(); END IF;
  IF NEW.status = 'open' THEN NEW.fulfilled_at := NULL; NEW.cancelled_at := NULL; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.check_posting_open()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF (SELECT value FROM public.app_settings WHERE key = 'posting_paused') = 'true'
     AND NOT public.is_current_user_staff() THEN
    RAISE EXCEPTION 'New posts are paused by the Student Council right now';
  END IF;
  RETURN NEW;
END; $$;

-- ============ L-3: Safe NOT VALID batch constraint check ============
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_batch_check' AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_batch_check
      CHECK (batch = ANY (ARRAY['PGDM 2026–28','PGDM 2025–27','PGPM 2026–27','FPM/Executive','Faculty/Staff']))
      NOT VALID;
  END IF;
END $$;

-- ============ L-4: Missing iso_requests(user_id) index & storage bucket/policy hardening ============
CREATE INDEX IF NOT EXISTS iso_user_idx ON public.iso_requests (user_id);

INSERT INTO storage.buckets (id, name, public)
VALUES ('listing-images', 'listing-images', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Members delete own listing photos" ON storage.objects;
CREATE POLICY "Members delete own listing photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND public.is_campus_member()
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_current_user_staff())
  );

