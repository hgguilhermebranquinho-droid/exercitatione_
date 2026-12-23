import { createClient } from '@supabase/supabase-js';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../env.js';
import { defineAbilitiesFor, type AppAbility } from '../security/abilities.js';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../security/session.js';
import type { LocalStore } from '../storage/localStore.js';

export interface AuthenticatedRequest extends Request {
  user?: { id: string; email?: string; displayName?: string; token: string };
  ability: AppAbility;
}

export function createAuthMiddleware(store: LocalStore) {
  return async function attachAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const authReq = req as AuthenticatedRequest;
    authReq.ability = defineAbilitiesFor(null);

    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken =
      typeof (req as { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? (req as { cookies: Record<string, string> }).cookies[SESSION_COOKIE_NAME]
        : '';

    const token = bearerToken || cookieToken;
    if (!token) {
      return next();
    }

    if (env.hasSupabase && env.SUPABASE_URL) {
      try {
        const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await supabase.auth.getUser(token);
        if (!error && data.user) {
          authReq.user = {
            id: data.user.id,
            email: data.user.email,
            displayName: (data.user.user_metadata?.display_name as string | undefined) || undefined,
            token,
          };
          authReq.ability = defineAbilitiesFor({ id: data.user.id });
          return next();
        }
      } catch {
        // Fallback para verificação de token local caso não seja um JWT do Supabase
      }
    }

    const payload = verifySessionToken(token);
    if (payload && store.findUserById(payload.sub)) {
      authReq.user = {
        id: payload.sub,
        email: payload.email,
        displayName: payload.displayName,
        token,
      };
      authReq.ability = defineAbilitiesFor({ id: payload.sub });
    }

    next();
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authReq = req as AuthenticatedRequest;
  if (!authReq.user) {
    res.status(401).json({ error: 'Autenticação necessária.', code: 'UNAUTHORIZED' });
    return;
  }
  next();
}
