import { hash, verify, Algorithm } from '@node-rs/argon2';

// Parâmetros recomendados pela OWASP para Argon2id
// (@node-rs/argon2 produz hashes padrão $argon2id$ com binários nativos pré-compilados no Windows)
const ARGON2_OPTIONS = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

export async function hashSecret(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifySecret(digest: string, plain: string): Promise<boolean> {
  try {
    return await verify(digest, plain);
  } catch {
    return false;
  }
}
