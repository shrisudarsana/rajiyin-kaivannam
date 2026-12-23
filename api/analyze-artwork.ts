/**
 * Vercel Serverless Function: POST /api/analyze-artwork
 *
 * Secure server-side endpoint for Gemini-powered kolam artwork analysis.
 *
 * Security guarantees:
 *  - Verifies the caller's Supabase JWT AND checks membership in `public.admin_users`.
 *  - Reads `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_PROVIDER`, `AI_API_KEY`,
 *    and optional `AI_MODEL` exclusively from server-side environment variables.
 *  - Never exposes or logs API keys, tokens, or secret credentials.
 *  - Returns HTTP 503 `not_configured` if required credentials are absent.
 *  - Explicitly forbids guessing creation dates, years, historical facts, or biography.
 */

import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws';

interface AnalyzeRequestBody {
  mode?: 'status' | 'analyze';
  imageUrl?: string;
}

/**
 * Safe diagnostic logger: prints stage and error/status codes ONLY.
 * Never logs tokens, API keys, image URLs, emails, UUIDs, or personal data.
 */
function logStage(level: 'info' | 'error', stage: string, code: string | number): void {
  const line = `[analyze-artwork] stage=${stage} code=${code}`;
  if (level === 'error') {
    console.error(line);
  } else {
    console.info(line);
  }
}

interface ServerlessRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: AnalyzeRequestBody | string;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: Record<string, unknown>) => void;
  end: () => void;
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const ALLOWED_CATEGORIES = [
  'Floral Kolams',
  'Geometric Kolams',
  'Colourful Mandalas',
  'Traditional Rangolis',
  'Special Creations',
] as const;

const GEMINI_SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const AI_SYSTEM_PROMPT = `
You are an art cataloguer describing a photograph of a traditional Tamil kolam or rangoli.
Inspect ONLY what is visually present in the image and return structured JSON matching the schema.

STRICT RULES:
- "title": Short editorial English descriptive title based strictly on visible motifs (no setting/surface guesses unless unmistakably visible).
- "tamilTitle": Short natural Tamil descriptive title with accurate Tamil spelling.
- "description": 1-2 serene sentences describing visible forms, symmetry, and pigments.
- "category": Must be exactly one of: ${ALLOWED_CATEGORIES.join(' | ')}.
- "motifs": 2-6 concise visible motifs.
- "dominantColours": 3-6 dominant pigment colours with descriptive names and approximate #RRGGBB hex codes.
- Do NOT guess or invent creation dates, years, seasons, Margazhi edition, locations, or personal stories.
- Do NOT include any date or year fields in your response.
`.trim();

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    tamilTitle: { type: 'STRING' },
    description: { type: 'STRING' },
    category: {
      type: 'STRING',
      enum: [...ALLOWED_CATEGORIES],
    },
    motifs: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    dominantColours: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          hex: { type: 'STRING' },
        },
        required: ['name', 'hex'],
      },
    },
  },
  required: ['title', 'tamilTitle', 'description', 'category', 'motifs', 'dominantColours'],
};

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  key: string
): string {
  const value = headers[key] ?? headers[key.toLowerCase()];
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function parseBody(body: AnalyzeRequestBody | string | undefined): AnalyzeRequestBody {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as AnalyzeRequestBody;
    } catch {
      return {};
    }
  }
  return body;
}

function isValidImageUrl(urlValue: string): boolean {
  try {
    const parsed = new URL(urlValue);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeImageMimeType(rawHeader: string | null, imageUrl: string): string {
  const base = (rawHeader ?? '').split(';')[0].trim().toLowerCase();
  if (base === 'image/jpg') return 'image/jpeg';
  if (GEMINI_SUPPORTED_MIME_TYPES.has(base)) return base;

  const pathname = (() => {
    try {
      return new URL(imageUrl).pathname.toLowerCase();
    } catch {
      return imageUrl.toLowerCase();
    }
  })();

  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.webp')) return 'image/webp';
  if (pathname.endsWith('.heic')) return 'image/heic';
  if (pathname.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced) as Record<string, unknown>;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: 'method_not_allowed',
      message: 'Only POST requests are supported.',
    });
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const publicKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const aiProvider = (process.env.AI_PROVIDER || 'none').trim().toLowerCase();
  const aiApiKey = (process.env.AI_API_KEY || '').trim();
  const aiModel = (process.env.AI_MODEL || '').trim();

  // Fail honestly when server-side Supabase verification credentials are missing.
  if (!supabaseUrl || !serviceRoleKey) {
    logStage('info', 'env_check', 'missing_supabase_server_env');
    res.status(503).json({
      status: 'not_configured',
      message:
        'Server-side Supabase credentials are not configured yet. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server environment variables.',
      requiredEnv: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'AI_PROVIDER', 'AI_API_KEY'],
    });
    return;
  }

  // Authenticate caller & verify JWT signature/expiry with Supabase Auth.
  const authHeader = getHeader(req.headers, 'authorization');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    logStage('info', 'auth_header', 'missing_bearer');
    res.status(401).json({
      error: 'unauthorized',
      message: 'Missing bearer token. Administrator sign-in is required.',
    });
    return;
  }

  const realtimeConfig = {
    // Provide `ws` transport for Node.js 20 runtimes without native WebSocket.
    transport: WebSocket as unknown as typeof globalThis.WebSocket,
  };

  const authClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: realtimeConfig,
  });

  const { data: userResult, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userResult.user) {
    logStage('info', 'jwt_verify', userError?.code || 'invalid_token');
    res.status(401).json({
      error: 'unauthorized',
      message: 'Invalid or expired authentication token.',
    });
    return;
  }

  // Check `public.admin_users` under the verified user's JWT so RLS applies directly
  // as `authenticated` (matches the exact policy used by the Admin Portal and does
  // not break if `service_role` lacks explicit table GRANTs on strict projects).
  const userScopedClient = createClient(supabaseUrl, publicKey || serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    realtime: realtimeConfig,
  });

  const { data: adminRow, error: adminError } = await userScopedClient
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userResult.user.id)
    .maybeSingle();

  if (adminError) {
    logStage('error', 'admin_check', adminError.code || 'database_error');
    res.status(500).json({
      error: 'admin_check_failed',
      message: `Unable to verify administrator permissions (${adminError.code || 'database_error'}).`,
    });
    return;
  }

  if (!adminRow?.user_id) {
    logStage('info', 'admin_check', 'not_admin');
    res.status(403).json({
      error: 'forbidden',
      message: 'Only authorised museum administrators may analyse artworks.',
    });
    return;
  }

  // Check whether an AI provider has actually been configured.
  if (!aiProvider || aiProvider === 'none' || !aiApiKey) {
    logStage('info', 'ai_config', 'not_configured');
    res.status(503).json({
      status: 'not_configured',
      message:
        'AI artwork analysis provider is not configured yet. Set AI_PROVIDER (gemini) and AI_API_KEY in server environment variables to enable this endpoint.',
      requiredEnv: ['AI_PROVIDER', 'AI_API_KEY'],
    });
    return;
  }

  const body = parseBody(req.body);

  // Authenticated health/configuration probe (avoids fetching fake URLs or calling Gemini).
  if (body.mode === 'status') {
    if (aiProvider === 'gemini') {
      const model = aiModel || DEFAULT_GEMINI_MODEL;
      logStage('info', 'status_check', 200);
      res.status(200).json({
        status: 'configured',
        provider: 'gemini',
        model,
        message: `Admin access verified and Gemini endpoint configured (model: ${model}). No photograph was analysed.`,
      });
      return;
    }

    logStage('info', 'status_check', 'unsupported_provider');
    res.status(503).json({
      status: 'not_configured',
      message: `AI provider "${aiProvider}" adapter is not activated yet. Supported provider: gemini.`,
      requiredEnv: ['AI_PROVIDER', 'AI_API_KEY'],
    });
    return;
  }

  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';

  if (!imageUrl || !isValidImageUrl(imageUrl)) {
    logStage('info', 'validate_url', 400);
    res.status(400).json({
      error: 'invalid_image_url',
      message: 'A valid http(s) imageUrl is required.',
    });
    return;
  }

  try {
    if (aiProvider === 'gemini') {
      const model = aiModel || DEFAULT_GEMINI_MODEL;

      let imgResponse: Response;
      try {
        imgResponse = await fetch(imageUrl);
      } catch (fetchErr) {
        const code =
          (fetchErr as { cause?: { code?: string }; code?: string })?.cause?.code ||
          (fetchErr as { code?: string })?.code ||
          'fetch_failed';
        logStage('error', 'image_fetch', code);
        res.status(400).json({
          error: 'image_fetch_failed',
          message: `Could not reach the photograph URL (${code}).`,
        });
        return;
      }

      if (!imgResponse.ok) {
        logStage('error', 'image_fetch', imgResponse.status);
        res.status(400).json({
          error: 'image_fetch_failed',
          message: `Could not download the photograph from the supplied URL (HTTP ${imgResponse.status}).`,
        });
        return;
      }

      const mimeType = normalizeImageMimeType(imgResponse.headers.get('content-type'), imageUrl);
      const bytes = Buffer.from(await imgResponse.arrayBuffer());
      if (bytes.length === 0) {
        logStage('error', 'image_read', 'empty_image');
        res.status(400).json({
          error: 'empty_image',
          message: 'Downloaded image file is empty.',
        });
        return;
      }

      const base64Data = bytes.toString('base64');

      let geminiRes: Response;
      try {
        geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': aiApiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: AI_SYSTEM_PROMPT },
                    {
                      inlineData: {
                        mimeType,
                        data: base64Data,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: GEMINI_RESPONSE_SCHEMA,
                temperature: 0.2,
              },
            }),
          }
        );
      } catch (gemErr) {
        const code =
          (gemErr as { cause?: { code?: string }; code?: string })?.cause?.code ||
          (gemErr as { code?: string })?.code ||
          'provider_unreachable';
        logStage('error', 'gemini_request', code);
        res.status(502).json({
          error: 'provider_unreachable',
          message: `Could not reach Gemini API (${code}).`,
        });
        return;
      }

      if (!geminiRes.ok) {
        logStage('error', 'gemini_response', geminiRes.status);
        res.status(502).json({
          error: 'provider_error',
          message: `Gemini API returned HTTP ${geminiRes.status} for model "${model}". Check AI_MODEL and API key permissions.`,
        });
        return;
      }

      const geminiPayload = (await geminiRes.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const text =
        geminiPayload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? '')
          .join('')
          .trim() ?? '';

      if (!text) {
        logStage('error', 'gemini_parse', 'empty_response');
        res.status(502).json({
          error: 'empty_ai_response',
          message: 'Gemini API returned an empty response.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = extractJsonObject(text);
      } catch {
        logStage('error', 'gemini_parse', 'invalid_json');
        res.status(502).json({
          error: 'invalid_ai_json',
          message: 'Gemini API returned text that could not be parsed as valid JSON.',
        });
        return;
      }

      const category = ALLOWED_CATEGORIES.includes(
        String(parsed.category) as (typeof ALLOWED_CATEGORIES)[number]
      )
        ? String(parsed.category)
        : 'Special Creations';

      logStage('info', 'gemini_complete', 200);
      res.status(200).json({
        status: 'ready',
        provider: 'gemini',
        model,
        data: {
          title: typeof parsed.title === 'string' ? parsed.title.trim() : '',
          tamilTitle: typeof parsed.tamilTitle === 'string' ? parsed.tamilTitle.trim() : '',
          description: typeof parsed.description === 'string' ? parsed.description.trim() : '',
          category,
          motifs: Array.isArray(parsed.motifs)
            ? parsed.motifs.map((m) => String(m).trim()).filter(Boolean)
            : [],
          dominantColours: Array.isArray(parsed.dominantColours)
            ? parsed.dominantColours
                .filter(
                  (c): c is { name: string; hex: string } =>
                    Boolean(c) &&
                    typeof c === 'object' &&
                    typeof (c as { name?: unknown }).name === 'string' &&
                    typeof (c as { hex?: unknown }).hex === 'string'
                )
                .map((c) => ({ name: c.name.trim(), hex: c.hex.trim().toUpperCase() }))
            : [],
        },
      });
      return;
    }

    logStage('info', 'ai_config', 'unsupported_provider');
    res.status(503).json({
      status: 'not_configured',
      message: `AI provider "${aiProvider}" adapter is not activated yet. Supported provider: gemini.`,
      requiredEnv: ['AI_PROVIDER', 'AI_API_KEY'],
    });
  } catch (err) {
    const code = err instanceof Error ? err.name : 'unexpected_error';
    logStage('error', 'handler_catch', code);
    res.status(500).json({
      error: 'analysis_failed',
      message: 'Unexpected error while analysing artwork photograph.',
    });
  }
}
