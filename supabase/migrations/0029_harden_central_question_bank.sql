-- ABASS ACADEMY — harden central question bank trigger/RPC functions.
-- Trigger functions need no elevated privileges; staff RLS applies to similarity lookup.
alter function public.question_bank_stamp() security invoker;
alter function public.question_bank_review_stamp() security invoker;
revoke all on function public.question_bank_stamp() from public, anon, authenticated;
revoke all on function public.question_bank_review_stamp() from public, anon, authenticated;
alter function public.bank_find_similar(text, int) security invoker;
