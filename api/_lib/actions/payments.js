/* Card / wallet payments. The browser only asks for a checkout link and later says "I came back";
   the server then asks PayPal / PayMongo whether the money arrived, and for THIS user (or sign-up) and THIS plan. */
import bcrypt from 'bcryptjs';
import { sb, q } from '../db.js';
import { httpError } from '../auth.js';
import { getPackage, calcUpgrade, applyPackage, notify, PERIOD_DAYS } from '../packages.js';
import { settings } from '../settings.js';
import { credit } from '../referral.js';
import { mail } from '../mail.js';
import { feeFor, calcFee, PM_TYPE } from '../fees.js';
import * as reg from './registration.js';
import { assertFeaturedOpen, poolFull, startCycle } from '../featured.js';

const APP = () => process.env.APP_URL || 'https://gofixia.vercel.app';
const PAYPAL = () => (process.env.PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');
const PM = 'https://api.paymongo.com/v1';
const basic = (user, pass = '') => `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
const typeOf = (user) => (user.role === 'provider' ? 'provider' : 'regular');

async function paypalToken() {
  const r = await (await fetch(`${PAYPAL()}/v1/oauth2/token`, { method: 'POST', headers: { Authorization: basic(process.env.PAYPAL_CLIENT_ID, process.env.PAYPAL_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' })).json();
  if (!r.access_token) throw httpError(502, 'PayPal is unavailable right now.');
  return r.access_token;
}

// Opens a checkout page at the processor. `owner` ties the payment to a user id, or "pending:<id>" for a sign-up.
async function startOnline(method, owner, pkg, total, back, cancel) {
  if (method === 'paypal') {
    const order = await (await fetch(`${PAYPAL()}/v2/checkout/orders`, {
      method: 'POST', headers: { Authorization: `Bearer ${await paypalToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ custom_id: `${owner}|${pkg.id}`, description: `Fixia ${pkg.name}`, amount: { currency_code: 'PHP', value: total.toFixed(2) } }], application_context: { brand_name: 'Fixia', user_action: 'PAY_NOW', return_url: back, cancel_url: cancel } }),
    })).json();
    const url = order.links?.find((l) => l.rel === 'approve')?.href;
    if (!url) { console.error('[paypal]', JSON.stringify(order)); throw httpError(502, 'Could not start PayPal checkout.'); }
    return { url, ref: order.id };
  }
  const kind = PM_TYPE[method.replace(/^paymongo_/, '')];
  if (!kind) throw httpError(400, 'Unknown payment method.');
  const s = await (await fetch(`${PM}/checkout_sessions`, {
    method: 'POST', headers: { Authorization: basic(process.env.PAYMONGO_SECRET_KEY), 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { attributes: { send_email_receipt: true, show_line_items: true, payment_method_types: [kind], line_items: [{ currency: 'PHP', amount: Math.round(total * 100), name: `Fixia ${pkg.name}`, quantity: 1 }], success_url: back, cancel_url: cancel, description: `Fixia ${pkg.name}`, metadata: { userId: owner, packageId: pkg.id } } } }),
  })).json();
  const url = s.data?.attributes?.checkout_url;
  if (!url) { console.error('[paymongo]', JSON.stringify(s.errors || s)); throw httpError(502, 'Could not start PayMongo checkout. Make sure this payment method is activated in your PayMongo account.'); }
  return { url, ref: s.data.id };
}

/* ── paid featured boost ── */
const BOOST = 'featured-boost';
async function boostContext(user) {
  if (user.role !== 'provider') throw httpError(403, 'Only providers can feature a shop.');
  const prov = (await sb(`providers?user_id=eq.${q(user.id)}&limit=1`))?.[0];
  if (!prov || prov.status !== 'approved') throw httpError(403, 'Your account must be approved first.');
  const [pkg, u, s] = await Promise.all([getPackage(prov.package_id), sb(`users?id=eq.${q(user.id)}&select=subscription_end&limit=1`).then((r) => r?.[0]), settings()]);
  const price = Number(s.featured_boost_price) || 0;
  if (price <= 0) throw httpError(400, 'Paid boost is not available right now.');
  return { prov, pkg, u, price };
}

export async function boostCheckout(user, { method }) {
  const row = await feeFor(method);
  const { prov, pkg, u, price } = await boostContext(user);
  if (!pkg?.is_featured) throw httpError(400, 'Your plan does not include featured placement.');
  if (u.subscription_end && new Date(u.subscription_end) < new Date()) throw httpError(400, 'Your plan has ended. Renew your plan first.');
  const finished = !prov.is_featured && (prov.featured_quota || 0) > 0 && (prov.featured_impressions || 0) >= prov.featured_quota;
  if (!finished) throw httpError(409, 'You can feature your shop again only after your appearances are used up.');
  if (await poolFull()) throw httpError(409, 'Featured spots are full right now. Please try again later.');
  const { total } = calcFee(price, row);
  const back = `${APP()}/payment/return?method=${method}&pkg=${BOOST}`;
  const cancel = `${APP()}/boost?cancelled=1`;
  return startOnline(method, user.id, { id: BOOST, name: 'Featured boost' }, total, back, cancel);
}

export async function boostManual(user, { method, reference, amount }) {
  if (!['gcash', 'maya', 'bank'].includes(method) || !String(reference || '').trim()) throw httpError(400, 'Enter your payment reference number.');
  const { prov, pkg, u, price } = await boostContext(user);
  if (!pkg?.is_featured) throw httpError(400, 'Your plan does not include featured placement.');
  if (u.subscription_end && new Date(u.subscription_end) < new Date()) throw httpError(400, 'Your plan has ended. Renew your plan first.');
  const finished = !prov.is_featured && (prov.featured_quota || 0) > 0 && (prov.featured_impressions || 0) >= prov.featured_quota;
  if (!finished) throw httpError(409, 'You can feature your shop again only after your appearances are used up.');
  if (await poolFull()) throw httpError(409, 'Featured spots are full right now. Please try again later.');
  if ((await sb(`featured_requests?provider_id=eq.${q(prov.id)}&status=eq.pending&select=id&limit=1`))?.length) throw httpError(409, 'You already have a boost waiting for review.');
  const ref = String(reference).trim().slice(0, 60);
  if ((await sb(`featured_requests?reference=eq.${q(ref)}&status=in.(pending,approved)&select=id&limit=1`))?.length) throw httpError(409, 'This reference number was already used.');
  const paid = Number(amount) || price;
  await sb('featured_requests', { method: 'POST', prefer: 'return=minimal', body: { provider_id: prov.id, provider_name: prov.biz_name, user_id: user.id, method, reference: ref, amount: paid, status: 'pending' } });
  const acc = (await sb(`users?id=eq.${q(user.id)}&select=first_name,last_name,email&limit=1`))?.[0];
  if (acc) mail('payment_notify', { fullName: `${acc.first_name} ${acc.last_name}`, email: acc.email, package: 'Featured boost', method, reference: ref, amount: `₱${paid}`, verified: false });
}

async function boostVerify(user, { method, ref }) {
  const { prov, price } = await boostContext(user);
  const { txn, amount } = await confirmed(method, ref, user, { id: BOOST, name: 'Featured boost', price });
  if (amount < price) throw httpError(400, 'The amount paid does not cover this boost.');
  const used = await sb(`featured_boosts?txn=eq.${q(txn)}&select=id,user_id&limit=1`);
  if (used?.length) { if (used[0].user_id === user.id) return { plan: 'Featured boost', already: true }; throw httpError(409, 'This payment was already used.'); }
  await sb('featured_boosts', { method: 'POST', prefer: 'return=minimal', body: { provider_id: prov.id, user_id: user.id, method, txn, amount } });
  await startCycle(prov.id);
  await notify(user.id, 'Featured boost active', 'Your payment was received. Your shop is featured again.', 'success');
  const u = (await sb(`users?id=eq.${q(user.id)}&select=first_name,last_name,email&limit=1`))?.[0];
  if (u) mail('payment_notify', { fullName: `${u.first_name} ${u.last_name}`, email: u.email, package: 'Featured boost', method, reference: txn, amount: `₱${amount}`, verified: true });
  return { plan: 'Featured boost', txn, amount };
}

export async function checkout(user, { packageId, method }) {
  const row = await feeFor(method);
  const pkg = await getPackage(packageId);
  if (!pkg || !pkg.is_active || pkg.price <= 0 || pkg.type !== typeOf(user)) throw httpError(400, 'Choose a paid plan for your account type.');
  const u = (await sb(`users?id=eq.${q(user.id)}&select=package_id,payment_status&limit=1`))?.[0];
  const cur = await getPackage(u.package_id);
  const finishing = user.role === 'provider' && u.payment_status === 'awaiting' && u.package_id === pkg.id;
  if (!finishing && pkg.price <= (cur?.price || 0)) throw httpError(400, 'Choose a plan higher than your current one.');
  if (!finishing && pkg.is_featured) await assertFeaturedOpen();

  const { total } = calcFee(pkg.price, row);
  const back = `${APP()}/payment/return?method=${method}&pkg=${encodeURIComponent(pkg.id)}`;
  const cancel = `${APP()}/checkout/${encodeURIComponent(pkg.id)}?cancelled=1`;
  return startOnline(method, user.id, pkg, total, back, cancel);
}

// Asks the processor what really happened. Returns { txn, amount } or throws.
async function confirmed(method, ref, user, pkg) {
  if (method === 'paypal') {
    const h = { Authorization: `Bearer ${await paypalToken()}`, 'Content-Type': 'application/json' };
    const id = encodeURIComponent(ref);
    let order = await (await fetch(`${PAYPAL()}/v2/checkout/orders/${id}/capture`, { method: 'POST', headers: h })).json();
    if (order.status !== 'COMPLETED') order = await (await fetch(`${PAYPAL()}/v2/checkout/orders/${id}`, { headers: h })).json();   // refresh: already captured
    if (order.status !== 'COMPLETED') throw httpError(400, 'PayPal has not completed this payment.');
    const unit = order.purchase_units?.[0], cap = unit?.payments?.captures?.[0];
    if ((unit?.custom_id || cap?.custom_id) !== `${user.id}|${pkg.id}`) throw httpError(403, 'This payment belongs to a different account or plan.');
    return { txn: cap?.id || ref, amount: Number(cap?.amount?.value || 0) };
  }
  const s = await (await fetch(`${PM}/checkout_sessions/${encodeURIComponent(ref)}`, { headers: { Authorization: basic(process.env.PAYMONGO_SECRET_KEY) } })).json();
  const pi = s.data?.attributes?.payment_intent?.attributes, pay = pi?.payments?.[0];
  if (pi?.status !== 'succeeded') throw httpError(400, 'PayMongo has not completed this payment.');
  const meta = s.data.attributes.metadata || {};
  if (meta.userId !== user.id || meta.packageId !== pkg.id) throw httpError(403, 'This payment belongs to a different account or plan.');
  return { txn: pay?.id || ref, amount: (pay?.attributes?.amount || 0) / 100 };
}

export async function verify(user, { method, ref, packageId }) {
  if (!method || !ref) throw httpError(400, 'Missing payment details.');
  if (packageId === BOOST) return boostVerify(user, { method, ref });
  const pkg = await getPackage(packageId);
  if (!pkg || pkg.type !== typeOf(user)) throw httpError(400, 'Plan not found.');
  const { txn, amount } = await confirmed(method, ref, user, pkg);
  if (amount < pkg.price) throw httpError(400, 'The amount paid does not cover this plan.');

  const used = await sb(`users?payment_reference=eq.${q(txn)}&select=id&limit=1`);
  if (used?.length) { if (used[0].id === user.id) return { plan: pkg.name, already: true }; throw httpError(409, 'This payment was already used.'); }

  const u = (await sb(`users?id=eq.${q(user.id)}&select=*&limit=1`))?.[0];
  const cur = await getPackage(u.package_id);
  const finishing = user.role === 'provider' && u.payment_status === 'awaiting' && u.package_id === pkg.id;
  if (!finishing && pkg.price <= (cur?.price || 0)) throw httpError(400, 'This plan is not an upgrade.');
  const days = finishing ? PERIOD_DAYS[pkg.period] ?? null : calcUpgrade(u, cur, pkg).totalDays;
  await applyPackage(u, pkg, days, { payment_method: method, payment_reference: txn, payment_amount: String(amount), payment_status: 'verified' });
  if (user.role === 'regular') await credit(user.id, 1).catch(() => {});
  mail('payment_notify', { fullName: `${u.first_name} ${u.last_name}`, email: u.email, package: pkg.name, method, reference: txn, amount: `₱${amount}`, verified: true });
  return { plan: pkg.name, txn, amount };
}

/* ── sign-up with online payment: nothing is created until the money is confirmed ── */
export async function signupCheckout(_u, d) {
  const method = d.method;
  const row = await feeFor(method);
  const role = d.role === 'provider' ? 'provider' : 'regular';
  const pkg = await reg.checkSignup(d, role);
  if (pkg.price <= 0) throw httpError(400, 'Choose a paid plan.');

  const payload = { ...d, passwordHash: await bcrypt.hash(d.password, 12) };
  ['password', 'confirm', 'proof', 'method', 'pass', 'captcha'].forEach((k) => delete payload[k]);
  const saved = (await sb('pending_signups', { method: 'POST', body: { role, package_id: pkg.id, method, payload, status: 'pending' } }))?.[0];

  const { total } = calcFee(pkg.price, row);
  const back = `${APP()}/signup/return?pid=${saved.id}`;
  try {
    const out = await startOnline(method, `pending:${saved.id}`, pkg, total, back, `${back}&cancelled=1`);
    await sb(`pending_signups?id=eq.${q(saved.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { ref: out.ref || null } });
    return { url: out.url, pid: saved.id };
  } catch (e) {
    await sb(`pending_signups?id=eq.${q(saved.id)}`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
    throw e;
  }
}

export async function signupFinish(_u, { pid }) {
  if (!/^[0-9a-f-]{36}$/i.test(String(pid || ''))) throw httpError(404, 'This payment session was not found.');
  const row = (await sb(`pending_signups?id=eq.${q(pid)}&limit=1`))?.[0];
  if (!row) throw httpError(404, 'This payment session was not found.');
  if (row.status === 'failed') throw httpError(409, 'Payment received but the account could not be created.');
  if (row.status !== 'pending') return { ok: true, role: row.role };           // already handled
  if (!row.ref) throw httpError(400, 'This payment was never started.');
  const pkg = await getPackage(row.package_id);
  if (!pkg) throw httpError(400, 'Plan not found.');

  const { txn, amount } = await confirmed(row.method, row.ref, { id: `pending:${row.id}` }, pkg);
  if (amount < pkg.price) throw httpError(400, 'The amount paid does not cover this plan.');

  const claimed = await sb(`pending_signups?id=eq.${q(row.id)}&status=eq.pending`, { method: 'PATCH', body: { status: 'processing' } });
  if (!claimed?.length) return { ok: true, role: row.role };
  try {
    const d = row.payload;
    await reg.createPaidAccount(d, row.role, pkg, { method: row.method, txn, amount });
    mail('payment_notify', { fullName: `${d.firstName} ${d.lastName}`, email: d.email, package: pkg.name, method: row.method, reference: txn, amount: `₱${amount}`, verified: true });
    await sb(`pending_signups?id=eq.${q(row.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { status: 'done', payload: {} } });   // wipe the saved details
  } catch (e) {
    console.error('[signup finish]', row.id, txn, e.message);
    await sb(`pending_signups?id=eq.${q(row.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { status: 'failed' } }).catch(() => {});
    throw httpError(409, 'Payment received but the account could not be created.');
  }
  return { ok: true, role: row.role };
}

// Used by the webhook: finds the saved sign-up that belongs to a payment and finishes it.
export async function signupFinishByRef(ref) {
  const row = (await sb(`pending_signups?ref=eq.${q(ref)}&select=id&limit=1`))?.[0];
  if (!row) return null;            // not a sign-up payment (for example, a plan upgrade)
  return signupFinish(null, { pid: row.id });
}