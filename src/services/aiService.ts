import type {
  AiAnalysisResponse,
  AiAnalysisResult,
  AiStatusResponse,
} from '../types/database';
import { getAccessToken } from './authService';
import { ServiceError } from './serviceErrors';

const AI_ANALYSIS_ENDPOINT = '/api/analyze-artwork';

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: string; error?: string };
    if (payload.message) return payload.message;
    if (payload.error) return `${fallback} (${payload.error})`;
  } catch {
    // Non-JSON response
  }
  return fallback;
}

/**
 * Checks whether `/api/analyze-artwork` is reachable, authenticated as an admin,
 * and configured with a supported AI provider — without fetching any fake URL
 * or spending Gemini tokens.
 */
export async function checkAiServiceStatus(): Promise<AiStatusResponse> {
  let accessToken: string;
  try {
    accessToken = await getAccessToken();
  } catch (err) {
    if (err instanceof ServiceError) throw err;
    throw new ServiceError(
      'UNAUTHORIZED',
      'Administrator sign-in is required to check AI status.'
    );
  }

  let response: Response;
  try {
    response = await fetch(AI_ANALYSIS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ mode: 'status' }),
    });
  } catch {
    return {
      status: 'not_configured',
      message:
        'The backend AI analysis endpoint is not reachable. Start local dev with `npm run dev:vercel`.',
      requiredEnv: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'AI_PROVIDER', 'AI_API_KEY'],
    };
  }

  if (response.status === 404 || response.status === 503) {
    let message =
      'AI artwork analysis is not configured yet. Configure AI_PROVIDER and AI_API_KEY on the server.';
    let requiredEnv = ['AI_PROVIDER', 'AI_API_KEY'];

    try {
      const payload = (await response.json()) as Partial<AiStatusResponse>;
      if (payload.status === 'not_configured' && payload.message) {
        message = payload.message;
        if (Array.isArray(payload.requiredEnv)) {
          requiredEnv = payload.requiredEnv;
        }
      }
    } catch {
      // Non-JSON 404 when running Vite without Vercel dev
    }

    return { status: 'not_configured', message, requiredEnv };
  }

  if (response.status === 401) {
    throw new ServiceError(
      'UNAUTHORIZED',
      await readErrorMessage(response, 'Your administrator session is invalid or expired.')
    );
  }

  if (response.status === 403) {
    throw new ServiceError(
      'FORBIDDEN',
      await readErrorMessage(response, 'Only authorised administrators may run AI artwork analysis.')
    );
  }

  if (!response.ok) {
    throw new ServiceError(
      'NETWORK_ERROR',
      await readErrorMessage(
        response,
        `AI status check failed (HTTP ${response.status}).`
      )
    );
  }

  const payload = (await response.json()) as {
    provider?: string;
    model?: string;
    message?: string;
  };

  return {
    status: 'configured',
    provider: payload.provider ?? 'gemini',
    model: payload.model ?? 'gemini-3.5-flash-lite',
    message:
      payload.message ?? 'Administrator access verified and AI analysis endpoint is configured.',
  };
}

/**
 * Calls the secure backend endpoint to analyse an uploaded kolam photograph.
 *
 * Security & archival integrity:
 *  - No AI provider API keys ever exist in frontend code.
 *  - Returns an explicit `not_configured` state if the backend endpoint or
 *    AI provider is not configured — never pretends analysis worked.
 *  - Never accepts or returns guessed creation dates or years.
 */
export async function analyzeArtworkPhotograph(input: {
  imageUrl: string;
}): Promise<AiAnalysisResponse> {
  if (!input.imageUrl?.trim()) {
    throw new ServiceError('VALIDATION_ERROR', 'A valid artwork image URL is required.');
  }

  let accessToken: string;
  try {
    accessToken = await getAccessToken();
  } catch (err) {
    if (err instanceof ServiceError) throw err;
    throw new ServiceError(
      'UNAUTHORIZED',
      'Administrator sign-in is required to run artwork analysis.'
    );
  }

  let response: Response;
  try {
    response = await fetch(AI_ANALYSIS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        mode: 'analyze',
        imageUrl: input.imageUrl.trim(),
      }),
    });
  } catch {
    return {
      status: 'not_configured',
      message:
        'The backend AI analysis endpoint is not reachable in this environment yet. Deploy with Vercel and configure AI_PROVIDER and AI_API_KEY server-side.',
      requiredEnv: ['AI_PROVIDER', 'AI_API_KEY'],
    };
  }

  if (response.status === 404 || response.status === 503) {
    let message =
      'AI artwork analysis is not configured yet. Configure AI_PROVIDER and AI_API_KEY on the server.';
    let requiredEnv = ['AI_PROVIDER', 'AI_API_KEY'];

    try {
      const payload = (await response.json()) as Partial<AiAnalysisResponse>;
      if (payload.status === 'not_configured' && payload.message) {
        message = payload.message;
        if (Array.isArray(payload.requiredEnv)) {
          requiredEnv = payload.requiredEnv;
        }
      }
    } catch {
      // Non-JSON 404 from Vite dev server when serverless function is not running locally
    }

    return {
      status: 'not_configured',
      message,
      requiredEnv,
    };
  }

  if (response.status === 401) {
    throw new ServiceError(
      'UNAUTHORIZED',
      await readErrorMessage(response, 'Your administrator session is invalid or expired.')
    );
  }

  if (response.status === 403) {
    throw new ServiceError(
      'FORBIDDEN',
      await readErrorMessage(response, 'Only authorised administrators may run AI artwork analysis.')
    );
  }

  if (!response.ok) {
    throw new ServiceError(
      'NETWORK_ERROR',
      await readErrorMessage(
        response,
        `Artwork analysis request failed (HTTP ${response.status}).`
      )
    );
  }

  const raw = (await response.json()) as {
    provider?: string;
    model?: string;
    data?: Partial<AiAnalysisResult>;
  };

  if (!raw.data || !raw.data.title) {
    throw new ServiceError(
      'NETWORK_ERROR',
      'Artwork analysis returned an unexpected response shape.'
    );
  }

  // Strictly pick only visual/editorial fields so guessed dates can never sneak through.
  const sanitized: AiAnalysisResult = {
    title: String(raw.data.title).trim(),
    tamilTitle: String(raw.data.tamilTitle ?? '').trim(),
    description: String(raw.data.description ?? '').trim(),
    category: String(raw.data.category ?? 'uncategorized').trim(),
    motifs: Array.isArray(raw.data.motifs)
      ? raw.data.motifs.map((m) => String(m).trim()).filter(Boolean)
      : [],
    dominantColours: Array.isArray(raw.data.dominantColours)
      ? raw.data.dominantColours
          .filter(
            (c): c is { name: string; hex: string } =>
              Boolean(c) && typeof c.name === 'string' && typeof c.hex === 'string'
          )
          .map((c) => ({ name: c.name.trim(), hex: c.hex.trim() }))
      : [],
  };

  return {
    status: 'ready',
    provider: raw.provider ?? 'configured-provider',
    model: raw.model ?? 'default',
    data: sanitized,
  };
}
