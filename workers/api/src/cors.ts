import type { Env } from './env';

export function resolveAllowedOrigins(env: Env): string[] {
  const raw = env.ALLOWED_ORIGINS?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (raw?.length) return raw;
  if (env.WEBAUTHN_ORIGIN) {
    return [
      env.WEBAUTHN_ORIGIN,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'https://localhost:5173',
    ];
  }
  return ['http://localhost:5173', 'http://127.0.0.1:5173', 'https://localhost:5173'];
}

export function corsOriginAllowed(env: Env, origin: string | undefined): string {
  if (!origin) return '';
  const allowed = resolveAllowedOrigins(env);
  return allowed.includes(origin) ? origin : '';
}