import { requireSupabase } from '../lib/supabaseClient';
import type { StorageBucketName } from '../types/database';
import { normalizeServiceError, ServiceError } from './serviceErrors';

export const KOLAM_STORAGE_BUCKET: StorageBucketName = 'rajiyin-kolams';
export const KOLAM_DRAFTS_BUCKET: StorageBucketName = 'rajiyin-kolams-drafts';
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'heic', 'heif']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
]);

export type StoragePrefix = 'originals' | 'thumbnails' | 'drafts';

export interface DraftUploadResult {
  bucket: StorageBucketName;
  storagePath: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
}

export interface PublishedUploadResult extends DraftUploadResult {
  publicUrl: string;
}

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() ?? '' : '';
}

function sanitizeFilename(filename: string): string {
  const ext = getFileExtension(filename);
  const base = filename
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);

  return `${base || 'kolam'}.${ext || 'jpg'}`;
}

function generateUuidSuffix(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

/**
 * Validates format and size before attempting upload to Supabase Storage.
 * Accepts JPG, JPEG, PNG, and HEIC/HEIF (when supported by browser/OS).
 */
export function validatePhotographFile(file: File): void {
  if (!file) {
    throw new ServiceError('VALIDATION_ERROR', 'No photograph file was selected.');
  }

  const ext = getFileExtension(file.name);
  const mime = file.type.toLowerCase();

  const extensionAllowed = ALLOWED_EXTENSIONS.has(ext);
  // Some browsers report an empty MIME type for HEIC files; rely on extension in that case.
  const mimeAllowed = !mime || ALLOWED_MIME_TYPES.has(mime);

  if (!extensionAllowed || !mimeAllowed) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Unsupported file format. Please upload a JPG, JPEG, PNG, or HEIC photograph.'
    );
  }

  if (file.size <= 0) {
    throw new ServiceError('VALIDATION_ERROR', 'Selected file is empty.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'File exceeds the 25 MB maximum upload size.'
    );
  }
}

/**
 * Builds a unique, collision-free object path so existing photographs
 * can never be overwritten accidentally.
 */
export function buildUniqueStoragePath(
  prefix: StoragePrefix,
  filename: string,
  folder = 'archive'
): string {
  const safeFolder = folder.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'archive';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const uuid = generateUuidSuffix();
  const safeName = sanitizeFilename(filename);

  return `${prefix}/${safeFolder}/${timestamp}-${uuid}-${safeName}`;
}

function resolveContentType(filename: string, providedType?: string): string {
  if (providedType && ALLOWED_MIME_TYPES.has(providedType.toLowerCase())) {
    return providedType;
  }
  const ext = getFileExtension(filename);
  if (ext === 'png') return 'image/png';
  if (ext === 'heic') return 'image/heic';
  if (ext === 'heif') return 'image/heif';
  return 'image/jpeg';
}

/**
 * Uploads an unpublished original photograph untouched into the PRIVATE
 * `rajiyin-kolams-drafts` bucket. Uses `upsert: false` and never creates a public URL.
 */
export async function uploadDraftPhotograph(
  file: File,
  folder = 'archive'
): Promise<DraftUploadResult> {
  validatePhotographFile(file);

  const client = requireSupabase();
  const storagePath = buildUniqueStoragePath('drafts', file.name, folder);
  const contentType = resolveContentType(file.name, file.type);

  try {
    const { data, error } = await client.storage
      .from(KOLAM_DRAFTS_BUCKET)
      .upload(storagePath, file, {
        cacheControl: '3600',
        contentType,
        upsert: false,
      });

    if (error) {
      throw new ServiceError('UPLOAD_ERROR', error.message || 'Draft upload failed.');
    }

    return {
      bucket: KOLAM_DRAFTS_BUCKET,
      storagePath: data.path,
      originalFilename: file.name,
      contentType,
      sizeBytes: file.size,
    };
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to upload draft photograph.');
  }
}

/**
 * Generates a short-lived signed URL for an authenticated administrator
 * to preview an unpublished photograph inside the private drafts bucket.
 */
export async function createDraftSignedUrl(
  storagePath: string,
  expiresInSeconds = 300
): Promise<string> {
  if (!storagePath?.trim()) {
    throw new ServiceError('VALIDATION_ERROR', 'Draft storage path is required.');
  }

  try {
    const client = requireSupabase();
    const { data, error } = await client.storage
      .from(KOLAM_DRAFTS_BUCKET)
      .createSignedUrl(storagePath.trim(), expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new ServiceError(
        'UPLOAD_ERROR',
        error?.message || 'Could not create private preview URL.'
      );
    }

    return data.signedUrl;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to generate private draft preview URL.');
  }
}

/**
 * Uploads a published original photograph untouched to the PUBLIC
 * `rajiyin-kolams` bucket. Uses `upsert: false` to prevent accidental overwrites.
 */
export async function uploadOriginalPhotograph(
  file: File,
  options: { prefix?: Exclude<StoragePrefix, 'drafts'>; folder?: string } = {}
): Promise<PublishedUploadResult> {
  validatePhotographFile(file);

  const client = requireSupabase();
  const prefix = options.prefix ?? 'originals';
  const folder = options.folder ?? 'archive';
  const storagePath = buildUniqueStoragePath(prefix, file.name, folder);
  const contentType = resolveContentType(file.name, file.type);

  try {
    const { data, error } = await client.storage
      .from(KOLAM_STORAGE_BUCKET)
      .upload(storagePath, file, {
        cacheControl: '31536000',
        contentType,
        upsert: false,
      });

    if (error) {
      throw new ServiceError('UPLOAD_ERROR', error.message || 'Photograph upload failed.');
    }

    const { data: urlData } = client.storage
      .from(KOLAM_STORAGE_BUCKET)
      .getPublicUrl(data.path);

    return {
      bucket: KOLAM_STORAGE_BUCKET,
      storagePath: data.path,
      publicUrl: urlData.publicUrl,
      originalFilename: file.name,
      contentType,
      sizeBytes: file.size,
    };
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to upload photograph to public storage.');
  }
}

/**
 * Copies the exact raw bytes of an original photograph from the private
 * `rajiyin-kolams-drafts` bucket into the public `rajiyin-kolams` bucket
 * under `originals/` — with zero resizing, re-encoding, or modification.
 *
 * NOTE: Does NOT delete the source draft object so callers can update the
 * database first and roll back safely if the database update fails.
 */
export async function copyDraftBytesToPublishedStorage(params: {
  draftPath: string;
  originalFilename: string;
  folder?: string;
}): Promise<PublishedUploadResult> {
  const draftPath = params.draftPath?.trim();
  if (!draftPath) {
    throw new ServiceError('VALIDATION_ERROR', 'Draft storage path is required to publish.');
  }

  const client = requireSupabase();

  try {
    // 1. Download exact unmodified binary bytes from private draft bucket.
    const { data: blob, error: downloadError } = await client.storage
      .from(KOLAM_DRAFTS_BUCKET)
      .download(draftPath);

    if (downloadError || !blob) {
      throw new ServiceError(
        'UPLOAD_ERROR',
        downloadError?.message || 'Could not read original draft file from private storage.'
      );
    }

    if (blob.size <= 0) {
      throw new ServiceError('UPLOAD_ERROR', 'Downloaded draft file is empty.');
    }

    const contentType = resolveContentType(params.originalFilename, blob.type);
    const targetPath = buildUniqueStoragePath(
      'originals',
      params.originalFilename,
      params.folder ?? 'archive'
    );

    // 2. Upload exact raw Blob unchanged into public bucket (upsert: false).
    const { data: uploaded, error: uploadError } = await client.storage
      .from(KOLAM_STORAGE_BUCKET)
      .upload(targetPath, blob, {
        cacheControl: '31536000',
        contentType,
        upsert: false,
      });

    if (uploadError) {
      throw new ServiceError(
        'UPLOAD_ERROR',
        uploadError.message || 'Could not copy photograph to public storage.'
      );
    }

    const { data: urlData } = client.storage
      .from(KOLAM_STORAGE_BUCKET)
      .getPublicUrl(uploaded.path);

    return {
      bucket: KOLAM_STORAGE_BUCKET,
      storagePath: uploaded.path,
      publicUrl: urlData.publicUrl,
      originalFilename: params.originalFilename,
      contentType,
      sizeBytes: blob.size,
    };
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to transfer draft photograph to public storage.');
  }
}

/**
 * Uploads an optional separate thumbnail without modifying the original file.
 */
export async function uploadThumbnailPhotograph(
  file: File,
  folder = 'archive'
): Promise<PublishedUploadResult> {
  return uploadOriginalPhotograph(file, { prefix: 'thumbnails', folder });
}

/**
 * Deletes a stored object from the specified bucket (administrator only via RLS).
 */
export async function deleteStoredPhotograph(
  storagePath: string,
  bucket: StorageBucketName = KOLAM_STORAGE_BUCKET
): Promise<void> {
  if (!storagePath?.trim()) return;

  try {
    const client = requireSupabase();
    const { error } = await client.storage.from(bucket).remove([storagePath.trim()]);
    if (error) throw new ServiceError('UPLOAD_ERROR', error.message);
  } catch (err) {
    throw normalizeServiceError(err, `Failed to remove photograph from bucket "${bucket}".`);
  }
}

/**
 * Convenience helper to delete an object from the private drafts bucket.
 */
export async function deleteDraftPhotograph(storagePath: string): Promise<void> {
  return deleteStoredPhotograph(storagePath, KOLAM_DRAFTS_BUCKET);
}
