-- ==============================================================================
-- RAJIYIN KAIVANNAM — Phase 2.1 Security & Data-Flow Hardening
-- Migration: 202612230001_draft_privacy_and_year_collections.sql
--
-- Incremental migration for projects that already ran 202612220001 & 202612220002.
-- DO NOT run automatically — review and run manually in Supabase SQL Editor.
--
-- Changes:
--   1. Creates PRIVATE storage bucket `rajiyin-kolams-drafts` (admin-only RLS).
--   2. Adds `storage_bucket` column on `public.artworks` so each row explicitly
--      tracks whether its original bytes live in private drafts or public storage.
--   3. Allows `image_url` to be NULL for unpublished drafts (required when
--      `publication_status = 'published'`), so drafts never need a public URL.
--   4. Updates `ensure_year_collection()` so new year collections start as `draft`.
--   5. Adds `sync_year_collection_publication()` trigger on `public.artworks` so
--      year collections are automatically `published` ONLY while they contain
--      at least one published artwork (and revert to `draft` otherwise).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PRIVATE DRAFT STORAGE BUCKET (`rajiyin-kolams-drafts`)
-- ------------------------------------------------------------------------------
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
  false, -- STRICTLY PRIVATE: direct public URLs are disabled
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

-- Private drafts bucket: ONLY authenticated administrators may read, upload, update, or delete.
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

-- Tighten public bucket SELECT policy to published paths only (originals/ & thumbnails/).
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

-- ------------------------------------------------------------------------------
-- 2. ARTWORKS STORAGE BUCKET TRACKING & DRAFT NULLABLE PUBLIC URL
-- ------------------------------------------------------------------------------
alter table public.artworks
  add column if not exists storage_bucket text not null default 'rajiyin-kolams';

alter table public.artworks
  drop constraint if exists artworks_storage_bucket_check;

alter table public.artworks
  add constraint artworks_storage_bucket_check
  check (storage_bucket in ('rajiyin-kolams', 'rajiyin-kolams-drafts'));

-- Allow NULL `image_url` on unpublished drafts so drafts never hold a fake public URL.
alter table public.artworks
  alter column image_url drop not null;

-- Remove any previous inline check on image_url if it existed with default name,
-- then enforce that published artworks MUST have a non-empty public image_url.
alter table public.artworks
  drop constraint if exists artworks_image_url_check;

alter table public.artworks
  drop constraint if exists artworks_published_requires_image_url;

alter table public.artworks
  add constraint artworks_published_requires_image_url
  check (
    (publication_status = 'published' and image_url is not null and char_length(trim(image_url)) > 0)
    or (publication_status <> 'published' and (image_url is null or char_length(trim(image_url)) > 0))
  );

-- ------------------------------------------------------------------------------
-- 3. YEAR COLLECTION PUBLICATION LIFECYCLE
--    * New year collections start as `draft` (hidden from public visitors).
--    * A year collection becomes `published` automatically ONLY when it holds
--      at least one published artwork, and reverts to `draft` if none remain.
--    * Permanent special collections (e.g. Earlier Creations) are unaffected.
-- ------------------------------------------------------------------------------
create or replace function public.ensure_year_collection(p_year integer)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if p_year is null or p_year < 1900 or p_year > 2200 then
    raise exception 'Invalid year provided for collection assignment: %', p_year;
  end if;

  select id into v_id
  from public.collections
  where collection_type = 'year'
    and year = p_year
  limit 1;

  if v_id is not null then
    return v_id;
  end if;

  if not public.is_admin() then
    raise exception 'Only authorised administrators may create year collections.';
  end if;

  insert into public.collections (
    name,
    tamil_name,
    description,
    collection_type,
    year,
    is_permanent,
    display_order,
    publication_status
  )
  values (
    p_year::text,
    p_year::text || ' தொகுப்பு',
    'Archive collection for artworks recorded in ' || p_year::text || '.',
    'year',
    p_year,
    false,
    greatest(0, 2200 - p_year),
    'draft' -- Remains hidden until at least one artwork in this year is published
  )
  on conflict do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
    from public.collections
    where collection_type = 'year'
      and year = p_year
    limit 1;
  end if;

  return v_id;
end;
$$;

create or replace function public.sync_year_collection_status(p_collection_id uuid)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_type text;
  v_has_published boolean;
begin
  if p_collection_id is null then
    return;
  end if;

  select collection_type into v_type
  from public.collections
  where id = p_collection_id;

  -- Only year-based collections auto-toggle between draft and published.
  if v_type is distinct from 'year' then
    return;
  end if;

  select exists (
    select 1
    from public.artworks
    where collection_id = p_collection_id
      and publication_status = 'published'
  ) into v_has_published;

  update public.collections
  set publication_status = case when v_has_published then 'published' else 'draft' end
  where id = p_collection_id
    and publication_status is distinct from (case when v_has_published then 'published' else 'draft' end);
end;
$$;

create or replace function public.trg_sync_year_collection_publication()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  -- Separate TG_OP branches so OLD is never read on INSERT and NEW never read on DELETE.
  if tg_op = 'INSERT' then
    perform public.sync_year_collection_status(new.collection_id);
    return new;
  elsif tg_op = 'DELETE' then
    perform public.sync_year_collection_status(old.collection_id);
    return old;
  else
    if old.collection_id is distinct from new.collection_id then
      perform public.sync_year_collection_status(old.collection_id);
    end if;
    perform public.sync_year_collection_status(new.collection_id);
    return new;
  end if;
end;
$$;

drop trigger if exists trg_sync_year_collection_publication on public.artworks;
create trigger trg_sync_year_collection_publication
  after insert or update of publication_status, collection_id or delete
  on public.artworks
  for each row
  execute function public.trg_sync_year_collection_publication();

-- Reconcile any existing empty year collections safely (sets them back to `draft`).
update public.collections c
set publication_status = 'draft'
where c.collection_type = 'year'
  and c.publication_status = 'published'
  and not exists (
    select 1
    from public.artworks a
    where a.collection_id = c.id
      and a.publication_status = 'published'
  );
