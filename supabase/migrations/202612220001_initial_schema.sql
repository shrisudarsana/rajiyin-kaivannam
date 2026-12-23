-- ==============================================================================
-- RAJIYIN KAIVANNAM — Phase 2 Initial Database Schema
-- Migration: 202612220001_initial_schema.sql
--
-- IMPORTANT:
--   * Execute this file FIRST, before 202612220002_storage_setup.sql.
--   * No fake artwork rows or invented historical dates are inserted.
--   * Only the permanent "Earlier Creations" special collection is seeded.
--   * All mutating operations are protected by server-side Row Level Security
--     verified against `public.admin_users`.
-- ==============================================================================

-- gen_random_uuid() is built into PostgreSQL 13+ (pg_catalog).
-- On Supabase, pgcrypto (if enabled) should live in the `extensions` schema.
create extension if not exists pgcrypto with schema extensions;

-- ------------------------------------------------------------------------------
-- 1. ADMINISTRATOR ALLOWLIST
--    Created BEFORE `public.is_admin()` and BEFORE any RLS policies.
--    Managed strictly in Supabase Dashboard SQL Editor or via service role.
--    Never relies on client-controlled flags or user-editable user_metadata.
-- ------------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- Helper function created AFTER `public.admin_users` exists and BEFORE any
-- RLS policies that call `public.is_admin()`.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.admin_users
      where user_id = auth.uid()
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Signed-in users can check only their own admin row; admins can view the list.
drop policy if exists "admin_users_select_own_or_admin" on public.admin_users;
create policy "admin_users_select_own_or_admin"
  on public.admin_users
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- No INSERT/UPDATE/DELETE policies are granted to anon or authenticated clients.
-- Add administrators manually via Supabase SQL Editor (service role).

-- ------------------------------------------------------------------------------
-- 2. COLLECTIONS TABLE
-- ------------------------------------------------------------------------------
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  tamil_name text,
  description text,
  cover_image text,
  collection_type text not null default 'custom'
    check (collection_type in ('special', 'year', 'category', 'custom')),
  year integer check (year is null or (year >= 1900 and year <= 2200)),
  is_permanent boolean not null default false,
  display_order integer not null default 0,
  publication_status text not null default 'published'
    check (publication_status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  constraint collections_year_matches_type check (
    (collection_type = 'year' and year is not null)
    or (collection_type <> 'year')
  )
);

-- Guarantee only one row per calendar year for year-based collections.
create unique index if not exists idx_collections_unique_year
  on public.collections (year)
  where collection_type = 'year' and year is not null;

-- Guarantee only one permanent "Earlier Creations" special collection.
create unique index if not exists idx_collections_earlier_creations
  on public.collections ((lower(name)))
  where collection_type = 'special' and lower(name) = 'earlier creations';

create index if not exists idx_collections_display_order
  on public.collections (display_order asc, created_at asc);

create index if not exists idx_collections_publication_status
  on public.collections (publication_status);

-- Prevent accidental deletion of permanent special collections (e.g. Earlier Creations).
create or replace function public.prevent_permanent_collection_delete()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.is_permanent then
    raise exception 'Permanent collection "%" cannot be deleted.', old.name;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_permanent_collection_delete on public.collections;
create trigger trg_prevent_permanent_collection_delete
  before delete on public.collections
  for each row
  execute function public.prevent_permanent_collection_delete();

-- Seed ONLY the permanent "Earlier Creations" special collection.
insert into public.collections (
  name,
  tamil_name,
  description,
  collection_type,
  is_permanent,
  display_order,
  publication_status
)
values (
  'Earlier Creations',
  'முந்தைய படைப்புகள்',
  'Permanent archive for undated kolams whose exact creation date has not yet been recorded.',
  'special',
  true,
  1000,
  'published'
)
on conflict do nothing;

-- ------------------------------------------------------------------------------
-- 3. ARTWORKS TABLE
-- ------------------------------------------------------------------------------
create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(id) on delete restrict,
  image_url text,
  storage_bucket text not null default 'rajiyin-kolams'
    check (storage_bucket in ('rajiyin-kolams', 'rajiyin-kolams-drafts')),
  storage_path text,
  thumbnail_url text,
  original_filename text not null check (char_length(trim(original_filename)) > 0),
  title text not null check (char_length(trim(title)) > 0),
  tamil_title text,
  description text not null default '',
  category text not null default 'uncategorized',
  creation_date date,
  creation_year integer check (creation_year is null or (creation_year >= 1900 and creation_year <= 2200)),
  date_status text not null default 'undated'
    check (date_status in ('exact', 'undated')),
  dominant_colours jsonb not null default '[]'::jsonb
    check (jsonb_typeof(dominant_colours) = 'array'),
  motifs jsonb not null default '[]'::jsonb
    check (jsonb_typeof(motifs) = 'array'),
  ai_generated boolean not null default false,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  constraint artworks_published_requires_image_url check (
    (publication_status = 'published' and image_url is not null and char_length(trim(image_url)) > 0)
    or (publication_status <> 'published' and (image_url is null or char_length(trim(image_url)) > 0))
  ),
  constraint artworks_date_consistency check (
    (date_status = 'undated' and creation_date is null and creation_year is null)
    or (
      date_status = 'exact'
      and creation_date is not null
      and creation_year = extract(year from creation_date)::integer
    )
  )
);

create index if not exists idx_artworks_collection_id
  on public.artworks (collection_id);

create index if not exists idx_artworks_creation_year
  on public.artworks (creation_year desc nulls last);

create index if not exists idx_artworks_publication_status
  on public.artworks (publication_status);

create index if not exists idx_artworks_category
  on public.artworks (category);

create index if not exists idx_artworks_created_at
  on public.artworks (created_at desc);

-- ------------------------------------------------------------------------------
-- 4. AUTOMATIC COLLECTION ASSIGNMENT HELPERS & TRIGGER
--    * Dated artwork -> extracts year, finds/creates matching year collection.
--    * Undated artwork -> clears creation_year, assigns to Earlier Creations.
--    * Never invents dates or seasonal assumptions.
-- ------------------------------------------------------------------------------
create or replace function public.ensure_earlier_creations_collection()
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  select id into v_id
  from public.collections
  where collection_type = 'special'
    and lower(name) = 'earlier creations'
  limit 1;

  if v_id is not null then
    return v_id;
  end if;

  if not public.is_admin() then
    raise exception 'Earlier Creations collection is missing and only administrators may create it.';
  end if;

  insert into public.collections (
    name,
    tamil_name,
    description,
    collection_type,
    is_permanent,
    display_order,
    publication_status
  )
  values (
    'Earlier Creations',
    'முந்தைய படைப்புகள்',
    'Permanent archive for undated kolams whose exact creation date has not yet been recorded.',
    'special',
    true,
    1000,
    'published'
  )
  on conflict do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
    from public.collections
    where collection_type = 'special'
      and lower(name) = 'earlier creations'
    limit 1;
  end if;

  return v_id;
end;
$$;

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
    -- Sort newer years first automatically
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

create or replace function public.ensure_collection_for_date(p_creation_date date)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_creation_date is null then
    return public.ensure_earlier_creations_collection();
  end if;

  return public.ensure_year_collection(extract(year from p_creation_date)::integer);
end;
$$;

revoke all on function public.ensure_earlier_creations_collection() from public;
revoke all on function public.ensure_year_collection(integer) from public;
revoke all on function public.ensure_collection_for_date(date) from public;

grant execute on function public.ensure_earlier_creations_collection() to authenticated;
grant execute on function public.ensure_year_collection(integer) to authenticated;
grant execute on function public.ensure_collection_for_date(date) to authenticated;

create or replace function public.assign_artwork_collection()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_year integer;
begin
  if new.creation_date is not null then
    v_year := extract(year from new.creation_date)::integer;
    new.creation_year := v_year;
    new.date_status := 'exact';

    -- Separate INSERT and UPDATE branches so OLD is never evaluated on INSERT
    if tg_op = 'INSERT' then
      new.collection_id := public.ensure_year_collection(v_year);
    elsif old.creation_date is distinct from new.creation_date
      or new.collection_id is null
    then
      new.collection_id := public.ensure_year_collection(v_year);
    end if;
  else
    -- Undated artwork must never carry a fabricated year
    new.creation_year := null;
    new.date_status := 'undated';

    if tg_op = 'INSERT' then
      new.collection_id := public.ensure_earlier_creations_collection();
    elsif old.creation_date is not null
      or new.collection_id is null
    then
      new.collection_id := public.ensure_earlier_creations_collection();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_assign_artwork_collection on public.artworks;
create trigger trg_assign_artwork_collection
  before insert or update of creation_date, creation_year, date_status, collection_id
  on public.artworks
  for each row
  execute function public.assign_artwork_collection();

-- Automatically publish year collections only while they have >= 1 published artwork.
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

-- ------------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY POLICIES
--    All referenced tables and `public.is_admin()` already exist above.
-- ------------------------------------------------------------------------------
alter table public.collections enable row level security;
alter table public.artworks enable row level security;

-- Collections: public sees published only; admins have full control.
drop policy if exists "collections_public_read_published" on public.collections;
create policy "collections_public_read_published"
  on public.collections
  for select
  to anon, authenticated
  using (publication_status = 'published' or public.is_admin());

drop policy if exists "collections_admin_insert" on public.collections;
create policy "collections_admin_insert"
  on public.collections
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "collections_admin_update" on public.collections;
create policy "collections_admin_update"
  on public.collections
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "collections_admin_delete" on public.collections;
create policy "collections_admin_delete"
  on public.collections
  for delete
  to authenticated
  using (public.is_admin() and is_permanent = false);

-- Artworks: public sees published only; admins have full control.
drop policy if exists "artworks_public_read_published" on public.artworks;
create policy "artworks_public_read_published"
  on public.artworks
  for select
  to anon, authenticated
  using (publication_status = 'published' or public.is_admin());

drop policy if exists "artworks_admin_insert" on public.artworks;
create policy "artworks_admin_insert"
  on public.artworks
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "artworks_admin_update" on public.artworks;
create policy "artworks_admin_update"
  on public.artworks
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "artworks_admin_delete" on public.artworks;
create policy "artworks_admin_delete"
  on public.artworks
  for delete
  to authenticated
  using (public.is_admin());

-- ------------------------------------------------------------------------------
-- 6. EXPLICIT TABLE & SCHEMA GRANTS
--    Required on Supabase projects that do not auto-grant public schema tables.
--    Row Level Security above remains fully enforced on every operation.
-- ------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

-- Collections: public can read published rows only (filtered by RLS); admins can manage.
grant select on public.collections to anon, authenticated;
grant insert, update, delete on public.collections to authenticated;

-- Artworks: public can read published rows only (filtered by RLS); admins can manage.
grant select on public.artworks to anon, authenticated;
grant insert, update, delete on public.artworks to authenticated;

-- Admin allowlist: authenticated users can read only their own row (filtered by RLS).
-- No INSERT/UPDATE/DELETE grants are given to anon or authenticated roles.
grant select on public.admin_users to authenticated;

-- Service role grants for backend/serverless operations on strict projects.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.collections to service_role;
grant select, insert, update, delete on public.artworks to service_role;
grant select, insert, update, delete on public.admin_users to service_role;
