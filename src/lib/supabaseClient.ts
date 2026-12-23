import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

export interface SupabaseConfigStatus {
  configured: boolean;
  reason?: string;
  missingVars: string[];
}

export class SupabaseConfigError extends Error {
  readonly code = 'SUPABASE_NOT_CONFIGURED';
  readonly missingVars: string[];

  constructor(message: string, missingVars: string[] = []) {
    super(message);
    this.name = 'SupabaseConfigError';
    this.missingVars = missingVars;
  }
}

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    !lower ||
    lower.includes('your-project-ref') ||
    lower.includes('your-supabase-anon') ||
    lower === 'placeholder'
  );
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const missingVars: string[] = [];

  if (!rawUrl || isPlaceholder(rawUrl)) {
    missingVars.push('VITE_SUPABASE_URL');
  }
  if (!rawAnonKey || isPlaceholder(rawAnonKey)) {
    missingVars.push('VITE_SUPABASE_ANON_KEY');
  }

  if (missingVars.length > 0) {
    return {
      configured: false,
      reason: `Supabase credentials are not configured yet (${missingVars.join(', ')}).`,
      missingVars,
    };
  }

  if (!isValidHttpUrl(rawUrl)) {
    return {
      configured: false,
      reason: 'VITE_SUPABASE_URL must be a valid http(s) URL.',
      missingVars: ['VITE_SUPABASE_URL'],
    };
  }

  return {
    configured: true,
    missingVars: [],
  };
}

export const supabaseConfigStatus = getSupabaseConfigStatus();
export const isSupabaseConfigured = supabaseConfigStatus.configured;

/**
 * Reusable browser Supabase client configured strictly with the public anon key.
 * Returns `null` safely when environment variables are absent so the static
 * homepage continues working without runtime errors.
 *
 * Service-role keys must NEVER be imported or referenced in frontend code.
 */
export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Returns the initialized Supabase client or throws a clear configuration error.
 */
export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new SupabaseConfigError(
      supabaseConfigStatus.reason ??
        'Supabase is not configured. Copy .env.example to .env.local and add your credentials.',
      supabaseConfigStatus.missingVars
    );
  }
  return supabase;
}
