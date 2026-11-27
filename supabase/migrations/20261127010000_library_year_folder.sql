-- Add document_year and folder_name to group_archive_items for folder & year-based archive browsing
ALTER TABLE public.group_archive_items
  ADD COLUMN IF NOT EXISTS document_year INTEGER,
  ADD COLUMN IF NOT EXISTS folder_name TEXT;

CREATE INDEX IF NOT EXISTS idx_group_archive_year_folder
  ON public.group_archive_items(group_id, document_year, folder_name, is_deleted);
