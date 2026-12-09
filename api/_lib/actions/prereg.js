/* Pre-registration: people reserve a Fixia VIP spot before launch. No real account exists until the admin activates them. */
import bcrypt from 'bcryptjs';
import { sb, q } from '../db.js';
import { httpError } from '../auth.js';
import { settings } from '../settings.js';
import { upload, remove, signedUrl } from '../storage.js';
import { mail } from '../mail.js';
import { genCode } from '../referral.js';
import { getPackage, applyPackage, notify, PERIOD_DAYS, PREREG_PLAN } from '../packages.js';
import { checkAccount, checkUnique, requireProof, baseUser, linkReferral } from './registration.js';

const APP = () => process.env.APP_URL || 'https://gofixia.vercel.app';
const REFERRAL_POINTS = 3;   // points the inviter earns per invited provider, paid when the admin pre-approves that provider
const patch = (path, body) => sb(path, { method: 'PATCH', prefer: 'return=minimal', body });
const COLS = 'id,role,status,email,username,phone,first_name,last_name,referral_code,referred_by,user_id,data,id_file_url,avatar_url,created_at';
const get = async (id) => {
  const r = (await sb(`preregistrations?id=eq.${q(id)}&select=*&limit=1`))?.[0];
  if (!r) throw httpError(404, 'Not found.');
  return r;
};

/* ── public ── */
export const status = async () => ({ enabled: (await settings()).prereg_enabled === 'true' });

export async function submit(_u, d) {
  if (!(await status()).enabled) throw httpError(400, 'Pre-registration is closed.');
  const role = d.role === 'provider' ? 'provider' : 'regular';
  checkAccount(d); await checkUnique(d); await requireProof(d);
  if (!(await getPackage(PREREG_PLAN[role]))) throw httpError(400, 'The VIP plan is not available yet.');

  let data = {}, avatar = null, idFile = null;
  if (role === 'provider') {
    if (!d.bizName?.trim() || !d.cityName || !d.regionName) throw httpError(400, 'Business name and location are required.');
    if (!d.avatar || !d.idFile || !d.idType) throw httpError(400, 'Photo and a government ID are required.');
    const stamp = `pre_${d.username.trim().toLowerCase()}_${Date.now()}`;
    const [av, id] = await Promise.all([upload('fixia-avatars', `${stamp}_avatar`, d.avatar), upload('fixia-ids', `${stamp}_id`, d.idFile)]);
    avatar = av.url; idFile = id.url;
    data = { bizName: d.bizName.trim(), region: d.region || null, regionName: d.regionName, province: d.province || null, provName: d.provName || null, city: d.city || null, cityName: d.cityName, barangay: d.barangay || null, brgyName: d.brgyName || null, streetAddr: d.streetAddr?.trim() || null, idType: d.idType };
  }

  let referredBy = null;
  const code = String(d.referredBy || '').trim();
  if (code) {
    const a = await sb(`users?referral_code=eq.${q(code)}&select=id&limit=1`);
    const b = await sb(`preregistrations?referral_code=eq.${q(code)}&select=id&limit=1`);
    if (a?.length || b?.length) referredBy = code;
  }

  try {
    const row = (await sb('preregistrations', { method: 'POST', body: {
      role, status: role === 'provider' ? 'pending' : 'approved',
      email: d.email.trim().toLowerCase(), username: d.username.trim().toLowerCase(), phone: d.phone.trim(),
      first_name: d.firstName.trim(), last_name: d.lastName.trim(), password_hash: await bcrypt.hash(d.password, 12),
      referral_code: genCode(), referred_by: referredBy, data, id_file_url: idFile, avatar_url: avatar,
    } }))?.[0];
    mail('prereg_confirm', { email: row.email, fullName: `${row.first_name} ${row.last_name}`, link: `${APP()}/signup?ref=${row.referral_code}` });
    return { ok: true, code: row.referral_code };
  } catch (e) {
    await remove(idFile); await remove(avatar);
    throw e;
  }
}

/* ── admin ── */
export async function list(_a, { status: st }) {
  const rows = (await sb(`preregistrations?select=${COLS}&order=created_at.asc&limit=1000${st ? `&status=eq.${q(st)}` : ''}`)) || [];
  const all = (await sb('preregistrations?select=status&limit=5000')) || [];
  const counts = {}; all.forEach((x) => { counts[x.status] = (counts[x.status] || 0) + 1; });
  const codes = [...new Set(rows.map((r) => r.referred_by).filter(Boolean))];
  const names = {};
  if (codes.length) {
    const inList = codes.map(q).join(',');
    const [a, b] = await Promise.all([
      sb(`preregistrations?referral_code=in.(${inList})&select=referral_code,first_name,last_name`),
      sb(`users?referral_code=in.(${inList})&select=referral_code,first_name,last_name`),
    ]);
    [...(a || []), ...(b || [])].forEach((x) => { names[x.referral_code] = `${x.first_name} ${x.last_name}`; });
  }
  return { counts, items: await Promise.all(rows.map(async (r) => ({ ...r, id_file_url: r.id_file_url ? await signedUrl(r.id_file_url) : null, referrer: r.referred_by ? names[r.referred_by] || r.referred_by : null }))) };
}

// provider ID checked: the ID photo is deleted right away
async function payReferrer(code) {
  const u = (await sb(`users?referral_code=eq.${q(code)}&select=id,referral_points&limit=1`))?.[0];
  if (u) { await patch(`users?id=eq.${q(u.id)}`, { referral_points: (u.referral_points || 0) + REFERRAL_POINTS }); return; }
  const p = (await sb(`preregistrations?referral_code=eq.${q(code)}&select=id,referral_points&limit=1`))?.[0];
  if (p) await patch(`preregistrations?id=eq.${q(p.id)}`, { referral_points: (p.referral_points || 0) + REFERRAL_POINTS });
}
export async function approve(_a, { id }) {
  const r = await get(id);
  if (r.status !== 'pending') throw httpError(409, 'Already handled.');
  await remove(r.id_file_url);
  await patch(`preregistrations?id=eq.${q(id)}`, { status: 'approved', id_file_url: null });
  if (r.role === 'provider' && r.referred_by) await payReferrer(r.referred_by);
}
export async function reject(_a, { id, reason }) {
  const r = await get(id);
  if (r.status !== 'pending') throw httpError(409, 'Already handled.');
  await remove(r.id_file_url); await remove(r.avatar_url);
  await sb(`preregistrations?id=eq.${q(id)}`, { method: 'DELETE', prefer: 'return=minimal' });
  mail('provider_rejected', { email: r.email, fullName: `${r.first_name} ${r.last_name}`, bizName: r.data?.bizName || '', reason });
}
export async function discard(_a, { id }) {
  const r = await get(id);
  if (r.status === 'activated') throw httpError(409, 'Already activated.');
  await remove(r.id_file_url); await remove(r.avatar_url);
  await sb(`preregistrations?id=eq.${q(id)}`, { method: 'DELETE', prefer: 'return=minimal' });
}
export async function retry(_a, { id }) {
  const r = await get(id);
  if (r.status !== 'failed') throw httpError(409, 'Not a failed item.');
  await patch(`preregistrations?id=eq.${q(id)}`, { status: 'approved' });
}

/* ── launch day: creates the real accounts, 10 at a time (the admin page repeats until none are left) ── */
async function linkOnce(user, code, paid) {
  if (!paid) return;   // invited customers earn no points, so no referral is recorded
  const had = await sb(`referrals?referred_id=eq.${q(user.id)}&select=id&limit=1`);
  if (!had?.length) await linkReferral(user, code);
  if (paid) await patch(`referrals?referred_id=eq.${q(user.id)}&status=eq.pending`, { status: 'credited', points_awarded: REFERRAL_POINTS, credited_at: new Date().toISOString() });
}

async function activateOne(r) {
  const pkg = await getPackage(PREREG_PLAN[r.role]);
  if (!pkg) throw new Error('VIP plan not found');
  let user = r.user_id ? (await sb(`users?id=eq.${q(r.user_id)}&select=*&limit=1`))?.[0] : null;

  if (!user) {
    const d = { firstName: r.first_name, lastName: r.last_name, email: r.email, username: r.username, phone: r.phone, passwordHash: r.password_hash, referredBy: r.referred_by };
    if (r.role === 'provider') {
      const p = r.data || {};
      const userRow = { ...(await baseUser(d, 'provider')), referral_code: r.referral_code, status: 'pending', package_id: pkg.id, package_name: pkg.name, ads_free: pkg.ads_free ?? false, avatar_url: r.avatar_url, payment_status: 'verified' };
      const provRow = {
        biz_name: p.bizName, cat_main: null, cat_sub: null, biz_desc: null, region: p.region || null, region_name: p.regionName,
        province: p.province || null, province_name: p.provName || null, city: p.city || null, city_name: p.cityName,
        barangay: p.barangay || null, barangay_name: p.brgyName || null, street_addr: p.streetAddr || null,
        id_type: p.idType, id_file_url: null, avatar_url: r.avatar_url, portfolio_urls: [], package_id: pkg.id,
        status: 'pending', is_featured: false, is_elite: false, avg_rating: 0, total_ratings: 0,
      };
      user = (await sb('rpc/register_provider', { method: 'POST', body: { user_data: userRow, prov_data: provRow } }))?.user;
    } else {
      const row = { ...(await baseUser(d, 'regular')), referral_code: r.referral_code, status: 'active', package_id: pkg.id, package_name: pkg.name, ads_free: pkg.ads_free ?? false, payment_status: 'verified' };
      user = (await sb('users', { method: 'POST', body: row }))?.[0];
    }
    if (r.referral_points) await patch(`users?id=eq.${q(user.id)}`, { referral_points: r.referral_points });
    await patch(`preregistrations?id=eq.${q(r.id)}`, { user_id: user.id });
  }

  if (r.role === 'provider') {
    await patch(`providers?user_id=eq.${q(user.id)}`, { status: 'approved' });
    await patch(`users?id=eq.${q(user.id)}`, { status: 'active' });
  }
  await applyPackage(user, pkg, PERIOD_DAYS[pkg.period] ?? null, { payment_method: 'prereg', payment_status: 'verified' });

  // referrals are only recorded here. Points for providers were already paid at pre-approval.
  if (r.referred_by) await linkOnce(user, r.referred_by, r.role === 'provider');
  const followers = (await sb(`preregistrations?referred_by=eq.${q(r.referral_code)}&status=eq.activated&select=user_id,role`)) || [];
  for (const f of followers) await linkOnce({ id: f.user_id }, r.referral_code, f.role === 'provider');

  await notify(user.id, 'Welcome to Fixia VIP', r.role === 'provider'
    ? 'Fixia has launched and your VIP pass is active!\n\nIMPORTANT: customers can only find you after you add at least one service. Without a service, you will not appear in search.\n\nTap "Add services" to add your first service now.'
    : 'Fixia has launched and your VIP pass is active. Enjoy!', 'welcome');
  mail('vip_welcome', { email: r.email, fullName: `${r.first_name} ${r.last_name}` });
  await patch(`preregistrations?id=eq.${q(r.id)}`, { status: 'activated', user_id: user.id, password_hash: '' });
}

export async function activate(_a, { ids } = {}) {
  const filter = Array.isArray(ids) && ids.length ? `&id=in.(${ids.map(q).join(',')})` : '';
  const rows = (await sb(`preregistrations?status=eq.approved${filter}&order=created_at.asc&limit=10&select=*`)) || [];
  let activated = 0; const failed = [];
  for (const r of rows) {
    try { await activateOne(r); activated++; }
    catch (e) {
      console.error('[prereg]', r.id, e.message);
      failed.push(`${r.email}: ${e.message}`);
      await patch(`preregistrations?id=eq.${q(r.id)}`, { status: 'failed', data: { ...(r.data || {}), error: e.message } }).catch(() => {});
    }
  }
  const left = (await sb(`preregistrations?status=eq.approved${filter}&select=id&limit=1000`)) || [];
  return { activated, failed, remaining: left.length };
}