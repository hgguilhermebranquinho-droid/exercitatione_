import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { solveChallenge } from 'altcha-lib';
import { subject } from '@casl/ability';
import { createApp } from '../app.js';
import { hashSecret, verifySecret } from '../security/password.js';
import { sanitizeHtml, sanitizePlainText } from '../security/sanitize.js';
import { defineAbilitiesFor } from '../security/abilities.js';
import { validateExternalImageUrl } from '../security/ssrfProxy.js';

describe('Sistema de Proteção — Verificação das Camadas', () => {
  it('1. Helmet e headers de segurança estão ativos e X-Powered-By removido', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.body.controls.helmet).toBe(true);
  });

  it('2. CORS bloqueia origens não autorizadas', async () => {
    const app = createApp();
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CORS_BLOCKED');
  });

  it('3. Rate limit bloqueia requisições acima do limite configurado (HTTP 429)', async () => {
    const app = createApp({ globalRateLimitMax: 3 });
    const r1 = await request(app).get('/api/health');
    const r2 = await request(app).get('/api/health');
    const r3 = await request(app).get('/api/health');
    const r4 = await request(app).get('/api/health');
    expect([r1.status, r2.status, r3.status]).toEqual([200, 200, 200]);
    expect(r4.status).toBe(429);
    expect(r4.body.code).toBe('RATE_LIMITED');
  });

  it('4. ALTCHA gera desafio e valida solução proof-of-work corretamente', async () => {
    const app = createApp();
    const challengeRes = await request(app).get('/api/altcha/challenge');
    expect(challengeRes.status).toBe(200);
    const { algorithm, challenge, salt, maxnumber, signature } = challengeRes.body;

    // Payload inválido é rejeitado
    const invalidRes = await request(app)
      .post('/api/altcha/verify')
      .send({ payload: 'invalid-payload' });
    expect(invalidRes.status).toBe(400);

    // Resolve o desafio legitimamente para confirmar validação end-to-end
    const solved = await solveChallenge(challenge, salt, algorithm, maxnumber).promise;
    expect(solved).not.toBeNull();
    const validPayload = Buffer.from(
      JSON.stringify({
        algorithm,
        challenge,
        number: solved!.number,
        salt,
        signature,
      })
    ).toString('base64');

    const okRes = await request(app).post('/api/altcha/verify').send({ payload: validPayload });
    expect(okRes.status).toBe(200);
    expect(okRes.body.valid).toBe(true);
  });

  it('5. Proteção CSRF bloqueia POST sem token e aceita token válido double-submit', async () => {
    const app = createApp();
    const agent = request.agent(app);

    const noCsrf = await agent.post('/api/auth/login').send({});
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.code).toBe('INVALID_CSRF');

    const csrfRes = await agent.get('/api/csrf-token');
    expect(csrfRes.status).toBe(200);
    const { csrfToken } = csrfRes.body;

    // Com CSRF válido, passa da camada CSRF e cai na validação Zod (400)
    const withCsrf = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'invalido' });
    expect(withCsrf.status).toBe(400);
  });

  it('6. Argon2id gera hash seguro e verifica corretamente', async () => {
    const hash = await hashSecret('482910');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifySecret(hash, '482910')).toBe(true);
    expect(await verifySecret(hash, '000000')).toBe(false);
  });

  it('7. DOMPurify remove XSS em HTML e texto puro', () => {
    expect(sanitizeHtml('<p>Olá</p><script>alert(1)</script><img src=x onerror=alert(2)>')).toBe('<p>Olá</p>');
    expect(sanitizePlainText('<b>Título</b><script>bad()</script>')).toBe('Título');
  });

  it('8. CASL restringe acesso estritamente ao dono do recurso', () => {
    const ability = defineAbilitiesFor({ id: 'user-a' });
    expect(ability.can('update', subject('ReadingItem', { user_id: 'user-a' }))).toBe(true);
    expect(ability.can('update', subject('ReadingItem', { user_id: 'user-b' }))).toBe(false);
  });

  it('9. Proxy de imagem bloqueia URLs internas/loopback contra SSRF', async () => {
    expect(() => validateExternalImageUrl('http://127.0.0.1:8080/secret')).toThrow();
    expect(() => validateExternalImageUrl('http://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => validateExternalImageUrl('file:///etc/passwd')).toThrow();

    const app = createApp();
    const res = await request(app).get('/api/media/proxy?url=http://localhost:3001/api/health');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('SSRF_BLOCKED');
  });
});
