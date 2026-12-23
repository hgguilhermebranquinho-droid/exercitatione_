import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CLIENT_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://127.0.0.1:5173')
    .transform((value) =>
      value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    ),
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  ALTCHA_HMAC_KEY: z.string().min(32).optional(),
  CSRF_SECRET: z.string().min(32).optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  STORE_FILE: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(240),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  VAPID_SUBJECT: z.string().default('mailto:admin@cadencia.local'),
  VAPID_PUBLIC_KEY: z.string().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().optional().default(''),
  ARCJET_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Configuração de ambiente inválida: ${parsed.error.message}`);
}

const isProd = parsed.data.NODE_ENV === 'production';

// Em produção exigimos segredos explícitos para não invalidar sessões/cookies/desafios entre reinícios
if (isProd && (!parsed.data.ALTCHA_HMAC_KEY || !parsed.data.CSRF_SECRET || !parsed.data.SESSION_SECRET)) {
  throw new Error('Em produção, ALTCHA_HMAC_KEY, CSRF_SECRET e SESSION_SECRET (mín. 32 chars) são obrigatórios.');
}

// Em desenvolvimento local mantemos segredo determinístico apenas para não desconectar a cada restart do tsx watch
const devFallbackSecret = 'dev-only-cadencia-local-secret-change-in-production-2026';

export const env = {
  ...parsed.data,
  isProd,
  ALTCHA_HMAC_KEY: parsed.data.ALTCHA_HMAC_KEY ?? (isProd ? randomBytes(32).toString('hex') : `${devFallbackSecret}-altcha`),
  CSRF_SECRET: parsed.data.CSRF_SECRET ?? (isProd ? randomBytes(32).toString('hex') : `${devFallbackSecret}-csrf`),
  SESSION_SECRET: parsed.data.SESSION_SECRET ?? (isProd ? randomBytes(32).toString('hex') : `${devFallbackSecret}-session`),
  STORE_FILE: parsed.data.STORE_FILE ?? path.resolve(process.cwd(), 'data', 'cadencia-store.json'),
  hasSupabase: Boolean(
    parsed.data.SUPABASE_URL &&
      parsed.data.SUPABASE_ANON_KEY &&
      !parsed.data.SUPABASE_URL.includes('seu-projeto.supabase.co') &&
      !parsed.data.SUPABASE_ANON_KEY.includes('sua_anon_key')
  ),
  hasVapid: Boolean(parsed.data.VAPID_PUBLIC_KEY && parsed.data.VAPID_PRIVATE_KEY),
};
