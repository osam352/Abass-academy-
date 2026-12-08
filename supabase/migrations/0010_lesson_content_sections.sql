-- Store lesson content as ordered, editable sections without changing existing lesson text.
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS content_sections jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'lessons_content_sections_is_array'
      AND conrelid = 'public.lessons'::regclass
  ) THEN
    ALTER TABLE public.lessons
      ADD CONSTRAINT lessons_content_sections_is_array
      CHECK (jsonb_typeof(content_sections) = 'array');
  END IF;
END
$$;
