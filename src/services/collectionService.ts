import { requireSupabase } from '../lib/supabaseClient';
import type {
  CollectionInsert,
  CollectionRow,
  CollectionUpdate,
} from '../types/database';
import { normalizeServiceError, ServiceError } from './serviceErrors';

export const EARLIER_CREATIONS_NAME = 'Earlier Creations';

/**
 * Extracts a validated integer calendar year from an ISO date string (YYYY-MM-DD).
 * Returns null if no date is provided — never invents or estimates years.
 */
export function extractYearFromDate(creationDate: string | null | undefined): number | null {
  if (!creationDate) return null;
  const trimmed = creationDate.trim();
  if (!trimmed) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Creation date must use YYYY-MM-DD format or be left empty.'
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new ServiceError('VALIDATION_ERROR', 'Provided creation date is not a valid calendar date.');
  }

  if (year < 1900 || year > 2200) {
    throw new ServiceError('VALIDATION_ERROR', 'Creation year must be between 1900 and 2200.');
  }

  return year;
}

export async function listPublishedCollections(): Promise<CollectionRow[]> {
  try {
    const client = requireSupabase();
    const { data, error } = await client
      .from('collections')
      .select('*')
      .eq('publication_status', 'published')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to load published collections.');
  }
}

export async function listAllCollections(): Promise<CollectionRow[]> {
  try {
    const client = requireSupabase();
    const { data, error } = await client
      .from('collections')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to load collections.');
  }
}

export async function getEarlierCreationsCollection(): Promise<CollectionRow> {
  try {
    const client = requireSupabase();
    const { data, error } = await client
      .from('collections')
      .select('*')
      .eq('collection_type', 'special')
      .ilike('name', EARLIER_CREATIONS_NAME)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new ServiceError(
        'NOT_FOUND',
        'Permanent "Earlier Creations" collection was not found. Please run database migrations.'
      );
    }
    return data;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to locate Earlier Creations collection.');
  }
}

/**
 * Finds or creates the collection matching the supplied calendar year (admin only).
 * Mirrors the database trigger logic so services and UI can resolve target IDs beforehand.
 */
export async function ensureYearCollection(year: number): Promise<string> {
  try {
    if (!Number.isInteger(year) || year < 1900 || year > 2200) {
      throw new ServiceError('VALIDATION_ERROR', 'Year must be an integer between 1900 and 2200.');
    }

    const client = requireSupabase();
    const { data, error } = await client.rpc('ensure_year_collection', {
      p_year: year,
    });

    if (error) throw error;
    if (!data) {
      throw new ServiceError('DATABASE_ERROR', 'Could not resolve year collection.');
    }
    return data;
  } catch (err) {
    throw normalizeServiceError(err, `Failed to find or create collection for year ${year}.`);
  }
}

/**
 * Automatic collection assignment:
 *  - If creationDate is provided -> extracts year & finds/creates matching year collection.
 *  - If creationDate is empty/null -> assigns to permanent Earlier Creations collection.
 */
export async function resolveCollectionIdForDate(
  creationDate: string | null | undefined
): Promise<{
  collectionId: string;
  creationYear: number | null;
  dateStatus: 'exact' | 'undated';
}> {
  const year = extractYearFromDate(creationDate);
  const client = requireSupabase();

  try {
    if (year !== null) {
      const collectionId = await ensureYearCollection(year);
      return {
        collectionId,
        creationYear: year,
        dateStatus: 'exact',
      };
    }

    const { data, error } = await client.rpc('ensure_earlier_creations_collection');
    if (error) throw error;
    if (!data) {
      throw new ServiceError(
        'DATABASE_ERROR',
        'Could not resolve Earlier Creations collection.'
      );
    }

    return {
      collectionId: data,
      creationYear: null,
      dateStatus: 'undated',
    };
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to resolve target collection for artwork.');
  }
}

export async function createCollection(payload: CollectionInsert): Promise<CollectionRow> {
  try {
    if (!payload.name?.trim()) {
      throw new ServiceError('VALIDATION_ERROR', 'Collection name is required.');
    }

    const client = requireSupabase();
    const { data, error } = await client
      .from('collections')
      .insert({
        ...payload,
        name: payload.name.trim(),
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to create collection.');
  }
}

export async function updateCollection(
  id: string,
  updates: CollectionUpdate
): Promise<CollectionRow> {
  try {
    const client = requireSupabase();
    const { data, error } = await client
      .from('collections')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to update collection.');
  }
}

export async function deleteCollection(id: string): Promise<void> {
  try {
    const client = requireSupabase();
    const { data: existing, error: fetchError } = await client
      .from('collections')
      .select('is_permanent, name')
      .eq('id', id)
      .single();

    if (fetchError) throw fetchError;
    if (existing?.is_permanent) {
      throw new ServiceError(
        'FORBIDDEN',
        `Permanent collection "${existing.name}" cannot be deleted.`
      );
    }

    const { error } = await client.from('collections').delete().eq('id', id);
    if (error) throw error;
  } catch (err) {
    throw normalizeServiceError(err, 'Failed to delete collection.');
  }
}
