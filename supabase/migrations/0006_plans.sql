-- Phase 1 (0006): Meal plans, slots, triggers, RLS, and plan RPCs (docs/02 §3.8-3.9, §4, §5.1-5.2).

CREATE TABLE public.meal_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  timeframe public.plan_timeframe NOT NULL,
  num_days smallint NOT NULL CHECK (
    (timeframe = 'day' AND num_days = 1)
    OR (timeframe = 'week' AND num_days = 7)
    OR (timeframe = 'month' AND num_days = 30)
  ),
  start_date date NOT NULL CHECK (start_date BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'),
  end_date date GENERATED ALWAYS AS (start_date + (num_days - 1)) STORED,
  people_count smallint NOT NULL DEFAULT 1 CHECK (people_count BETWEEN 1 AND 20),
  template_id uuid NULL REFERENCES public.meal_templates(id) ON DELETE SET NULL,
  seed integer NOT NULL,
  checked_grocery_keys text[] NOT NULL DEFAULT '{}' CHECK (
    cardinality(checked_grocery_keys) <= 500
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meal_plans_id_user_uq UNIQUE (id, user_id)
);

CREATE INDEX meal_plans_user_updated_idx
  ON public.meal_plans (user_id, updated_at DESC);

CREATE TRIGGER set_meal_plans_updated_at
  BEFORE UPDATE ON public.meal_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.meal_plan_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  user_id uuid NOT NULL,
  day_index smallint NOT NULL CHECK (day_index BETWEEN 0 AND 29),
  position smallint NOT NULL CHECK (position >= 0),
  tag_id uuid NULL REFERENCES public.tags(id) ON DELETE SET NULL,
  tag_name text NOT NULL CHECK (char_length(tag_name) BETWEEN 1 AND 24),
  dish_id uuid NULL,
  CONSTRAINT meal_plan_slots_order_uq UNIQUE (plan_id, day_index, position),
  CONSTRAINT meal_plan_slots_plan_fk
    FOREIGN KEY (plan_id, user_id)
    REFERENCES public.meal_plans(id, user_id)
    ON DELETE CASCADE,
  -- NN-12 / AC-EDIT-06: Deleting a dish empties slots rather than deleting them (Postgres 15+ column-list).
  CONSTRAINT meal_plan_slots_dish_fk
    FOREIGN KEY (dish_id, user_id)
    REFERENCES public.dishes(id, user_id)
    ON DELETE SET NULL (dish_id)
);

CREATE INDEX meal_plan_slots_plan_order_idx
  ON public.meal_plan_slots (plan_id, day_index, position);

CREATE INDEX meal_plan_slots_dish_id_idx
  ON public.meal_plan_slots (dish_id);

CREATE OR REPLACE FUNCTION public.touch_plan_on_slot_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_plan_id uuid := COALESCE(NEW.plan_id, OLD.plan_id);
BEGIN
  UPDATE public.meal_plans
  SET updated_at = now()
  WHERE id = v_plan_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER touch_plan_on_slot_change
  AFTER INSERT OR UPDATE OR DELETE ON public.meal_plan_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_plan_on_slot_change();

ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plan_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY meal_plans_select_own ON public.meal_plans FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY meal_plans_insert_own ON public.meal_plans FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      template_id IS NULL
      OR EXISTS (SELECT 1 FROM public.meal_templates mt WHERE mt.id = template_id)
    )
  );
CREATE POLICY meal_plans_update_own ON public.meal_plans FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY meal_plans_delete_own ON public.meal_plans FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY meal_plan_slots_select_own ON public.meal_plan_slots FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY meal_plan_slots_insert_own ON public.meal_plan_slots FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (tag_id IS NULL OR EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id))
  );
CREATE POLICY meal_plan_slots_update_own ON public.meal_plan_slots FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (tag_id IS NULL OR EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id))
  );
CREATE POLICY meal_plan_slots_delete_own ON public.meal_plan_slots FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.create_meal_plan(p_plan jsonb, p_slots jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_plan_count integer;
  v_plan_id uuid;
  v_num_days smallint;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: slots must be a JSON array'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO v_plan_count
  FROM public.meal_plans
  WHERE user_id = v_user_id;

  IF v_plan_count >= 100 THEN
    RAISE EXCEPTION 'LIMIT_REACHED: plans'
      USING ERRCODE = 'check_violation', DETAIL = 'plans:100';
  END IF;

  v_num_days := (p_plan ->> 'numDays')::smallint;

  INSERT INTO public.meal_plans (
    user_id,
    name,
    timeframe,
    num_days,
    start_date,
    people_count,
    template_id,
    seed
  )
  VALUES (
    v_user_id,
    p_plan ->> 'name',
    (p_plan ->> 'timeframe')::public.plan_timeframe,
    v_num_days,
    (p_plan ->> 'startDate')::date,
    COALESCE((p_plan ->> 'peopleCount')::smallint, 1),
    NULLIF(p_plan ->> 'templateId', '')::uuid,
    (p_plan ->> 'seed')::integer
  )
  RETURNING id INTO v_plan_id;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_slots) AS elem(item)
    WHERE (elem.item ->> 'dayIndex')::smallint < 0
       OR (elem.item ->> 'dayIndex')::smallint >= v_num_days
  ) THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: dayIndex out of range for plan numDays'
      USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.meal_plan_slots (
    plan_id,
    user_id,
    day_index,
    position,
    tag_id,
    tag_name,
    dish_id
  )
  SELECT
    v_plan_id,
    v_user_id,
    (elem.item ->> 'dayIndex')::smallint,
    (elem.item ->> 'position')::smallint,
    NULLIF(elem.item ->> 'tagId', '')::uuid,
    elem.item ->> 'tagName',
    NULLIF(elem.item ->> 'dishId', '')::uuid
  FROM jsonb_array_elements(p_slots) AS elem(item);

  RETURN v_plan_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_slot_dishes(
  p_plan_id uuid,
  p_assignments jsonb,
  p_seed integer DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_updated integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_assignments IS NULL OR jsonb_typeof(p_assignments) <> 'array' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: assignments must be a JSON array'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.meal_plans mp
    WHERE mp.id = p_plan_id AND mp.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'no_data_found';
  END IF;

  WITH payload AS (
    SELECT
      (elem.item ->> 'slotId')::uuid AS slot_id,
      NULLIF(elem.item ->> 'dishId', '')::uuid AS dish_id
    FROM jsonb_array_elements(p_assignments) AS elem(item)
  )
  UPDATE public.meal_plan_slots AS s
  SET dish_id = p.dish_id
  FROM payload p
  WHERE s.id = p.slot_id
    AND s.plan_id = p_plan_id
    AND s.user_id = v_user_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF p_seed IS NOT NULL THEN
    UPDATE public.meal_plans
    SET seed = p_seed
    WHERE id = p_plan_id AND user_id = v_user_id;
  END IF;

  RETURN v_updated;
END;
$$;
