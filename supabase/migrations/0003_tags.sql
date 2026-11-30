-- Phase 1 (0003): Tags table, system tag seed, collision trigger, and RLS (docs/02 §3.2, §4, §8).

CREATE TABLE public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 24 AND name !~ '[[:cntrl:]]'),
  name_normalized text NOT NULL CHECK (
    name_normalized = btrim(name_normalized) AND char_length(name_normalized) >= 1
  ),
  color public.tag_color NOT NULL,
  system_rank smallint NULL CHECK (
    (user_id IS NULL) = (system_rank IS NOT NULL)
    AND (system_rank IS NULL OR system_rank BETWEEN 1 AND 6)
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX tags_system_name_uq
  ON public.tags (name_normalized)
  WHERE user_id IS NULL;

CREATE UNIQUE INDEX tags_user_name_uq
  ON public.tags (user_id, name_normalized)
  WHERE user_id IS NOT NULL;

CREATE INDEX tags_user_id_idx
  ON public.tags (user_id);

CREATE OR REPLACE FUNCTION public.tags_block_system_name_collision()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM public.tags t
      WHERE t.user_id IS NULL
        AND t.name_normalized = NEW.name_normalized
    ) THEN
      RAISE EXCEPTION 'TAG_NAME_TAKEN'
        USING ERRCODE = 'unique_violation',
              DETAIL = 'Custom tag name collides with a built-in system tag';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER tags_block_system_name_collision
  BEFORE INSERT OR UPDATE ON public.tags
  FOR EACH ROW
  EXECUTE FUNCTION public.tags_block_system_name_collision();

-- Fixed-ID system tags (docs/02 §8). Created in migration rather than seed.sql.
INSERT INTO public.tags (id, user_id, name, name_normalized, color, system_rank)
VALUES
  ('00000000-0000-4000-8000-000000000001', NULL, 'Heavy Meal', 'heavy meal', 'tomato', 1),
  ('00000000-0000-4000-8000-000000000002', NULL, 'Light Meal', 'light meal', 'leaf', 2),
  ('00000000-0000-4000-8000-000000000003', NULL, 'Heavy Snack', 'heavy snack', 'tangerine', 3),
  ('00000000-0000-4000-8000-000000000004', NULL, 'Light Snack', 'light snack', 'sun', 4),
  ('00000000-0000-4000-8000-000000000005', NULL, 'Shake', 'shake', 'grape', 5),
  ('00000000-0000-4000-8000-000000000006', NULL, 'Juice', 'juice', 'sky', 6)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;

-- Anon can read system rows only (used by GET /api/health keep-alive check).
CREATE POLICY tags_select_anon_system
  ON public.tags
  FOR SELECT
  TO anon
  USING (user_id IS NULL);

CREATE POLICY tags_select_visible
  ON public.tags
  FOR SELECT
  TO authenticated
  USING (user_id IS NULL OR user_id = (SELECT auth.uid()));

CREATE POLICY tags_insert_own
  ON public.tags
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id IS NOT NULL AND user_id = (SELECT auth.uid()));

CREATE POLICY tags_update_own
  ON public.tags
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id IS NOT NULL AND user_id = (SELECT auth.uid()));

CREATE POLICY tags_delete_own
  ON public.tags
  FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));
