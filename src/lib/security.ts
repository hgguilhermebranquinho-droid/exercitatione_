import DOMPurify from 'dompurify';
import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';
import { z } from 'zod';
import { API_BASE_URL } from './supabase';

export function sanitizeText(value: string): string {
  return DOMPurify.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
}

export function sanitizeRichHtml(value: string): string {
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'br', 'p', 'ul', 'ol', 'li'],
    ALLOWED_ATTR: [],
  });
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw) return true;
  if (raw.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildSafeCoverSrc(raw?: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('data:image/') || raw.startsWith('blob:')) return raw;
  if (!isSafeHttpUrl(raw)) return null;
  return `${API_BASE_URL}/api/media/proxy?url=${encodeURIComponent(raw)}`;
}

export const readingFormSchema = z.object({
  title: z.string().trim().min(1, 'Informe o nome da obra.').max(200),
  author: z.string().trim().max(120).default(''),
  kind: z.enum(['livro', 'manga', 'hq', 'artigo']),
  status: z.enum(['lendo', 'pausado', 'concluido', 'quero_ler']),
  progressUnit: z.enum(['capitulo', 'pagina']),
  currentProgress: z.coerce.number().min(0),
  totalProgress: z.coerce.number().min(0).optional().nullable(),
  coverUrl: z
    .string()
    .trim()
    .refine((v) => isSafeHttpUrl(v), 'Use uma URL http/https válida.')
    .optional()
    .nullable(),
  screenshotUrl: z
    .string()
    .trim()
    .refine((v) => isSafeHttpUrl(v), 'Use uma URL http/https válida.')
    .optional()
    .nullable(),
});

export const transactionFormSchema = z.object({
  type: z.enum(['entrada', 'saida']),
  category: z.string().trim().min(1, 'Informe a categoria.').max(80),
  description: z.string().trim().min(1, 'Informe a descrição.').max(200),
  amountReais: z.coerce.number().positive('Valor deve ser maior que zero.'),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const fixedCostSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do custo fixo.').max(120),
  category: z.string().trim().min(1).max(80),
  amountReais: z.coerce.number().positive('Valor deve ser maior que zero.'),
  dueDay: z.coerce.number().int().min(1).max(31),
});

export type ClientAbility = MongoAbility<[string, string | Record<string, unknown>]>;

export function buildClientAbility(userId: string | null): ClientAbility {
  const { can, build } = new AbilityBuilder<ClientAbility>(createMongoAbility);
  if (userId) {
    can(
      ['read', 'create', 'update', 'delete'],
      ['ReadingItem', 'StudySession', 'StudyAssessment', 'Workout', 'FinanceTransaction'],
      { userId }
    );
  }
  return build();
}

let cachedCsrfToken: string | null = null;
let cachedAuthToken: string | null = null;

export function setClientAuthToken(token: string | null) {
  cachedAuthToken = token;
  cachedCsrfToken = null;
}

export function resetCsrfToken() {
  cachedCsrfToken = null;
}

export async function fetchCsrfToken(forceRefresh = false): Promise<string | null> {
  if (cachedCsrfToken && !forceRefresh) return cachedCsrfToken;
  try {
    const res = await fetch(`${API_BASE_URL}/api/csrf-token`, { credentials: 'include' });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrfToken?: string };
    cachedCsrfToken = data.csrfToken ?? null;
    return cachedCsrfToken;
  } catch {
    return null;
  }
}

export async function secureApiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const buildHeaders = async (forceCsrf = false) => {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (cachedAuthToken && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${cachedAuthToken}`);
    }
    if (method !== 'GET' && method !== 'HEAD') {
      const csrf = await fetchCsrfToken(forceCsrf);
      if (csrf) headers.set('X-CSRF-Token', csrf);
    }
    return headers;
  };

  let res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: await buildHeaders(false),
    credentials: 'include',
  });

  if (res.status === 403 && method !== 'GET' && method !== 'HEAD') {
    const cloned = res.clone();
    try {
      const body = (await cloned.json()) as { code?: string };
      if (body.code === 'INVALID_CSRF') {
        res = await fetch(`${API_BASE_URL}${path}`, {
          ...init,
          headers: await buildHeaders(true),
          credentials: 'include',
        });
      }
    } catch {
      // Ignora erro de parse
    }
  }

  return res;
}
