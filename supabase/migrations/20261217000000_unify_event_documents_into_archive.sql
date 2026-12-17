-- ==============================================================================
-- UNIFY event_documents INTO group_archive_items
-- Adds event_id to group_archive_items so Archive and Event Media share one table.
-- ==============================================================================

ALTER TABLE public.group_archive_items
  ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.events(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_group_archive_event_id
  ON public.group_archive_items(event_id, is_deleted);

-- Upgrade any existing event:<uuid> tags into event_id
UPDATE public.group_archive_items g
SET event_id = (
  SELECT NULLIF(substring(t FROM '^event:([0-9a-fA-F-]+)$'), '')::uuid
  FROM unnest(g.tags) AS t
  WHERE t ~ '^event:[0-9a-fA-F-]+$'
  LIMIT 1
)
WHERE g.event_id IS NULL
  AND EXISTS (
    SELECT 1 FROM unnest(g.tags) AS t WHERE t ~ '^event:[0-9a-fA-F-]+$'
  );

-- Backfill existing event_documents rows into group_archive_items
INSERT INTO public.group_archive_items (
  group_id,
  event_id,
  title,
  category,
  branch_scope,
  media_type,
  file_url,
  document_year,
  uploaded_by,
  created_at,
  updated_at
)
SELECT
  ev.group_id,
  ed.event_id,
  ed.title,
  'admin_archives',
  'all',
  CASE
    WHEN lower(ed.file_url) ~ '(youtube\.com|youtu\.be)' THEN 'youtube'
    WHEN lower(ed.file_url) ~ '\.(jpg|jpeg|png|gif|webp|heic)(\?|$)' THEN 'image'
    WHEN lower(ed.file_url) ~ '\.pdf(\?|$)' THEN 'pdf'
    WHEN lower(ed.file_url) ~ 'drive\.google\.com' THEN 'link'
    ELSE 'doc'
  END,
  ed.file_url,
  EXTRACT(YEAR FROM ev.start_time)::int,
  ed.uploaded_by,
  ed.created_at,
  ed.created_at
FROM public.event_documents ed
JOIN public.events ev ON ev.id = ed.event_id
WHERE NOT EXISTS (
  SELECT 1
  FROM public.group_archive_items g
  WHERE g.event_id = ed.event_id
    AND g.file_url = ed.file_url
    AND g.is_deleted = FALSE
);

-- Allow unit/media/activity leaders to insert & manage event-linked items in group_archive_items
DROP POLICY IF EXISTS "Event leaders can insert event archive items" ON public.group_archive_items;
CREATE POLICY "Event leaders can insert event archive items"
ON public.group_archive_items FOR INSERT
TO authenticated
WITH CHECK (
  event_id IS NOT NULL
  AND group_id = (auth.jwt() -> 'app_metadata' ->> 'group_id')::UUID
  AND (auth.jwt() -> 'app_metadata' ->> 'role') IN (
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_serr_group',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'mas2oul_toswir',
    'mas2oul_nachatet',
    'configurator'
  )
);

DROP POLICY IF EXISTS "Event leaders can update event archive items" ON public.group_archive_items;
CREATE POLICY "Event leaders can update event archive items"
ON public.group_archive_items FOR UPDATE
TO authenticated
USING (
  event_id IS NOT NULL
  AND group_id = (auth.jwt() -> 'app_metadata' ->> 'group_id')::UUID
  AND (auth.jwt() -> 'app_metadata' ->> 'role') IN (
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_serr_group',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'mas2oul_toswir',
    'mas2oul_nachatet',
    'configurator'
  )
);

NOTIFY pgrst, 'reload schema';
