import { requireSupabase } from '../lib/supabaseClient';
import type {
  ArtworkInsert,
  ArtworkRow,
  ArtworkUpdate,
  DominantColour,
  PublicationStatus,
  StorageBucketName,
} from '../types/database';
import {
  extractYearFromDate,
  resolveCollectionIdForDate,
} from './collectionService';
import { normalizeServiceError, ServiceError } from './serviceErrors';
import {
  copyDraftBytesToPublishedStorage,
  deleteDraftPhotograph,
  deleteStoredPhotograph,
  KOLAM_DRAFTS_BUCKET,
  KOLAM_STORAGE_BUCKET,
  uploadDraftPhotograph,
  validatePhotographFile,
} from './uploadService';

export interface ArtworkFilters {
  collectionId?: string;
  category?: string;
  creationYear?: number | null;
  publicationStatus?: PublicationStatus;
}

export interface CreateArtworkInput {
  imageUrl?: string | null;
  storageBucket?: StorageBucketName;
  storagePath?: string | null;
  thumbnailUrl?: string | null;
  originalFilename: string;
  title: string;
  tamilTitle?: string | null;
  description?: string;
  category?: string;
  /** Optional ISO date string (YYYY-MM-DD). Leave empty/null for undated artworks. */
  creationDate?: string | null;
  dominantColours?: DominantColour[];
  motifs?: string[];
  aiGenerated?: boolean;
  publicationStatus?: PublicationStatus;
}

export interface CreateDraftUploadInput {
  file: File;
  title: string;
  tamilTitle?: string | null;
  description?: string;
  category?: string;
  /** Optional ISO date string (YYYY-MM-DD). Leave empty/null for undated artworks. */
  creationDate?: string | null;
  dominantColours?: DominantColour[];
  motifs?: string[];
  aiGenerated?: boolean;
  folder?: string;
}

export interface PublishArtworkResult {
  artwork: ArtworkRow;
  /** Non-fatal warning if the old private draft copy could not be removed after DB commit. */
  draftCleanupWarning?: string;
}

export async function listPublishedArtworks(
  filters: Omit<ArtworkFilters, 'publicationStatus'> = {}
): Promise<ArtworkRow[]> {
  try {
    const client = requireSupabase();
    let query = client
      .from('artworks')
      .select('*')
      .eq('publication_status', 'published')
      .order('creation_year', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (filters.collectionId) {
      query = query.eq('collection_id', filters.collectionId);
    }
    if (filters.category) {
      query = query.eq('category', filters.category);
    }
    if (filters.creationYear !== undefined) {
      query =
        filters.creationYear === null
          ? query.is('creation_year', null)
          : query.eq('creation_year', filters.creationYear);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to load published artworks.');
  }
}

export async function listAllArtworks(filters: ArtworkFilters = {}): Promise<ArtworkRow[]> {
  try {
    const client = requireSupabase();
    let query = client
      .from('artworks')
      .select('*')
      .order('created_at', { ascending: false });

    if (filters.collectionId) {
      query = query.eq('collection_id', filters.collectionId);
    }
    if (filters.category) {
      query = query.eq('category', filters.category);
    }
    if (filters.publicationStatus) {
      query = query.eq('publication_status', filters.publicationStatus);
    }
    if (filters.creationYear !== undefined) {
      query =
        filters.creationYear === null
          ? query.is('creation_year', null)
          : query.eq('creation_year', filters.creationYear);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to load artworks.');
  }
}

export async function getArtworkById(id: string): Promise<ArtworkRow | null> {
  try {
    const client = requireSupabase();
    const { data, error } = await client
      .from('artworks')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to load artwork record.');
  }
}

/**
 * Inserts a new artwork record (administrator only).
 * Enforces automatic collection assignment:
 *  - Dated -> extracts year, finds/creates matching year collection (starts as `draft`).
 *  - Undated -> assigns to permanent "Earlier Creations" collection with null date/year.
 *
 * The PostgreSQL trigger `trg_assign_artwork_collection` also enforces this
 * invariant server-side so dates can never become inconsistent.
 */
export async function createArtwork(input: CreateArtworkInput): Promise<ArtworkRow> {
  try {
    if (!input.originalFilename?.trim()) {
      throw new ServiceError('VALIDATION_ERROR', 'Original filename is required.');
    }
    if (!input.title?.trim()) {
      throw new ServiceError('VALIDATION_ERROR', 'Artwork title is required.');
    }

    const publicationStatus = input.publicationStatus ?? 'draft';
    const normalizedImageUrl = input.imageUrl?.trim() || null;

    if (publicationStatus === 'published' && !normalizedImageUrl) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Published artworks require a public image URL.'
      );
    }

    const normalizedDate = input.creationDate?.trim() || null;
    const { collectionId, creationYear, dateStatus } =
      await resolveCollectionIdForDate(normalizedDate);

    const payload: ArtworkInsert = {
      collection_id: collectionId,
      image_url: normalizedImageUrl,
      storage_bucket:
        input.storageBucket ??
        (publicationStatus === 'published' ? KOLAM_STORAGE_BUCKET : KOLAM_DRAFTS_BUCKET),
      storage_path: input.storagePath ?? null,
      thumbnail_url: input.thumbnailUrl ?? null,
      original_filename: input.originalFilename.trim(),
      title: input.title.trim(),
      tamil_title: input.tamilTitle?.trim() || null,
      description: input.description?.trim() ?? '',
      category: input.category?.trim() || 'uncategorized',
      creation_date: normalizedDate,
      creation_year: creationYear,
      date_status: dateStatus,
      dominant_colours: input.dominantColours ?? [],
      motifs: input.motifs ?? [],
      ai_generated: Boolean(input.aiGenerated),
      publication_status: publicationStatus,
    };

    const client = requireSupabase();
    const { data, error } = await client
      .from('artworks')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to create artwork.');
  }
}

/**
 * End-to-end private draft upload workflow (administrator only):
 *  1. Validates file and required metadata before uploading any bytes.
 *  2. Uploads untouched original photograph to PRIVATE `rajiyin-kolams-drafts`.
 *  3. Inserts `artworks` row with `publication_status = 'draft'` and `image_url = null`.
 *  4. If the database insert fails, automatically rolls back by deleting the
 *     newly uploaded draft file so no orphan object remains in Storage.
 */
export async function createDraftArtworkWithUpload(
  input: CreateDraftUploadInput
): Promise<ArtworkRow> {
  // Validate everything BEFORE sending any bytes to Storage.
  validatePhotographFile(input.file);
  if (!input.title?.trim()) {
    throw new ServiceError('VALIDATION_ERROR', 'Artwork title is required.');
  }
  const normalizedDate = input.creationDate?.trim() || null;
  extractYearFromDate(normalizedDate);

  const uploaded = await uploadDraftPhotograph(input.file, input.folder ?? 'archive');

  try {
    return await createArtwork({
      imageUrl: null,
      storageBucket: KOLAM_DRAFTS_BUCKET,
      storagePath: uploaded.storagePath,
      originalFilename: uploaded.originalFilename,
      title: input.title,
      tamilTitle: input.tamilTitle,
      description: input.description,
      category: input.category,
      creationDate: normalizedDate,
      dominantColours: input.dominantColours,
      motifs: input.motifs,
      aiGenerated: input.aiGenerated,
      publicationStatus: 'draft',
    });
  } catch (dbErr) {
    // Roll back private draft upload on DB failure so no orphan file remains.
    let rollbackNote = '';
    try {
      await deleteDraftPhotograph(uploaded.storagePath);
    } catch {
      rollbackNote =
        ' Automatic cleanup of the uploaded draft file also failed; please remove it manually from private draft storage.';
    }

    const normalized = normalizeServiceError(dbErr, 'Failed to save draft artwork metadata.');
    throw new ServiceError(
      normalized.code,
      `${normalized.message}${rollbackNote}`,
      normalized.details
    );
  }
}

/**
 * Safely publishes a draft artwork (administrator only):
 *  1. Downloads exact raw original bytes from private `rajiyin-kolams-drafts`.
 *  2. Uploads byte-identical copy (`upsert: false`) to public `rajiyin-kolams`.
 *  3. Updates DB row to `publication_status = 'published'` with new public URL/path.
 *     (The DB trigger automatically publishes its year collection if needed.)
 *  4. If DB update fails, rolls back by deleting the newly copied public object,
 *     leaving the original private draft completely intact.
 *  5. Only AFTER DB commit succeeds, deletes the old private draft object.
 */
export async function publishArtworkDraft(artworkId: string): Promise<PublishArtworkResult> {
  const existing = await getArtworkById(artworkId);
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Artwork draft could not be found.');
  }

  if (existing.publication_status === 'published') {
    return { artwork: existing };
  }

  if (!existing.storage_path) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Draft artwork has no associated storage path and cannot be published.'
    );
  }

  if (existing.storage_bucket !== KOLAM_DRAFTS_BUCKET) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Artwork is not stored in the private drafts bucket.'
    );
  }

  const folder = existing.creation_year ? String(existing.creation_year) : 'earlier-creations';
  const copied = await copyDraftBytesToPublishedStorage({
    draftPath: existing.storage_path,
    originalFilename: existing.original_filename,
    folder,
  });

  let updatedArtwork: ArtworkRow;
  try {
    updatedArtwork = await updateArtwork(artworkId, {
      image_url: copied.publicUrl,
      storage_bucket: KOLAM_STORAGE_BUCKET,
      storage_path: copied.storagePath,
      publication_status: 'published',
    });
  } catch (dbErr) {
    // Roll back newly copied public object; original draft remains safe in private bucket.
    let rollbackNote = '';
    try {
      await deleteStoredPhotograph(copied.storagePath, KOLAM_STORAGE_BUCKET);
    } catch {
      rollbackNote =
        ' Automatic cleanup of the copied public file failed; please inspect public storage.';
    }

    const normalized = normalizeServiceError(
      dbErr,
      'Failed to update artwork status during publish.'
    );
    throw new ServiceError(
      normalized.code,
      `${normalized.message}${rollbackNote}`,
      normalized.details
    );
  }

  // DB commit succeeded — remove the old private draft copy safely.
  let draftCleanupWarning: string | undefined;
  try {
    await deleteDraftPhotograph(existing.storage_path);
  } catch {
    draftCleanupWarning =
      'Artwork is published, but the old private draft copy could not be removed automatically.';
  }

  return {
    artwork: updatedArtwork,
    ...(draftCleanupWarning ? { draftCleanupWarning } : {}),
  };
}

/**
 * Updates editable artwork metadata (administrator only).
 * If `creation_date` is modified (or cleared), resolves the matching year
 * collection or Earlier Creations automatically.
 */
export async function updateArtwork(
  id: string,
  updates: ArtworkUpdate
): Promise<ArtworkRow> {
  try {
    const nextPayload: ArtworkUpdate = { ...updates };

    if ('creation_date' in updates) {
      const normalizedDate = updates.creation_date?.trim() || null;
      const year = extractYearFromDate(normalizedDate);
      const { collectionId, dateStatus } = await resolveCollectionIdForDate(normalizedDate);

      nextPayload.creation_date = normalizedDate;
      nextPayload.creation_year = year;
      nextPayload.date_status = dateStatus;
      nextPayload.collection_id = collectionId;
    }

    const client = requireSupabase();
    const { data, error } = await client
      .from('artworks')
      .update(nextPayload)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to update artwork.');
  }
}

export async function deleteArtwork(id: string): Promise<void> {
  try {
    const client = requireSupabase();
    const { error } = await client.from('artworks').delete().eq('id', id);
    if (error) throw error;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to delete artwork.');
  }
}

/**
 * Deletes an artwork record first, then removes its file from the owning bucket
 * (`rajiyin-kolams` or `rajiyin-kolams-drafts`) so no broken gallery link ever lingers.
 */
export async function deleteArtworkWithStorage(
  id: string
): Promise<{ storageCleanupWarning?: string }> {
  const existing = await getArtworkById(id);
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Artwork record could not be found.');
  }

  await deleteArtwork(id);

  if (!existing.storage_path) {
    return {};
  }

  try {
    await deleteStoredPhotograph(existing.storage_path, existing.storage_bucket);
    return {};
  } catch {
    return {
      storageCleanupWarning:
        'Artwork record was removed, but its stored image object could not be deleted automatically.',
    };
  }
}
