import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';
import { env } from '../env.js';
import { generateAltchaChallenge, verifyAltchaPayload } from '../security/altcha.js';
import { generateCsrfToken, doubleCsrfProtection } from '../security/csrf.js';
import { createAuthLimiter } from '../security/rateLimit.js';
import { authPayloadSchema, sanitizePlainText } from '../security/sanitize.js';
import { hashSecret, verifySecret } from '../security/password.js';
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from '../security/session.js';
import type { LocalStore } from '../storage/localStore.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

export function createSecurityRouter(store: LocalStore, authRateLimitMax?: number) {
  const router = Router();
  const authLimiter = createAuthLimiter(authRateLimitMax);

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'cadencia-security-bff',
      authMode: env.hasSupabase ? 'supabase' : 'local-argon2id',
      controls: {
        helmet: true,
        cors: true,
        rateLimit: true,
        altcha: true,
        csrf: true,
        argon2: true,
        zod: true,
        dompurify: true,
        casl: true,
        ssrfFilter: true,
        pinoRedact: true,
        wafMode: env.ARCJET_KEY ? 'arcjet' : 'coraza-ready',
      },
    });
  });

  // Emite cookie + token double-submit CSRF para chamadas mutáveis (POST/PUT/PATCH/DELETE)
  router.get('/csrf-token', (req, res) => {
    const token = generateCsrfToken(req, res);
    res.json({ csrfToken: token });
  });

  // Desafio proof-of-work ALTCHA consumido pelo widget <altcha-widget>
  router.get('/altcha/challenge', async (_req, res) => {
    const challenge = await generateAltchaChallenge();
    res.json(challenge);
  });

  router.post('/altcha/verify', authLimiter, async (req, res) => {
    const payload = typeof req.body?.payload === 'string' ? req.body.payload : '';
    const valid = await verifyAltchaPayload(payload);
    if (!valid) {
      res.status(400).json({ valid: false, error: 'Verificação ALTCHA inválida ou expirada.' });
      return;
    }
    res.json({ valid: true });
  });

  router.get('/auth/me', (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user) {
      res.status(401).json({ error: 'Não autenticado.', code: 'UNAUTHORIZED' });
      return;
    }
    res.json({
      user: {
        id: authReq.user.id,
        email: authReq.user.email,
        displayName: authReq.user.displayName ?? 'Usuário',
      },
    });
  });

  // Cadastro protegido por rate limit + CSRF + ALTCHA + Zod + sanitização + Argon2id
  router.post('/auth/signup', authLimiter, doubleCsrfProtection, async (req, res) => {
    const parsed = authPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' });
      return;
    }

    const ok = await verifyAltchaPayload(parsed.data.altcha);
    if (!ok) {
      res.status(400).json({ error: 'Falha na verificação anti-bot ALTCHA.', code: 'INVALID_ALTCHA' });
      return;
    }

    const cleanName = sanitizePlainText(parsed.data.displayName || parsed.data.email.split('@')[0] || 'Usuário');

    if (env.hasSupabase && env.SUPABASE_URL) {
      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { data: { display_name: cleanName } },
      });
      if (error || !data.user) {
        res.status(400).json({ error: error?.message ?? 'Erro ao cadastrar.' });
        return;
      }
      if (data.session?.access_token) {
        res.cookie(SESSION_COOKIE_NAME, data.session.access_token, getSessionCookieOptions());
      }
      res.status(201).json({
        user: {
          id: data.user.id,
          email: data.user.email,
          displayName: cleanName,
        },
        session: data.session,
        token: data.session?.access_token ?? null,
      });
      return;
    }

    // Modo conta local isolada com Argon2id + sessão HMAC-SHA256 HttpOnly
    if (store.findUserByEmail(parsed.data.email)) {
      res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.', code: 'EMAIL_EXISTS' });
      return;
    }

    const passwordHash = await hashSecret(parsed.data.password);
    const user = store.createUser({
      email: parsed.data.email,
      displayName: cleanName,
      passwordHash,
    });

    const token = createSessionToken({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
    });

    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    res.status(201).json({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      token,
    });
  });

  // Login protegido por rate limit + CSRF + ALTCHA + Zod
  router.post('/auth/login', authLimiter, doubleCsrfProtection, async (req, res) => {
    const parsed = authPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' });
      return;
    }

    const ok = await verifyAltchaPayload(parsed.data.altcha);
    if (!ok) {
      res.status(400).json({ error: 'Falha na verificação anti-bot ALTCHA.', code: 'INVALID_ALTCHA' });
      return;
    }

    if (env.hasSupabase && env.SUPABASE_URL) {
      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (error || !data.user || !data.session) {
        res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        return;
      }
      res.cookie(SESSION_COOKIE_NAME, data.session.access_token, getSessionCookieOptions());
      res.json({
        user: {
          id: data.user.id,
          email: data.user.email,
          displayName: (data.user.user_metadata?.display_name as string | undefined) || 'Usuário',
        },
        session: data.session,
        token: data.session.access_token,
      });
      return;
    }

    const user = store.findUserByEmail(parsed.data.email);
    if (!user || !(await verifySecret(user.passwordHash, parsed.data.password))) {
      res.status(401).json({ error: 'E-mail ou senha inválidos.', code: 'INVALID_CREDENTIALS' });
      return;
    }

    const token = createSessionToken({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
    });

    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    res.json({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      token,
    });
  });

  router.post('/auth/logout', doubleCsrfProtection, (_req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  return router;
}
