import { Router } from 'express';
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { env } from '../env.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { doubleCsrfProtection } from '../security/csrf.js';
import { pushSubscribeSchema, sanitizePlainText } from '../security/sanitize.js';

if (env.hasVapid) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

export function createPushRouter() {
  const router = Router();

  router.get('/public-key', (_req, res) => {
    res.json({
      enabled: env.hasVapid,
      publicKey: env.hasVapid ? env.VAPID_PUBLIC_KEY : null,
    });
  });

  router.post('/subscribe', requireAuth, doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = pushSubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Assinatura push inválida.' });
      return;
    }

    if (!authReq.ability.can('create', 'PushSubscription')) {
      res.status(403).json({ error: 'Permissão negada.' });
      return;
    }

    if (!env.hasSupabase || !env.SUPABASE_URL) {
      res.status(503).json({ error: 'Supabase não configurado.' });
      return;
    }

    const token = req.headers.authorization?.slice(7) ?? '';
    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await supabase.from('push_subscriptions').upsert({
      user_id: authReq.user!.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    });

    if (error) {
      res.status(500).json({ error: 'Erro ao salvar assinatura de notificação.' });
      return;
    }

    res.status(201).json({ ok: true });
  });

  router.post('/test', requireAuth, doubleCsrfProtection, async (req, res) => {
    if (!env.hasVapid) {
      res.status(503).json({ error: 'Chaves VAPID não configuradas no servidor.' });
      return;
    }
    const parsed = pushSubscribeSchema.safeParse(req.body?.subscription);
    if (!parsed.success) {
      res.status(400).json({ error: 'Assinatura inválida.' });
      return;
    }
    const subject = sanitizePlainText(String(req.body?.subject ?? 'Revisão diária'));
    await webpush.sendNotification(
      parsed.data,
      JSON.stringify({
        title: 'Cadência — Lembrete de Estudo',
        body: `Hoje é dia de: ${subject}. Acenda sua chama!`,
        url: '/?tab=estudos',
      })
    );
    res.json({ sent: true });
  });

  return router;
}
