import { Router } from 'express';
import { createProxyLimiter } from '../security/rateLimit.js';
import { mediaProxyQuerySchema } from '../security/sanitize.js';
import { fetchSafeImage, SsrfBlockedError } from '../security/ssrfProxy.js';

export function createMediaRouter() {
  const router = Router();
  const proxyLimiter = createProxyLimiter();

  // Proxy seguro para capas de livros/mangás informadas por URL (bloqueia IPs privados e loopback)
  router.get('/proxy', proxyLimiter, async (req, res) => {
    const parsed = mediaProxyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'URL inválida.' });
      return;
    }

    try {
      const { buffer, contentType } = await fetchSafeImage(parsed.data.url);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (err) {
      if (err instanceof SsrfBlockedError) {
        res.status(403).json({ error: err.message, code: 'SSRF_BLOCKED' });
        return;
      }
      res.status(502).json({ error: 'Não foi possível carregar a imagem remota.' });
    }
  });

  return router;
}
