-- Phase 1 (0005): Meal templates, slots, RPCs, and signup starter template (docs/02 §3.6-3.7, §4, §5.2, §7).

CREATE TABLE public.meal_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  name_normalized text NOT NULL CHECK (
    name_normalized = btrim(name_normalized) AND char_length(name_normalized) >= 1
  ),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meal_templates_id_user_uq UNIQUE (id, user_id),
  CONSTRAINT meal_templates_user_name_uq UNIQUE (user_id, name_normalized)
);

CREATE UNIQUE INDEX meal_templates_one_default_uq
  ON public.meal_templates (user_id)
  WHERE is_default;

CREATE TRIGGER set_meal_templates_updated_at
  BEFORE UPDATE ON public.meal_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.meal_template_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL,
  user_id uuid NOT NULL,
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 11),
  -- AC-TAG-04: Prevent deleting any custom tag still referenced by a template.
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE RESTRICT,
  CONSTRAINT meal_template_slots_pos_uq UNIQUE (template_id, position),
  CONSTRAINT meal_template_slots_template_fk
    FOREIGN KEY (template_id, user_id)
    REFERENCES public.meal_templates(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX meal_template_slots_tag_id_idx
  ON public.meal_template_slots (tag_id);

ALTER TABLE public.meal_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_template_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY meal_templates_select_own ON public.meal_templates FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY meal_templates_insert_own ON public.meal_templates FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY meal_templates_update_own ON public.meal_templates FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY meal_templates_delete_own ON public.meal_templates FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY meal_template_slots_select_own ON public.meal_template_slots FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY meal_template_slots_insert_own ON public.meal_template_slots FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id)
  );
CREATE POLICY meal_template_slots_update_own ON public.meal_template_slots FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id)
  );
CREATE POLICY meal_template_slots_delete_own ON public.meal_template_slots FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.save_template(
  p_template_id uuid DEFAULT NULL,
  p_name text DEFAULT NULL,
  p_name_normalized text DEFAULT NULL,
  p_is_default boolean DEFAULT false,
  p_tag_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_template_id uuid;
  v_template_count integer;
  v_slot_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'insufficient_privilege';
  END IF;

  v_slot_count := COALESCE(cardinality(p_tag_ids), 0);
  IF v_slot_count < 1 OR v_slot_count > 12 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: template slots must be between 1 and 12'
      USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_tag_ids) AS req(id)
    WHERE NOT EXISTS (SELECT 1 FROM public.tags t WHERE t.id = req.id)
  ) THEN
    RAISE EXCEPTION 'INVALID_REFERENCE: tagIds'
      USING ERRCODE = 'foreign_key_violation', DETAIL = 'tagIds';
  END IF;

  IF COALESCE(p_is_default, false) THEN
    UPDATE public.meal_templates
    SET is_default = false
    WHERE user_id = v_user_id
      AND is_default
      AND (p_template_id IS NULL OR id <> p_template_id);
  END IF;

  IF p_template_id IS NULL THEN
    SELECT count(*) INTO v_template_count
    FROM public.meal_templates
    WHERE user_id = v_user_id;

    IF v_template_count >= 10 THEN
      RAISE EXCEPTION 'LIMIT_REACHED: templates'
        USING ERRCODE = 'check_violation', DETAIL = 'templates:10';
    END IF;

    INSERT INTO public.meal_templates (
      user_id,
      name,
      name_normalized,
      is_default
    )
    VALUES (
      v_user_id,
      p_name,
      p_name_normalized,
      COALESCE(p_is_default, false)
    )
    RETURNING id INTO v_template_id;
  ELSE
    UPDATE public.meal_templates
    SET
      name = p_name,
      name_normalized = p_name_normalized,
      is_default = COALESCE(p_is_default, false)
    WHERE id = p_template_id
      AND user_id = v_user_id
    RETURNING id INTO v_template_id;

    IF v_template_id IS NULL THEN
      RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'no_data_found';
    END IF;

    DELETE FROM public.meal_template_slots
    WHERE template_id = v_template_id AND user_id = v_user_id;
  END IF;

  -- AC-TPL-03: Guarantee one default template exists whenever the user has >= 1 template.
  IF NOT EXISTS (
    SELECT 1
    FROM public.meal_templates
    WHERE user_id = v_user_id AND is_default
  ) THEN
    UPDATE public.meal_templates
    SET is_default = true
    WHERE id = v_template_id AND user_id = v_user_id;
  END IF;

  INSERT INTO public.meal_template_slots (template_id, user_id, position, tag_id)
  SELECT v_template_id, v_user_id, (elem.ordinality - 1)::smallint, elem.tag_id
  FROM unnest(p_tag_ids) WITH ORDINALITY AS elem(tag_id, ordinality);

  RETURN v_template_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_template(p_template_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_was_default boolean;
  v_next_default_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'insufficient_privilege';
  END IF;

  DELETE FROM public.meal_templates
  WHERE id = p_template_id
    AND user_id = v_user_id
  RETURNING is_default INTO v_was_default;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'no_data_found';
  END IF;

  IF v_was_default THEN
    SELECT id INTO v_next_default_id
    FROM public.meal_templates
    WHERE user_id = v_user_id
    ORDER BY updated_at DESC, created_at DESC
    LIMIT 1;

    IF v_next_default_id IS NOT NULL THEN
      UPDATE public.meal_templates
      SET is_default = true
      WHERE id = v_next_default_id
        AND user_id = v_user_id;
    END IF;
  END IF;
END;
$$;

-- Redefine signup handler now that meal_templates and tags exist (docs/02 §7, §10).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_name text;
  v_display_name text;
  v_template_id uuid;
BEGIN
  v_raw_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'display_name'), '')
  );

  IF v_raw_name IS NOT NULL THEN
    v_display_name := left(v_raw_name, 40);
  END IF;

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, v_display_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.meal_templates (user_id, name, name_normalized, is_default)
  VALUES (NEW.id, 'Standard day', 'standard day', true)
  ON CONFLICT (user_id, name_normalized) DO NOTHING
  RETURNING id INTO v_template_id;

  IF v_template_id IS NOT NULL THEN
    INSERT INTO public.meal_template_slots (template_id, user_id, position, tag_id)
    VALUES
      (v_template_id, NEW.id, 0, '00000000-0000-4000-8000-000000000002'), -- Light Meal
      (v_template_id, NEW.id, 1, '00000000-0000-4000-8000-000000000001'), -- Heavy Meal
      (v_template_id, NEW.id, 2, '00000000-0000-4000-8000-000000000004'), -- Light Snack
      (v_template_id, NEW.id, 3, '00000000-0000-4000-8000-000000000001'); -- Heavy Meal
  END IF;

  RETURN NEW;
END;
$$;
