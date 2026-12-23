import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './env.js';
import { logger } from './logger.js';
import { corsPolicy, securityHeaders } from './security/headers.js';
import { createGlobalLimiter } from './security/rateLimit.js';
import { invalidCsrfTokenError } from './security/csrf.js';
import { optionalArcjetWaf } from './security/arcjet.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createSecurityRouter } from './routes/security.js';
import { createMediaRouter } from './routes/media.js';
import { createPushRouter } from './routes/push.js';
import { createVaultRouter } from './routes/vault.js';
import { createDataRouter } from './routes/data.js';
import { LocalStore } from './storage/localStore.js';

export interface AppOptions {
  globalRateLimitMax?: number;
  authRateLimitMax?: number;
  storeFilePath?: string | null;
}

export function createApp(options: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const storePath =
    options.storeFilePath !== undefined
      ? options.storeFilePath
      : env.NODE_ENV === 'test'
        ? null
        : env.STORE_FILE;
  const store = new LocalStore(storePath);

  app.use(securityHeaders());
  app.use(corsPolicy());
  app.use(optionalArcjetWaf());
  app.use(pinoHttp({ logger }));
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(createGlobalLimiter(options.globalRateLimitMax));
  app.use(createAuthMiddleware(store));

  app.use('/api', createSecurityRouter(store, options.authRateLimitMax));
  app.use('/api/data', createDataRouter(store));
  app.use('/api/media', createMediaRouter());
  app.use('/api/push', createPushRouter());
  app.use('/api/security', createVaultRouter());

  // Tratamento seguro de erros sem vazar stack traces ao cliente
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err === invalidCsrfTokenError) {
      res.status(403).json({ error: 'Token CSRF inválido ou ausente.', code: 'INVALID_CSRF' });
      return;
    }
    if (err.message.includes('CORS')) {
      res.status(403).json({ error: err.message, code: 'CORS_BLOCKED' });
      return;
    }
    logger.error({ err }, 'Erro não tratado no BFF');
    res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  return app;
}
