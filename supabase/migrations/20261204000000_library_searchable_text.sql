-- Add searchable_text column to group_archive_items for full-text search across PDF, image, and document contents
ALTER TABLE public.group_archive_items
  ADD COLUMN IF NOT EXISTS searchable_text TEXT;

NOTIFY pgrst, 'reload schema';
