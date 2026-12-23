import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  url &&
    anonKey &&
    url.startsWith('https://') &&
    !url.includes('seu-projeto.supabase.co') &&
    !anonKey.includes('sua_anon_key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const rawApiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').trim();
const isBrowserLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawApiBase);

// Na Netlify (ou outro host público), ignora VITE_API_BASE_URL se ainda apontar para localhost
export const hasBackendApi = Boolean(rawApiBase && (isBrowserLocal || !pointsToLocalhost));
export const API_BASE_URL = hasBackendApi ? rawApiBase.replace(/\/+$/, '') : '';
