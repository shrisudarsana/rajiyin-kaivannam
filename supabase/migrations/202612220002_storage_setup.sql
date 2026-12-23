-- ==============================================================================
-- RAJIYIN KAIVANNAM — Phase 2 Supabase Storage Configuration
-- Migration: 202612220002_storage_setup.sql
--
-- Buckets:
--   1. `rajiyin-kolams` (PUBLIC)
--      Stores ONLY published original photographs and optional thumbnails.
--      Paths: originals/<folder>/<timestamp>-<uuid>-<sanitized-filename>
--             thumbnails/<folder>/<timestamp>-<uuid>-<sanitized-filename>
--
--   2. `rajiyin-kolams-drafts` (PRIVATE)
--      Stores unpublished draft photographs strictly inaccessible to the public.
--      Even direct object URLs are disabled on private buckets.
--      Paths: drafts/<folder>/<timestamp>-<uuid>-<sanitized-filename>
--
-- Security notes:
--   * Public visitors can read only `originals/` and `thumbnails/` in `rajiyin-kolams`.
--   * `rajiyin-kolams-drafts` is strictly admin-only for SELECT, INSERT, UPDATE, DELETE.
--   * `uploadService.ts` always uses `upsert: false` to prevent accidental overwrites.
--   * Publishing copies exact raw bytes from private draft storage to public storage
--     before updating the DB row and removing the old draft object.
-- ==============================================================================

-- 1. Public bucket for PUBLISHED artworks
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'rajiyin-kolams',
  'rajiyin-kolams',
  true,
  26214400, -- 25 MB per original photograph
  array[
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/heic',
    'image/heif'
  ]
)
on conflict (id) do update
set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Private bucket for UNPUBLISHED DRAFT artworks
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'rajiyin-kolams-drafts',
  'rajiyin-kolams-drafts',
  false, -- STRICTLY PRIVATE
  26214400, -- 25 MB per original photograph
  array[
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/heic',
    'image/heif'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policies for PUBLIC bucket (`rajiyin-kolams`)
drop policy if exists "kolams_public_read_published" on storage.objects;
create policy "kolams_public_read_published"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'rajiyin-kolams'
    and (
      (storage.foldername(name))[1] in ('originals', 'thumbnails')
      or public.is_admin()
    )
  );

drop policy if exists "kolams_admin_insert" on storage.objects;
create policy "kolams_admin_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'rajiyin-kolams'
    and public.is_admin()
  );

drop policy if exists "kolams_admin_update" on storage.objects;
create policy "kolams_admin_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'rajiyin-kolams'
    and public.is_admin()
  )
  with check (
    bucket_id = 'rajiyin-kolams'
    and public.is_admin()
  );

drop policy if exists "kolams_admin_delete" on storage.objects;
create policy "kolams_admin_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'rajiyin-kolams'
    and public.is_admin()
  );

-- Policies for PRIVATE drafts bucket (`rajiyin-kolams-drafts`)
drop policy if exists "kolams_drafts_admin_select" on storage.objects;
create policy "kolams_drafts_admin_select"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'rajiyin-kolams-drafts'
    and public.is_admin()
  );

drop policy if exists "kolams_drafts_admin_insert" on storage.objects;
create policy "kolams_drafts_admin_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'rajiyin-kolams-drafts'
    and public.is_admin()
  );

drop policy if exists "kolams_drafts_admin_update" on storage.objects;
create policy "kolams_drafts_admin_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'rajiyin-kolams-drafts'
    and public.is_admin()
  )
  with check (
    bucket_id = 'rajiyin-kolams-drafts'
    and public.is_admin()
  );

drop policy if exists "kolams_drafts_admin_delete" on storage.objects;
create policy "kolams_drafts_admin_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'rajiyin-kolams-drafts'
    and public.is_admin()
  );
