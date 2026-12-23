import { createChallenge, verifySolution } from 'altcha-lib';
import { env } from '../env.js';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export async function generateAltchaChallenge() {
  return createChallenge({
    hmacKey: env.ALTCHA_HMAC_KEY,
    maxNumber: 100_000,
    expires: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
}

export async function verifyAltchaPayload(payload: string): Promise<boolean> {
  if (!payload || payload.length > 8192) return false;
  try {
    return await verifySolution(payload, env.ALTCHA_HMAC_KEY, true);
  } catch {
    return false;
  }
}
