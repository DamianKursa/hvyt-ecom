import { consumeRateLimit } from '@/lib/cache';

const WINDOW_SECONDS = 15 * 60;
const SUBMIT_LIMIT = 5;
const UPLOAD_LIMIT = 10;

export type ReviewGuardResult = 'ok' | 'limited' | 'unavailable' | 'honeypot';

export function reviewHoneypotTripped(value: unknown): boolean {
  return String(value ?? '').trim().length > 0;
}

/** Honeypot first, then a fixed window on the existing Redis. Honeypot hits are not counted. */
export async function reviewAbuseStatus(
  ip: string,
  website: unknown,
  bucket: 'submit' | 'upload',
): Promise<ReviewGuardResult> {
  if (reviewHoneypotTripped(website)) return 'honeypot';
  const limit = bucket === 'submit' ? SUBMIT_LIMIT : UPLOAD_LIMIT;
  const rate = await consumeRateLimit(`reviews:${bucket}:${ip || 'unknown'}`, limit, WINDOW_SECONDS);
  if (rate === 'ok') return 'ok';
  return rate;
}

export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY || '';
  const responseToken = token.trim();
  if (!secret || !responseToken) return false;

  const body = new URLSearchParams();
  body.set('secret', secret);
  body.set('response', responseToken);
  if (ip) body.set('remoteip', ip);

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!response.ok) return false;
    const data = await response.json() as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error('Turnstile verification failed:', error);
    return false;
  }
}
