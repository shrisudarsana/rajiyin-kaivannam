# Supabase Backend Setup — Rajiyin Kaivannam

> **Status:** The initial database schema, storage setup, PostgreSQL GRANTs, and live Supabase connection have been configured. **Incremental migration `202612230001_draft_privacy_and_year_collections.sql` must be executed manually in Supabase SQL Editor** to activate the private draft bucket (`rajiyin-kolams-drafts`) and year collection auto-publication trigger.

## Migration Execution Order (Fresh Project)

1. `supabase/migrations/202612220001_initial_schema.sql`
   - Creates `admin_users`, `is_admin()`, `collections`, and `artworks`.
   - Seeds **only** the permanent `Earlier Creations` (`முந்தைய படைப்புகள்`) special collection.
   - New year collections default to `publication_status = 'draft'`.
   - Includes triggers `trg_assign_artwork_collection` and `trg_sync_year_collection_publication`.
   - Enables RLS policies and applies explicit schema/table `GRANT`s.
2. `supabase/migrations/202612220002_storage_setup.sql`
   - Creates **public** bucket `rajiyin-kolams` (published photographs only).
   - Creates **private** bucket `rajiyin-kolams-drafts` (unpublished drafts, strictly admin-only RLS).

## Incremental Upgrade (Existing Live Project)

Because `202612220001` and `202612220002` already executed on your project, run **only**:

- `supabase/migrations/202612230001_draft_privacy_and_year_collections.sql`

Then verify without exposing credentials:

```sql
-- Confirm admin record exists (returns count only)
select count(*) as admin_count from public.admin_users;

-- Confirm both buckets exist with expected privacy flags
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('rajiyin-kolams', 'rajiyin-kolams-drafts')
order by id;

-- Confirm RLS remains enabled
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('collections', 'artworks', 'admin_users')
order by tablename;
```

## Storage & Draft Privacy Flow

- **Upload Draft (`createDraftArtworkWithUpload`):**
  1. Validates file and metadata before uploading.
  2. Uploads untouched original bytes (`upsert: false`) into **private** `rajiyin-kolams-drafts`.
  3. Inserts `artworks` row with `publication_status = 'draft'`, `storage_bucket = 'rajiyin-kolams-drafts'`, and `image_url = null`.
  4. If the DB insert fails, automatically deletes the uploaded draft file (rollback).
  5. Admin previews use short-lived signed URLs (`createDraftSignedUrl`).
- **Publish Draft (`publishArtworkDraft`):**
  1. Downloads exact raw binary `Blob` from `rajiyin-kolams-drafts` (zero resizing or re-encoding).
  2. Uploads byte-identical copy (`upsert: false`) to **public** `rajiyin-kolams/originals/...`.
  3. Updates DB row to `publication_status = 'published'` with new public URL/bucket/path (trigger auto-publishes its year collection).
  4. If DB update fails, deletes the copied public object and leaves the original draft intact.
  5. After DB commit succeeds, removes the old private draft object.

## Environment Variables

- **Frontend (`.env.local` locally & Vercel):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- **Server-side only (Vercel — never prefix with `VITE_`):** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`
