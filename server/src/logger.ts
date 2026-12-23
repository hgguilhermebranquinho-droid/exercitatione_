import pino from 'pino';
import { env } from './env.js';

// Mascara tokens, senhas, cookies, segredos e PII antes de gravar qualquer log
export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-csrf-token"]',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.pin',
      '*.pinHash',
      '*.token',
      '*.accessToken',
      '*.refreshToken',
      '*.access_token',
      '*.refresh_token',
      '*.altcha',
      '*.email',
      '*.p256dh',
      '*.auth',
    ],
    censor: '[REDACTED]',
  },
  base: { service: 'cadencia-security-bff' },
});
