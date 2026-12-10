import crypto from 'node:crypto';
import webpush from 'web-push';
import { sb, q } from './db.js';

let ready = false;
function init() {
  if (ready || !process.env.VAPID_PUBLIC_KEY) return ready;
  webpush.setVapidDetails(`mailto:${process.env.GMAIL_USER}`, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  return (ready = true);
}

/* ── Android app: Firebase Cloud Messaging ── */
let gAuth = { token: null, exp: 0 };
const account = () => { try { return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || ''); } catch { return null; } };
async function fcmToken(acc) {
  if (gAuth.token && Date.now() < gAuth.exp) return gAuth.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const body = b64({ iss: acc.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${body}`).sign(acc.private_key, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${body}.${sig}` }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('Firebase sign-in failed');
  gAuth = { token: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 };
  return gAuth.token;
}

async function sendNative(ids, { title, body, url }) {
  const acc = account();
  if (!acc) return;
  const rows = (await sb(`native_push_tokens?user_id=in.(${ids.map(q).join(',')})&select=id,token`)) || [];
  if (!rows.length) return;
  const access = await fcmToken(acc);
  await Promise.all(rows.map(async (t) => {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: {
        token: t.token,
        notification: { title, body },
        data: { url },
        android: { priority: 'HIGH', notification: { channel_id: 'fixia', sound: 'default', default_vibrate_timings: true, notification_priority: 'PRIORITY_MAX', color: '#F2622B' } },
      } }),
    });
    if (r.ok) return;
    const j = await r.json().catch(() => ({}));
    if (r.status === 404 || j.error?.details?.some((d) => d.errorCode === 'UNREGISTERED')) {
      await sb(`native_push_tokens?id=eq.${q(t.id)}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
    } else console.warn('[push:fcm]', r.status, JSON.stringify(j).slice(0, 200));
  }));
}

/* ── Web / installed web app ── */
async function sendWeb(ids, { title, body, url }) {
  if (!init()) return;
  const subs = (await sb(`push_subscriptions?user_id=in.(${ids.map(q).join(',')})&select=id,subscription`)) || [];
  const payload = JSON.stringify({ title, body, url });
  await Promise.all(subs.map((s) => webpush.sendNotification(s.subscription, payload).catch((e) => {
    if (e.statusCode === 404 || e.statusCode === 410) return sb(`push_subscriptions?id=eq.${q(s.id)}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
  })));
}

// Never throws: a failed notification must not break the action that caused it.
async function send(userIds, { title = 'Fixia', body = 'You have a new notification.', url = '/' } = {}) {
  try {
    const ids = [].concat(userIds).filter(Boolean);
    if (!ids.length) return;
    const msg = { title, body, url };
    await Promise.all([
      sendWeb(ids, msg).catch((e) => console.warn('[push:web]', e.message)),
      sendNative(ids, msg).catch((e) => console.warn('[push:native]', e.message)),
    ]);
  } catch (e) { console.warn('[push]', e.message); }
}

// Vercel stops a function once it answers, so every request waits for its notifications (see http.js).
const pending = new Set();
export const flushPush = () => Promise.allSettled([...pending]);
export function pushTo(userIds, msg) {
  const p = send(userIds, msg).finally(() => pending.delete(p));
  pending.add(p);
  return p;
}