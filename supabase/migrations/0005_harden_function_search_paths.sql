-- Harden fixed search paths for helper functions.
-- These functions only use built-in pg_catalog routines and trigger fields.
ALTER FUNCTION public.lesson_progress_stamp() SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.norm_ar(text) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.touch_updated_at() SET search_path = pg_catalog, pg_temp;
