-- Phase 1 (0004): Dishes, ingredients, dish tags, RLS, and atomic save_dish RPC (docs/02 §3.3-3.5, §4, §5.2).

CREATE TABLE public.dishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  name_normalized text NOT NULL CHECK (
    name_normalized = btrim(name_normalized) AND char_length(name_normalized) >= 1
  ),
  instructions text NULL CHECK (instructions IS NULL OR char_length(instructions) <= 8000),
  youtube_url text NULL CHECK (youtube_url IS NULL OR char_length(youtube_url) <= 200),
  youtube_video_id text NULL CHECK (
    youtube_video_id IS NULL OR youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'
  ),
  image_path text NULL CHECK (image_path IS NULL OR char_length(image_path) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dishes_youtube_pair_chk CHECK ((youtube_url IS NULL) = (youtube_video_id IS NULL)),
  CONSTRAINT dishes_id_user_id_uq UNIQUE (id, user_id)
);

CREATE INDEX dishes_user_created_idx
  ON public.dishes (user_id, created_at DESC);

CREATE TRIGGER set_dishes_updated_at
  BEFORE UPDATE ON public.dishes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.dish_ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dish_id uuid NOT NULL,
  user_id uuid NOT NULL,
  position smallint NOT NULL CHECK (position >= 0),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  name_normalized text NOT NULL CHECK (
    name_normalized = btrim(name_normalized) AND char_length(name_normalized) >= 1
  ),
  -- NN-03 / NN-04 / AC-DISH-03: base-1 quantity; pinch always stored with quantity = 1.
  quantity numeric(8,3) NOT NULL CHECK (
    quantity >= 0.001 AND (unit <> 'pinch' OR quantity = 1)
  ),
  unit public.ingredient_unit NOT NULL,
  CONSTRAINT dish_ingredients_dish_pos_uq UNIQUE (dish_id, position),
  CONSTRAINT dish_ingredients_dish_fk
    FOREIGN KEY (dish_id, user_id)
    REFERENCES public.dishes(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX dish_ingredients_user_norm_idx
  ON public.dish_ingredients (user_id, name_normalized);

CREATE TABLE public.dish_tags (
  dish_id uuid NOT NULL,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  PRIMARY KEY (dish_id, tag_id),
  CONSTRAINT dish_tags_dish_fk
    FOREIGN KEY (dish_id, user_id)
    REFERENCES public.dishes(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX dish_tags_tag_id_idx
  ON public.dish_tags (tag_id);

ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dish_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dish_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY dishes_select_own ON public.dishes FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY dishes_insert_own ON public.dishes FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY dishes_update_own ON public.dishes FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY dishes_delete_own ON public.dishes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY dish_ingredients_select_own ON public.dish_ingredients FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY dish_ingredients_insert_own ON public.dish_ingredients FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY dish_ingredients_update_own ON public.dish_ingredients FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY dish_ingredients_delete_own ON public.dish_ingredients FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY dish_tags_select_own ON public.dish_tags FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY dish_tags_insert_own ON public.dish_tags FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id)
  );
CREATE POLICY dish_tags_delete_own ON public.dish_tags FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.save_dish(
  p_dish_id uuid DEFAULT NULL,
  p_name text DEFAULT NULL,
  p_name_normalized text DEFAULT NULL,
  p_instructions text DEFAULT NULL,
  p_youtube_url text DEFAULT NULL,
  p_youtube_video_id text DEFAULT NULL,
  p_tag_ids uuid[] DEFAULT '{}'::uuid[],
  p_ingredients jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_dish_id uuid;
  v_dish_count integer;
  v_ing_count integer;
  v_tag_ids uuid[];
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_ingredients IS NULL OR jsonb_typeof(p_ingredients) <> 'array' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: ingredients must be a JSON array'
      USING ERRCODE = 'check_violation';
  END IF;

  v_ing_count := jsonb_array_length(p_ingredients);
  IF v_ing_count < 1 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: at least 1 ingredient is required'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_ing_count > 40 THEN
    RAISE EXCEPTION 'LIMIT_REACHED: ingredients'
      USING ERRCODE = 'check_violation', DETAIL = 'ingredients:40';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT t_id), '{}'::uuid[])
  INTO v_tag_ids
  FROM unnest(COALESCE(p_tag_ids, '{}'::uuid[])) AS t_id;

  IF COALESCE(cardinality(v_tag_ids), 0) > 8 THEN
    RAISE EXCEPTION 'LIMIT_REACHED: tags_per_dish'
      USING ERRCODE = 'check_violation', DETAIL = 'tags_per_dish:8';
  END IF;

  IF COALESCE(cardinality(v_tag_ids), 0) > 0 THEN
    IF EXISTS (
      SELECT 1
      FROM unnest(v_tag_ids) AS req(id)
      WHERE NOT EXISTS (SELECT 1 FROM public.tags t WHERE t.id = req.id)
    ) THEN
      RAISE EXCEPTION 'INVALID_REFERENCE: tagIds'
        USING ERRCODE = 'foreign_key_violation', DETAIL = 'tagIds';
    END IF;
  END IF;

  IF p_dish_id IS NULL THEN
    SELECT count(*) INTO v_dish_count
    FROM public.dishes
    WHERE user_id = v_user_id;

    IF v_dish_count >= 500 THEN
      RAISE EXCEPTION 'LIMIT_REACHED: dishes'
        USING ERRCODE = 'check_violation', DETAIL = 'dishes:500';
    END IF;

    INSERT INTO public.dishes (
      user_id,
      name,
      name_normalized,
      instructions,
      youtube_url,
      youtube_video_id
    )
    VALUES (
      v_user_id,
      p_name,
      p_name_normalized,
      p_instructions,
      p_youtube_url,
      p_youtube_video_id
    )
    RETURNING id INTO v_dish_id;
  ELSE
    UPDATE public.dishes
    SET
      name = p_name,
      name_normalized = p_name_normalized,
      instructions = p_instructions,
      youtube_url = p_youtube_url,
      youtube_video_id = p_youtube_video_id
    WHERE id = p_dish_id
      AND user_id = v_user_id
    RETURNING id INTO v_dish_id;

    IF v_dish_id IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'no_data_found';
    END IF;

    DELETE FROM public.dish_ingredients
    WHERE dish_id = v_dish_id AND user_id = v_user_id;

    DELETE FROM public.dish_tags
    WHERE dish_id = v_dish_id AND user_id = v_user_id;
  END IF;

  INSERT INTO public.dish_ingredients (
    dish_id,
    user_id,
    position,
    name,
    name_normalized,
    quantity,
    unit
  )
  SELECT
    v_dish_id,
    v_user_id,
    (elem.ordinality - 1)::smallint,
    elem.item ->> 'name',
    elem.item ->> 'nameNormalized',
    CASE
      WHEN (elem.item ->> 'unit')::public.ingredient_unit = 'pinch' THEN 1::numeric(8,3)
      ELSE (elem.item ->> 'quantity')::numeric(8,3)
    END,
    (elem.item ->> 'unit')::public.ingredient_unit
  FROM jsonb_array_elements(p_ingredients) WITH ORDINALITY AS elem(item, ordinality);

  IF COALESCE(cardinality(v_tag_ids), 0) > 0 THEN
    INSERT INTO public.dish_tags (dish_id, tag_id, user_id)
    SELECT v_dish_id, t_id, v_user_id
    FROM unnest(v_tag_ids) AS t_id;
  END IF;

  RETURN v_dish_id;
END;
$$;
