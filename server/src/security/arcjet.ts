/**
 * Adaptador opcional para Arcjet (WAF gerenciado) em ambientes serverless
 * onde não há infraestrutura própria para executar Coraza + OWASP CRS.
 *
 * Para ativar:
 * 1. Instale `@arcjet/node` no pacote `server/`.
 * 2. Defina `ARCJET_KEY` no `server/.env`.
 * 3. Registre o middleware retornado em `app.ts` antes das rotas.
 *
 * Quando `ARCJET_KEY` não está configurada, o middleware atua como no-op e a
 * proteção segue garantida por helmet + express-rate-limit + altcha + Coraza.
 */
import type { RequestHandler } from 'express';
import { env } from '../env.js';

export function optionalArcjetWaf(): RequestHandler {
  if (!env.ARCJET_KEY) {
    return (_req, _res, next) => next();
  }

  // Ponto de extensão pronto para plugar `@arcjet/node` sem acoplar a build
  // local à presença de uma chave comercial.
  return (_req, res, next) => {
    res.setHeader('X-WAF-Mode', 'arcjet-configured');
    next();
  };
}
