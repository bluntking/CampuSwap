-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('student', 'moderator', 'admin');
CREATE TYPE public.deal_type AS ENUM ('sell', 'rent', 'freebie');
CREATE TYPE public.item_condition AS ENUM ('like_new', 'gently_used', 'well_used');
CREATE TYPE public.listing_status AS ENUM ('active', 'sold', 'removed');
CREATE TYPE public.iso_urgency AS ENUM ('urgent_today', 'this_week', 'flexible');
CREATE TYPE public.iso_status AS ENUM ('open', 'fulfilled', 'cancelled', 'removed');

-- ============ HELPERS ============
CREATE OR REPLACE FUNCTION public.is_campus_member()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce(lower(auth.jwt() ->> 'email') LIKE '%@greatlakes.edu.in', false)
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 80),
  batch text NOT NULL CHECK (batch IN ('PGDM 2026–28','PGDM 2025–27','PGPM 2026–27','PGPM 2025–26','FPM/Executive','Faculty/Staff')),
  whatsapp text NOT NULL CHECK (whatsapp ~ '^[6-9][0-9]{9}$'),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============ ROLES ============
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('moderator','admin'))
$$;

-- Profiles policies
CREATE POLICY "Members read own profile, staff read all" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_campus_member() AND (id = auth.uid() OR public.is_staff(auth.uid())));
CREATE POLICY "Members create own profile" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (public.is_campus_member() AND id = auth.uid() AND lower(email) = lower(auth.jwt() ->> 'email'));
CREATE POLICY "Members update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (public.is_campus_member() AND id = auth.uid())
  WITH CHECK (id = auth.uid() AND lower(email) = lower(auth.jwt() ->> 'email'));
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Roles policies
CREATE POLICY "Users read own roles, admins read all" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins grant roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.is_campus_member() AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins revoke roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.is_campus_member() AND public.has_role(auth.uid(), 'admin') AND NOT (user_id = auth.uid() AND role = 'admin'));

-- Assign roles on profile creation: everyone is a student; the very first member becomes admin.
CREATE OR REPLACE FUNCTION public.handle_new_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student') ON CONFLICT DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_profile_created AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_new_profile();

-- ============ CATEGORIES ============
CREATE TABLE public.categories (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9-]+$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 60),
  icon text NOT NULL DEFAULT 'package',
  sort_order int NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read categories" ON public.categories FOR SELECT TO authenticated USING (public.is_campus_member());
CREATE POLICY "Admins add categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.is_campus_member() AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins edit categories" ON public.categories FOR UPDATE TO authenticated USING (public.is_campus_member() AND public.has_role(auth.uid(), 'admin'));

INSERT INTO public.categories (slug, name, icon, sort_order) VALUES
  ('textbooks', 'Textbooks & Case Packs', 'book-open', 1),
  ('appliances', 'Appliances & Kettles', 'coffee', 2),
  ('formals', 'Placement Formals', 'shirt', 3),
  ('furniture', 'Mattresses & Furniture', 'bed-double', 4),
  ('electronics', 'Electronics & Tech', 'laptop', 5),
  ('sports', 'Cycles & Sports', 'bike', 6),
  ('misc', 'Freebies & Misc', 'gift', 7);

-- ============ LISTINGS ============
CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_name text NOT NULL,
  seller_batch text NOT NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 90),
  category_slug text NOT NULL REFERENCES public.categories(slug),
  deal_type public.deal_type NOT NULL,
  price numeric(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0 AND price <= 1000000),
  mrp numeric(10,2) CHECK (mrp IS NULL OR (mrp >= 0 AND mrp <= 1000000)),
  condition public.item_condition NOT NULL,
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  whatsapp text NOT NULL CHECK (whatsapp ~ '^[6-9][0-9]{9}$'),
  images text[] NOT NULL DEFAULT '{}' CHECK (cardinality(images) <= 4),
  status public.listing_status NOT NULL DEFAULT 'active',
  removed_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sold_at timestamptz,
  CONSTRAINT freebie_is_free CHECK (deal_type <> 'freebie' OR price = 0)
);
CREATE INDEX listings_status_created_idx ON public.listings (status, created_at DESC);
CREATE INDEX listings_user_idx ON public.listings (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listings TO authenticated;
GRANT ALL ON public.listings TO service_role;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read visible listings" ON public.listings FOR SELECT TO authenticated
  USING (public.is_campus_member() AND (status IN ('active','sold') OR user_id = auth.uid() OR public.is_staff(auth.uid())));
CREATE POLICY "Members create own listings" ON public.listings FOR INSERT TO authenticated
  WITH CHECK (public.is_campus_member() AND user_id = auth.uid() AND status = 'active');
CREATE POLICY "Owners and staff update listings" ON public.listings FOR UPDATE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_staff(auth.uid())));
CREATE POLICY "Owners and staff delete listings" ON public.listings FOR DELETE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_staff(auth.uid())));

-- Listing guard: fill seller info, lock freebie price, timestamp sold, restrict who changes what.
CREATE OR REPLACE FUNCTION public.listing_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record; staff boolean := public.is_staff(auth.uid());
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
  NEW.seller_name := OLD.seller_name; NEW.seller_batch := OLD.seller_batch;
  IF auth.uid() IS DISTINCT FROM OLD.user_id THEN
    -- Staff (not owner) may only change moderation status
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.title := OLD.title; NEW.category_slug := OLD.category_slug; NEW.deal_type := OLD.deal_type;
    NEW.price := OLD.price; NEW.mrp := OLD.mrp; NEW.condition := OLD.condition;
    NEW.description := OLD.description; NEW.whatsapp := OLD.whatsapp; NEW.images := OLD.images;
    IF NEW.status NOT IN ('removed','active') THEN NEW.status := OLD.status; END IF;
  ELSE
    IF OLD.status = 'removed' AND NEW.status <> 'removed' AND NOT staff THEN
      RAISE EXCEPTION 'This listing was removed by a moderator';
    END IF;
    IF NEW.status = 'removed' AND OLD.status <> 'removed' AND NOT staff THEN NEW.status := OLD.status; END IF;
  END IF;
  IF NEW.status = 'sold' AND OLD.status <> 'sold' THEN NEW.sold_at := now(); END IF;
  IF NEW.status = 'active' THEN NEW.sold_at := NULL; NEW.removed_reason := NULL; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END; $$;
CREATE TRIGGER listings_guard BEFORE INSERT OR UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.listing_guard();

-- ============ ISO REQUESTS ============
CREATE TABLE public.iso_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requester_name text NOT NULL,
  requester_batch text NOT NULL,
  item_name text NOT NULL CHECK (char_length(trim(item_name)) BETWEEN 3 AND 90),
  category_slug text NOT NULL REFERENCES public.categories(slug),
  urgency public.iso_urgency NOT NULL DEFAULT 'flexible',
  max_budget numeric(10,2) CHECK (max_budget IS NULL OR (max_budget >= 0 AND max_budget <= 1000000)),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 600),
  whatsapp text NOT NULL CHECK (whatsapp ~ '^[6-9][0-9]{9}$'),
  status public.iso_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  fulfilled_at timestamptz,
  cancelled_at timestamptz
);
CREATE INDEX iso_status_created_idx ON public.iso_requests (status, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.iso_requests TO authenticated;
GRANT ALL ON public.iso_requests TO service_role;
ALTER TABLE public.iso_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read open requests" ON public.iso_requests FOR SELECT TO authenticated
  USING (public.is_campus_member() AND (status = 'open' OR user_id = auth.uid() OR public.is_staff(auth.uid())));
CREATE POLICY "Members create own requests" ON public.iso_requests FOR INSERT TO authenticated
  WITH CHECK (public.is_campus_member() AND user_id = auth.uid() AND status = 'open');
CREATE POLICY "Owners and staff update requests" ON public.iso_requests FOR UPDATE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_staff(auth.uid())));
CREATE POLICY "Owners and staff delete requests" ON public.iso_requests FOR DELETE TO authenticated
  USING (public.is_campus_member() AND (user_id = auth.uid() OR public.is_staff(auth.uid())));

CREATE OR REPLACE FUNCTION public.iso_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record; staff boolean := public.is_staff(auth.uid());
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT full_name, batch INTO p FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Complete your profile before posting'; END IF;
    NEW.requester_name := p.full_name; NEW.requester_batch := p.batch;
    NEW.created_at := now(); NEW.fulfilled_at := NULL; NEW.cancelled_at := NULL;
    RETURN NEW;
  END IF;
  NEW.user_id := OLD.user_id; NEW.created_at := OLD.created_at;
  NEW.requester_name := OLD.requester_name; NEW.requester_batch := OLD.requester_batch;
  IF auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.item_name := OLD.item_name; NEW.category_slug := OLD.category_slug; NEW.urgency := OLD.urgency;
    NEW.max_budget := OLD.max_budget; NEW.description := OLD.description; NEW.whatsapp := OLD.whatsapp;
    IF NEW.status NOT IN ('removed','open') THEN NEW.status := OLD.status; END IF;
  ELSE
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
CREATE TRIGGER iso_requests_guard BEFORE INSERT OR UPDATE ON public.iso_requests FOR EACH ROW EXECUTE FUNCTION public.iso_guard();

-- Keep seller/requester display info fresh when a profile changes
CREATE OR REPLACE FUNCTION public.sync_profile_display()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name OR NEW.batch IS DISTINCT FROM OLD.batch THEN
    UPDATE public.listings SET seller_name = NEW.full_name, seller_batch = NEW.batch WHERE user_id = NEW.id;
    UPDATE public.iso_requests SET requester_name = NEW.full_name, requester_batch = NEW.batch WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER profiles_sync_display AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.sync_profile_display();

-- The guards above block display-field edits by non-owners; allow the profile sync by bypassing in that context
-- (sync runs as definer within the owner's own session, so auth.uid() = owner and the guard keeps OLD values).
-- To let the sync take effect, the guards copy OLD display fields only when they were not explicitly changed by sync:
CREATE OR REPLACE FUNCTION public.listing_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record; staff boolean := public.is_staff(auth.uid());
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
  NEW.seller_name := coalesce(p.full_name, OLD.seller_name); NEW.seller_batch := coalesce(p.batch, OLD.seller_batch);
  IF auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.title := OLD.title; NEW.category_slug := OLD.category_slug; NEW.deal_type := OLD.deal_type;
    NEW.price := OLD.price; NEW.mrp := OLD.mrp; NEW.condition := OLD.condition;
    NEW.description := OLD.description; NEW.whatsapp := OLD.whatsapp; NEW.images := OLD.images;
    IF NEW.status NOT IN ('removed','active') THEN NEW.status := OLD.status; END IF;
  ELSE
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
DECLARE p record; staff boolean := public.is_staff(auth.uid());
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
  NEW.requester_name := coalesce(p.full_name, OLD.requester_name); NEW.requester_batch := coalesce(p.batch, OLD.requester_batch);
  IF auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.item_name := OLD.item_name; NEW.category_slug := OLD.category_slug; NEW.urgency := OLD.urgency;
    NEW.max_budget := OLD.max_budget; NEW.description := OLD.description; NEW.whatsapp := OLD.whatsapp;
    IF NEW.status NOT IN ('removed','open') THEN NEW.status := OLD.status; END IF;
  ELSE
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

-- ============ SAVED ITEMS ============
CREATE TABLE public.saved_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE CASCADE,
  iso_id uuid REFERENCES public.iso_requests(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saved_one_target CHECK ((listing_id IS NOT NULL)::int + (iso_id IS NOT NULL)::int = 1)
);
CREATE UNIQUE INDEX saved_items_listing_uniq ON public.saved_items (user_id, listing_id) WHERE listing_id IS NOT NULL;
CREATE UNIQUE INDEX saved_items_iso_uniq ON public.saved_items (user_id, iso_id) WHERE iso_id IS NOT NULL;
GRANT SELECT, INSERT, DELETE ON public.saved_items TO authenticated;
GRANT ALL ON public.saved_items TO service_role;
ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own saved" ON public.saved_items FOR SELECT TO authenticated USING (public.is_campus_member() AND user_id = auth.uid());
CREATE POLICY "Members save" ON public.saved_items FOR INSERT TO authenticated WITH CHECK (public.is_campus_member() AND user_id = auth.uid());
CREATE POLICY "Members unsave" ON public.saved_items FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ============ WHATSAPP INQUIRY LOGS ============
CREATE TABLE public.whatsapp_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  iso_id uuid REFERENCES public.iso_requests(id) ON DELETE SET NULL,
  template text NOT NULL CHECK (template IN ('availability','negotiate','claim_freebie','custom','help_out','copy_phone')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX whatsapp_inquiries_created_idx ON public.whatsapp_inquiries (created_at DESC);
GRANT SELECT, INSERT ON public.whatsapp_inquiries TO authenticated;
GRANT ALL ON public.whatsapp_inquiries TO service_role;
ALTER TABLE public.whatsapp_inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members log own inquiries" ON public.whatsapp_inquiries FOR INSERT TO authenticated WITH CHECK (public.is_campus_member() AND user_id = auth.uid());
CREATE POLICY "Admins read inquiries" ON public.whatsapp_inquiries FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ============ APP SETTINGS ============
CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read settings" ON public.app_settings FOR SELECT TO authenticated USING (public.is_campus_member());
CREATE POLICY "Admins update settings" ON public.app_settings FOR UPDATE TO authenticated USING (public.is_campus_member() AND public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER app_settings_updated_at BEFORE UPDATE ON public.app_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
INSERT INTO public.app_settings (key, value) VALUES ('campus_notice', ''), ('posting_paused', 'false');

-- Block posting when admin pauses it
CREATE OR REPLACE FUNCTION public.check_posting_open()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT value FROM public.app_settings WHERE key = 'posting_paused') = 'true' AND NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'New posts are paused by the Student Council right now';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER listings_posting_open BEFORE INSERT ON public.listings FOR EACH ROW EXECUTE FUNCTION public.check_posting_open();
CREATE TRIGGER iso_posting_open BEFORE INSERT ON public.iso_requests FOR EACH ROW EXECUTE FUNCTION public.check_posting_open();

-- ============ ADMIN ANALYTICS ============
CREATE OR REPLACE FUNCTION public.admin_analytics()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE result json;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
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
GRANT EXECUTE ON FUNCTION public.admin_analytics() TO authenticated;
