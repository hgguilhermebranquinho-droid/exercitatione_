import rateLimit from 'express-rate-limit';
import { env } from '../env.js';

export function createGlobalLimiter(max = env.RATE_LIMIT_MAX_REQUESTS, windowMs = env.RATE_LIMIT_WINDOW_MS) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Muitas requisições. Aguarde alguns instantes antes de tentar novamente.',
      code: 'RATE_LIMITED',
    },
  });
}

export function createAuthLimiter(max = env.AUTH_RATE_LIMIT_MAX, windowMs = env.RATE_LIMIT_WINDOW_MS) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Limite de tentativas de autenticação excedido. Tente novamente mais tarde.',
      code: 'AUTH_RATE_LIMITED',
    },
  });
}

export function createProxyLimiter(max = 30, windowMs = 60 * 1000) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: 'Limite de requisições de proxy de imagem excedido.',
      code: 'PROXY_RATE_LIMITED',
    },
  });
}
