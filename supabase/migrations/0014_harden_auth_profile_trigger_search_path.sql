-- Put pg_catalog first for the SECURITY DEFINER auth profile trigger.
alter function public.handle_new_user() set search_path = pg_catalog, public;
