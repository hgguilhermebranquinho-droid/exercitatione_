import { doubleCsrf } from 'csrf-csrf';
import { env } from '../env.js';
import { SESSION_COOKIE_NAME } from './session.js';

const { generateCsrfToken, doubleCsrfProtection, invalidCsrfTokenError } = doubleCsrf({
  getSecret: () => env.CSRF_SECRET,
  getSessionIdentifier: (req) => {
    const cookieToken = (req as { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE_NAME];
    if (typeof cookieToken === 'string' && cookieToken.length > 10) {
      return cookieToken.slice(0, 48);
    }
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7, 39);
    }
    return req.ip ?? 'anonymous';
  },
  cookieName: env.isProd ? '__Host-cadencia.x-csrf-token' : 'cadencia.x-csrf-token',
  cookieOptions: {
    sameSite: env.isProd ? 'strict' : 'lax',
    path: '/',
    secure: env.isProd,
    httpOnly: true,
  },
  size: 64,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
  getCsrfTokenFromRequest: (req) => {
    const header = req.headers['x-csrf-token'];
    return typeof header === 'string' ? header : undefined;
  },
});

export { generateCsrfToken, doubleCsrfProtection, invalidCsrfTokenError };
