import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabaseClient';
import { normalizeServiceError, ServiceError } from './serviceErrors';

export interface AuthState {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
}

/**
 * Checks admin authorization strictly against the server-side `admin_users`
 * table enforced by Row Level Security. Never relies on client-side flags.
 */
export async function checkIsAdmin(userId?: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;

  try {
    const targetUserId = userId ?? (await supabase.auth.getUser()).data.user?.id;
    if (!targetUserId) return false;

    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (error) return false;
    return Boolean(data?.user_id);
  } catch {
    return false;
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw normalizeServiceError(error, 'Failed to read current session.');
  }
  return data.session;
}

export async function getAuthState(): Promise<AuthState> {
  if (!isSupabaseConfigured || !supabase) {
    return { session: null, user: null, isAdmin: false };
  }

  const session = await getCurrentSession();
  if (!session?.user) {
    return { session: null, user: null, isAdmin: false };
  }

  const isAdmin = await checkIsAdmin(session.user.id);
  return { session, user: session.user, isAdmin };
}

/**
 * Authenticates an administrator using Supabase Auth (email & password).
 * Verifies admin membership immediately after sign-in; non-admin accounts
 * are signed out cleanly with a clear error message.
 */
export async function signInAdmin(email: string, password: string): Promise<AuthState> {
  const client = requireSupabase();
  const normalizedEmail = email.trim();

  if (!normalizedEmail || !password) {
    throw new ServiceError('VALIDATION_ERROR', 'Email and password are required.');
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) {
    throw new ServiceError('UNAUTHORIZED', error.message || 'Invalid login credentials.');
  }

  if (!data.session?.user) {
    throw new ServiceError('UNAUTHORIZED', 'No session was established.');
  }

  const isAdmin = await checkIsAdmin(data.session.user.id);
  if (!isAdmin) {
    await client.auth.signOut();
    throw new ServiceError(
      'FORBIDDEN',
      'This account is not authorised as a museum administrator.'
    );
  }

  return {
    session: data.session,
    user: data.session.user,
    isAdmin: true,
  };
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw normalizeServiceError(error, 'Failed to sign out.');
  }
}

export function subscribeToAuthChanges(
  onChange: (event: string, session: Session | null) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    onChange(event, session);
  });

  return () => {
    data.subscription.unsubscribe();
  };
}

/**
 * Returns the active bearer token for authenticated requests to backend API endpoints.
 * Automatically refreshes the session if the token is missing or close to expiring.
 */
export async function getAccessToken(): Promise<string> {
  if (!isSupabaseConfigured || !supabase) {
    throw new ServiceError('SUPABASE_NOT_CONFIGURED', 'Supabase is not configured.');
  }

  let session = await getCurrentSession();
  if (!session) {
    throw new ServiceError('UNAUTHORIZED', 'Administrator sign-in is required.');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresSoon = typeof session.expires_at === 'number' && session.expires_at - nowSeconds < 60;

  if (expiresSoon || !session.access_token) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session?.access_token) {
      throw new ServiceError(
        'UNAUTHORIZED',
        'Your administrator session has expired. Please sign in again.'
      );
    }
    session = data.session;
  }

  return session.access_token;
}
