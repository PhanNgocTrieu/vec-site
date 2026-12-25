-- Rows of a program frame are no longer merged or split (owner, 2026-12-25): a shared time
-- slot is made by adding a subrow.
drop function public.merge_program_item(uuid, boolean);
