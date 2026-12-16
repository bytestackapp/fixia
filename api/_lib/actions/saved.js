import { sb, q } from '../db.js';
import { withServices } from './providers.js';

const FIELDS = 'id,biz_name,avatar_url,is_elite,avg_rating,total_ratings,city_name,province_name,barangay_name';

export async function list(user, { limit, offset } = {}) {
  const n = Math.min(Number(limit) || 12, 30), off = Math.max(Number(offset) || 0, 0);
  // ask for one extra row, only to know whether another page exists
  const all = (await sb(`saved_providers?user_id=eq.${q(user.id)}&order=saved_at.desc&select=provider_id&limit=${n + 1}&offset=${off}`)) || [];
  const hasMore = all.length > n, rows = all.slice(0, n);
  if (!rows.length) return { items: [], hasMore: false, next: off };
  const ids = rows.map((r) => r.provider_id).join(',');
  const provs = (await sb(`providers?id=in.(${ids})&status=eq.approved&select=${FIELDS}`)) || [];
  const byId = Object.fromEntries((await withServices(provs)).map((p) => [p.id, p]));
  return { items: rows.map((r) => byId[r.provider_id]).filter(Boolean), hasMore, next: off + n };
}

export async function set(user, { providerId, saved }) {
  const where = `user_id=eq.${q(user.id)}&provider_id=eq.${q(providerId)}`;
  await sb(`saved_providers?${where}`, { method: 'DELETE', prefer: 'return=minimal' });
  if (saved) await sb('saved_providers', { method: 'POST', prefer: 'return=minimal', body: { user_id: user.id, provider_id: providerId } });
  return { saved: !!saved };
}
