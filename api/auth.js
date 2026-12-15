/* /api/auth — everything that works without being signed in, plus sign-in / sign-out. */
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { sb, q } from './_lib/db.js';
import { issueToken, requireUser, publicUser, httpError } from './_lib/auth.js';
import { route, clientIp } from './_lib/http.js';
import { downgradeIfExpired } from './_lib/packages.js';
import * as reg from './_lib/actions/registration.js';
import * as Pay from './_lib/actions/payments.js';
import * as Pre from './_lib/actions/prereg.js';
import { feeRows, methodKey } from './_lib/fees.js';
import { checkCaptcha } from './_lib/captcha.js';

const publicFees = async () => ({
  items: (await feeRows()).filter((r) => r.is_active).map((r) => ({ key: methodKey(r), medium: r.medium, provider: r.provider, rate: Number(r.rate), fixed: Number(r.fixed), vat: Number(r.vat) })),
});

const BAD = 'Invalid credentials.';
const DUMMY = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi';
const MAX_TRIES = 3, LOCK_MIN = 15;   // wrong passwords allowed, then minutes locked

async function login(_u, { identifier, password, captcha }, req) {
  if (!identifier || !password || String(password).length > 128) throw httpError(400, BAD);
  await checkCaptcha(captcha, req);
  const id = String(identifier).trim().toLowerCase();
  const user = (await sb(`users?${id.includes('@') ? 'email' : 'username'}=eq.${q(id)}&limit=1`))?.[0];
  const ok = await bcrypt.compare(String(password), user?.password_hash || DUMMY);   // constant work either way
  if (user?.locked_until && new Date(user.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(user.locked_until) - Date.now()) / 60000);
    throw httpError(429, `Too many wrong passwords. Try again in ${mins} minute${mins === 1 ? '' : 's'}, or use Forgot password.`);
  }
  if (!user || !ok) {
    if (user) {
      const n = (user.failed_logins || 0) + 1;
      if (n >= MAX_TRIES) {
        await sb(`users?id=eq.${q(user.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { failed_logins: 0, locked_until: new Date(Date.now() + LOCK_MIN * 60000).toISOString() } });
        throw httpError(429, `Too many wrong passwords. This account is locked for ${LOCK_MIN} minutes. You can use Forgot password to unlock it now.`);
      }
      await sb(`users?id=eq.${q(user.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { failed_logins: n } });
    }
    throw httpError(401, BAD);
  }
  if (user.status === 'suspended') throw httpError(403, 'This account is suspended. Contact support if you think this is a mistake.');
  if (user.status === 'rejected') throw httpError(403, 'This application was not approved.');
  if (user.role === 'provider') {
    const prov = (await sb(`providers?user_id=eq.${q(user.id)}&select=status&limit=1`))?.[0];
    if (prov?.status === 'suspended') throw httpError(403, 'This account is suspended. Contact support if you think this is a mistake.');
  }
  const sid = crypto.randomUUID();       // a new value signs out any other device
  await sb(`users?id=eq.${q(user.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { session_token: sid, last_login_at: new Date().toISOString(), is_inactive: false, force_logout: false, last_ip: clientIp(req), failed_logins: 0, locked_until: null } });
  return { token: issueToken(user, sid), user: publicUser(await downgradeIfExpired(user)) };
}

async function me(_u, _p, req) {
  const user = await requireUser(req);
  // a fresh 30-day token every time the app checks in, so active users stay signed in
  return { user: publicUser(await downgradeIfExpired(user)), token: issueToken(user, user.session_token) };
}

async function logout(_u, p, req) {
  const user = await requireUser(req);
  await sb(`users?id=eq.${q(user.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { session_token: p?.reason === 'password' ? 'signed_out:password' : null } });
  await sb(`push_subscriptions?user_id=eq.${q(user.id)}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
  await sb(`native_push_tokens?user_id=eq.${q(user.id)}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
}

export default route({
  login, me, logout,
  'register.regular': reg.registerRegular, 'register.provider': reg.registerProvider,
  'otp.send': reg.otpSend, 'otp.verify': reg.otpVerify, 'signup.check': reg.checkDetails,
  'reset.request': reg.resetRequest, 'reset.validate': reg.resetValidate, 'reset.confirm': reg.resetConfirm,
  'packages.public': reg.publicPackages, 'fees.public': publicFees,
  'signup.pay': Pay.signupCheckout, 'signup.finish': Pay.signupFinish,
  'prereg.status': Pre.status, 'prereg.submit': Pre.submit,
});
