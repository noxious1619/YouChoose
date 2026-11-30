-- Phase 1 (0001): Extensions check, enums, and updated_at trigger helper (docs/02 §2, §5.1).

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TYPE public.ingredient_unit AS ENUM ('g', 'ml', 'pcs', 'pinch');
CREATE TYPE public.plan_timeframe AS ENUM ('day', 'week', 'month');
CREATE TYPE public.tag_color AS ENUM (
  'leaf',
  'sky',
  'tomato',
  'sun',
  'tangerine',
  'grape',
  'bubblegum',
  'teal'
);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
