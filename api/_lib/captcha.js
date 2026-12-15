import { httpError } from './auth.js';
import { clientIp } from './http.js';

// Checks a Cloudflare Turnstile token. Skipped when TURNSTILE_SECRET is not set.
export async function checkCaptcha(token, req) {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return;
  if (!token) throw httpError(400, 'Please complete the security check.');
  const body = new URLSearchParams({ secret, response: String(token) });
  const ip = clientIp(req); if (ip) body.set('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body }).then((x) => x.json()).catch(() => null);
  if (!r?.success) throw httpError(400, 'Security check failed. Please try again.');
}