import { SupabaseConfigError } from '../lib/supabaseClient';

export type ServiceErrorCode =
  | 'SUPABASE_NOT_CONFIGURED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UPLOAD_ERROR'
  | 'DATABASE_ERROR'
  | 'AI_NOT_CONFIGURED'
  | 'NETWORK_ERROR';

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly details?: string;

  constructor(code: ServiceErrorCode, message: string, details?: string) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.details = details;
  }
}

export function normalizeServiceError(err: unknown, fallbackMessage: string): ServiceError {
  if (err instanceof ServiceError) return err;

  if (err instanceof SupabaseConfigError) {
    return new ServiceError('SUPABASE_NOT_CONFIGURED', err.message);
  }

  if (typeof err === 'object' && err !== null) {
    const pgError = err as { code?: string; message?: string; details?: string };
    const message = pgError.message || fallbackMessage;

    if (pgError.code === '42501') {
      return new ServiceError(
        'FORBIDDEN',
        'You do not have administrator permission to perform this action.',
        message
      );
    }
    if (pgError.code === '23505') {
      return new ServiceError('CONFLICT', 'A matching record already exists.', message);
    }
    if (pgError.code === 'PGRST116') {
      return new ServiceError('NOT_FOUND', 'The requested record could not be found.', message);
    }
    return new ServiceError('DATABASE_ERROR', message, pgError.details);
  }

  if (err instanceof Error) {
    return new ServiceError('DATABASE_ERROR', err.message || fallbackMessage);
  }

  return new ServiceError('DATABASE_ERROR', fallbackMessage);
}
