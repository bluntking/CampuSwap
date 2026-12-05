-- Lost & Found board table, indexes, RLS policies, and guard trigger

CREATE TABLE IF NOT EXISTS public.lost_found_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  poster_name text NOT NULL DEFAULT '',
  poster_batch text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('lost', 'found')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 90),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 120),
  happened_at date,
  whatsapp text NOT NULL CHECK (whatsapp ~ '^[6-9][0-9]{9}$'),
  images text[] NOT NULL DEFAULT '{}' CHECK (cardinality(images) <= 4),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'removed')),
  removed_reason text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lost_found_status_updated_idx
  ON public.lost_found_posts (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS lost_found_user_created_idx
  ON public.lost_found_posts (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lost_found_posts TO authenticated;
GRANT ALL ON public.lost_found_posts TO service_role;

ALTER TABLE public.lost_found_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read visible lost found posts" ON public.lost_found_posts;
CREATE POLICY "Members read visible lost found posts" ON public.lost_found_posts
  FOR SELECT TO authenticated
  USING (
    public.is_campus_member()
    AND (status = 'open' OR user_id = auth.uid() OR public.is_current_user_staff())
  );

DROP POLICY IF EXISTS "Members create own lost found posts" ON public.lost_found_posts;
CREATE POLICY "Members create own lost found posts" ON public.lost_found_posts
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_campus_member()
    AND user_id = auth.uid()
    AND status = 'open'
  );

DROP POLICY IF EXISTS "Owners and staff update lost found posts" ON public.lost_found_posts;
CREATE POLICY "Owners and staff update lost found posts" ON public.lost_found_posts
  FOR UPDATE TO authenticated
  USING (
    public.is_campus_member()
    AND (user_id = auth.uid() OR public.is_current_user_staff())
  );

DROP POLICY IF EXISTS "Owners and staff delete lost found posts" ON public.lost_found_posts;
CREATE POLICY "Owners and staff delete lost found posts" ON public.lost_found_posts
  FOR DELETE TO authenticated
  USING (
    public.is_campus_member()
    AND (user_id = auth.uid() OR public.is_current_user_staff())
  );

CREATE OR REPLACE FUNCTION public.lost_found_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p record;
  staff boolean := public.is_current_user_staff();
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT full_name, batch INTO p FROM public.profiles WHERE id = NEW.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Complete your profile before posting'; END IF;
    NEW.poster_name := p.full_name;
    NEW.poster_batch := p.batch;
    NEW.status := 'open';
    NEW.resolved_at := NULL;
    NEW.removed_reason := NULL;
    NEW.created_at := now();
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  NEW.poster_name := OLD.poster_name;
  NEW.poster_batch := OLD.poster_batch;

  IF auth.uid() IS DISTINCT FROM OLD.user_id THEN
    IF NOT staff THEN RAISE EXCEPTION 'Not allowed'; END IF;
    NEW.kind := OLD.kind;
    NEW.title := OLD.title;
    NEW.description := OLD.description;
    NEW.location := OLD.location;
    NEW.happened_at := OLD.happened_at;
    NEW.whatsapp := OLD.whatsapp;
    NEW.images := OLD.images;
    IF NEW.status NOT IN ('removed', 'open') THEN NEW.status := OLD.status; END IF;
  ELSE
    IF OLD.status = 'removed' AND NEW.status <> 'removed' AND NOT staff THEN
      RAISE EXCEPTION 'This post was removed by a moderator';
    END IF;
    IF NEW.status = 'removed' AND OLD.status <> 'removed' AND NOT staff THEN
      NEW.status := OLD.status;
    END IF;
  END IF;

  IF NEW.status = 'resolved' AND OLD.status <> 'resolved' THEN
    NEW.resolved_at := now();
  END IF;
  IF NEW.status = 'open' THEN
    NEW.resolved_at := NULL;
    NEW.removed_reason := NULL;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lost_found_posts_guard ON public.lost_found_posts;
CREATE TRIGGER lost_found_posts_guard
  BEFORE INSERT OR UPDATE ON public.lost_found_posts
  FOR EACH ROW EXECUTE FUNCTION public.lost_found_guard();
