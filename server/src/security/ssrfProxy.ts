import http from 'node:http';
import https from 'node:https';
import ssrfFilter from 'ssrf-req-filter';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const REQUEST_TIMEOUT_MS = 7000;
const ALLOWED_MIME_PREFIX = 'image/';

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SsrfBlockedError';
  }
}

export function validateExternalImageUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError('URL inválida.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new SsrfBlockedError('Apenas URLs http/https são permitidas.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '169.254.169.254'
  ) {
    throw new SsrfBlockedError('Host interno ou loopback bloqueado.');
  }

  return parsed;
}

export async function fetchSafeImage(rawUrl: string): Promise<{ buffer: Buffer; contentType: string }> {
  const target = validateExternalImageUrl(rawUrl);
  const agent = ssrfFilter(target.toString());
  const client = target.protocol === 'https:' ? https : http;

  return new Promise((resolve, reject) => {
    const req = client.get(
      target,
      {
        agent,
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          'User-Agent': 'CadenciaCoverProxy/1.0',
          Accept: 'image/webp,image/png,image/jpeg,image/gif;q=0.9',
        },
      },
      (res) => {
        if ((res.statusCode ?? 500) >= 300) {
          res.resume();
          return reject(new Error(`Servidor remoto respondeu com HTTP ${res.statusCode}`));
        }

        const contentType = (res.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (!contentType.startsWith(ALLOWED_MIME_PREFIX)) {
          res.resume();
          return reject(new SsrfBlockedError('O recurso remoto não é uma imagem válida.'));
        }

        const chunks: Buffer[] = [];
        let total = 0;

        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_BYTES) {
            req.destroy();
            return reject(new Error('Imagem excede o limite máximo de 5 MB.'));
          }
          chunks.push(chunk);
        });

        res.on('end', () => resolve({ buffer: Buffer.concat(chunks), contentType }));
        res.on('error', reject);
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Tempo limite excedido ao buscar imagem.'));
    });

    req.on('error', (err) => {
      if (/private|loopback|reserved|internal|ip/i.test(err.message)) {
        return reject(new SsrfBlockedError('Destino de rede privada bloqueado por proteção SSRF.'));
      }
      return reject(err);
    });
  });
}
