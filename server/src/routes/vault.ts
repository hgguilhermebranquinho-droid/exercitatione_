import { Router } from 'express';
import { subject } from '@casl/ability';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { doubleCsrfProtection } from '../security/csrf.js';
import { hashSecret, verifySecret } from '../security/password.js';
import { pinUpdateSchema } from '../security/sanitize.js';

// Demonstra Argon2id + CASL + CSRF em um segredo gerenciado pela própria aplicação
// (as senhas principais ficam sob gestão do Supabase Auth).
const memoryPins = new Map<string, string>();

export function createVaultRouter() {
  const router = Router();

  router.post('/pin', requireAuth, doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = pinUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'PIN inválido.' });
      return;
    }

    const resource = subject('SecurityPin', { user_id: authReq.user!.id });
    if (!authReq.ability.can('update', resource)) {
      res.status(403).json({ error: 'Permissão negada.' });
      return;
    }

    const hash = await hashSecret(parsed.data.pin);
    memoryPins.set(authReq.user!.id, hash);
    res.status(200).json({ ok: true, algorithm: 'argon2id' });
  });

  router.post('/pin/verify', requireAuth, doubleCsrfProtection, async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const parsed = pinUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'PIN inválido.' });
      return;
    }

    const hash = memoryPins.get(authReq.user!.id);
    if (!hash) {
      res.status(404).json({ error: 'Nenhum PIN configurado.' });
      return;
    }

    const valid = await verifySecret(hash, parsed.data.pin);
    res.json({ valid });
  });

  return router;
}
