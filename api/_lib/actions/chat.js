/* One chat per customer + provider. It never closes and is not tied to a booking. */
import { sb, q } from '../db.js';
import { httpError } from '../auth.js';
import { pushTo } from '../push.js';

const providerOf = async (user) => (await sb(`providers?user_id=eq.${q(user.id)}&select=id,biz_name,user_id&limit=1`))?.[0];

async function findOrCreate(customerId, providerId) {
  const found = (await sb(`conversations?customer_id=eq.${q(customerId)}&provider_id=eq.${q(providerId)}&limit=1`))?.[0];
  if (found) return found;
  return (await sb('conversations', { method: 'POST', body: { customer_id: customerId, provider_id: providerId } }))[0];
}

// finds the chat from a chat id, a provider id (customer side) or a booking id, and checks the person belongs to it
async function resolve(user, { id, providerId, bookingId }) {
  let conv;
  if (id) {
    conv = (await sb(`conversations?id=eq.${q(id)}&limit=1`))?.[0];
    if (!conv) throw httpError(404, 'Chat not found.');
  } else if (bookingId) {
    const b = (await sb(`inquiries?id=eq.${q(bookingId)}&select=regular_user_id,provider_id&limit=1`))?.[0];
    if (!b) throw httpError(404, 'Booking not found.');
    conv = await findOrCreate(b.regular_user_id, b.provider_id);
  } else if (providerId) {
    if (user.role !== 'regular') throw httpError(403, 'Only customer accounts can start a chat.');
    const prov = (await sb(`providers?id=eq.${q(providerId)}&status=eq.approved&select=id&limit=1`))?.[0];
    if (!prov) throw httpError(404, 'This provider is not available.');
    conv = await findOrCreate(user.id, providerId);
  } else throw httpError(400, 'Missing chat.');
  if (conv.customer_id === user.id) return { conv, side: 'customer' };
  const p = user.role === 'provider' ? await providerOf(user) : null;
  if (p && p.id === conv.provider_id) return { conv, side: 'provider' };
  throw httpError(403, 'This is not your chat.');
}

export async function list(user, d = {}) {
  const { conv, side } = await resolve(user, d);
  const cleared = side === 'customer' ? conv.customer_cleared_at : conv.provider_cleared_at;
  const since = cleared ? `&created_at=gt.${q(cleared)}` : '';
  const [rows, listings, prov, cust] = await Promise.all([
    sb(`conversation_messages?conversation_id=eq.${q(conv.id)}${since}&order=created_at.desc&limit=300&select=id,sender_id,body,listing_id,listing_title,listing_price,created_at`),
    sb(`listings?provider_id=eq.${q(conv.provider_id)}&is_active=eq.true&order=created_at.asc&select=id,title,description,price_label`),
    sb(`providers?id=eq.${q(conv.provider_id)}&select=biz_name&limit=1`),
    side === 'provider' ? sb(`users?id=eq.${q(conv.customer_id)}&select=first_name,last_name&limit=1`) : null,
  ]);
  const mineFlag = side === 'provider' ? 'provider_unread' : 'customer_unread';
  if (conv[mineFlag]) await sb(`conversations?id=eq.${q(conv.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { [mineFlag]: false } });
  const c = cust?.[0];
  return {
    id: conv.id, isCustomer: side === 'customer', providerId: conv.provider_id,
    withName: side === 'provider' ? (c ? `${c.first_name} ${c.last_name}` : 'Customer') : (prov?.[0]?.biz_name || 'Provider'),
    listings: (listings || []).map((l) => ({ id: l.id, title: l.title, description: l.description || '', priceLabel: l.price_label || '' })),
    items: (rows || []).reverse().map((m) => ({ id: m.id, mine: m.sender_id === user.id, body: m.body, listingId: m.listing_id, listingTitle: m.listing_title, listingPrice: m.listing_price, createdAt: m.created_at })),
  };
}

// send a text, or "quote" one of the provider's services (listingId)
export async function send(user, { id, body, listingId }) {
  const { conv, side } = await resolve(user, { id });
  let text = String(body || '').trim(), tag = {};
  if (listingId) {
    const l = (await sb(`listings?id=eq.${q(listingId)}&provider_id=eq.${q(conv.provider_id)}&is_active=eq.true&select=id,title,description,price_label&limit=1`))?.[0];
    if (!l) throw httpError(400, 'That service is not available.');
    tag = { listing_id: l.id, listing_title: l.title, listing_price: l.price_label || null };
    if (!text) text = (l.description || '').slice(0, 500) || l.title;
  }
  if (!text || text.length > 500) throw httpError(400, 'Write a message of 1–500 characters.');
  const last = (await sb(`conversation_messages?conversation_id=eq.${q(conv.id)}&sender_id=eq.${q(user.id)}&order=created_at.desc&limit=1&select=created_at`))?.[0];
  if (last && Date.now() - new Date(last.created_at) < 1000) throw httpError(429, 'Please slow down.');
  await sb('conversation_messages', { method: 'POST', prefer: 'return=minimal', body: { conversation_id: conv.id, sender_id: user.id, body: text, ...tag } });
  await sb(`conversations?id=eq.${q(conv.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { [side === 'provider' ? 'customer_unread' : 'provider_unread']: true, updated_at: new Date().toISOString() } });
  const otherUserId = side === 'provider' ? conv.customer_id : (await sb(`providers?id=eq.${q(conv.provider_id)}&select=user_id&limit=1`))?.[0]?.user_id;
  pushTo(otherUserId, { title: 'New message', body: (tag.listing_title ? `Quote: ${tag.listing_title}` : text).slice(0, 80), url: '/inbox' });
  return { ok: true };
}

// "delete chat": removes the history from this person's side only
export async function clear(user, { id }) {
  const { conv, side } = await resolve(user, { id });
  const last = (await sb(`conversation_messages?conversation_id=eq.${q(conv.id)}&order=created_at.desc&limit=1&select=created_at`))?.[0];
  await sb(`conversations?id=eq.${q(conv.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { [side === 'customer' ? 'customer_cleared_at' : 'provider_cleared_at']: last?.created_at || new Date().toISOString(), [side === 'customer' ? 'customer_unread' : 'provider_unread']: false } });
  return { ok: true };
}

export async function inbox(user) {
  const isPro = user.role === 'provider';
  let scope;
  if (isPro) { const p = await providerOf(user); if (!p) return { items: [] }; scope = `provider_id=eq.${q(p.id)}`; }
  else scope = `customer_id=eq.${q(user.id)}`;
  const convs = (await sb(`conversations?${scope}&order=updated_at.desc&limit=100`)) || [];
  if (!convs.length) return { items: [] };
  const msgs = (await sb(`conversation_messages?conversation_id=in.(${convs.map((c) => q(c.id)).join(',')})&order=created_at.desc&limit=500&select=conversation_id,sender_id,body,listing_title,created_at`)) || [];
  const last = {};
  msgs.forEach((m) => { last[m.conversation_id] ||= m; });
  const clearedKey = isPro ? 'provider_cleared_at' : 'customer_cleared_at';
  const list = convs.filter((c) => last[c.id] && (!c[clearedKey] || new Date(last[c.id].created_at) > new Date(c[clearedKey])));
  const who = {};
  if (list.length && isPro) {
    const us = (await sb(`users?id=in.(${[...new Set(list.map((c) => q(c.customer_id)))].join(',')})&select=id,first_name,last_name,avatar_url`)) || [];
    us.forEach((u) => { who[u.id] = { name: `${u.first_name} ${u.last_name}`, avatarUrl: u.avatar_url }; });
  } else if (list.length) {
    const ps = (await sb(`providers?id=in.(${[...new Set(list.map((c) => q(c.provider_id)))].join(',')})&select=id,biz_name,avatar_url`)) || [];
    ps.forEach((p) => { who[p.id] = { name: p.biz_name, avatarUrl: p.avatar_url }; });
  }
  return { items: list.map((c) => {
    const w = who[isPro ? c.customer_id : c.provider_id] || {}, m = last[c.id];
    return { id: c.id, name: w.name || 'User', avatarUrl: w.avatarUrl || null, preview: (m.listing_title ? `Quote: ${m.listing_title}` : m.body).slice(0, 80), mine: m.sender_id === user.id, at: m.created_at, unread: !!c[isPro ? 'provider_unread' : 'customer_unread'] };
  }) };
}

export async function unreadCount(user) {
  if (user.role === 'provider') {
    const p = await providerOf(user);
    if (!p) return 0;
    return ((await sb(`conversations?provider_id=eq.${q(p.id)}&provider_unread=eq.true&select=id`)) || []).length;
  }
  return ((await sb(`conversations?customer_id=eq.${q(user.id)}&customer_unread=eq.true&select=id`)) || []).length;
}

// used when a booking is sent: drops a note into the same chat
export async function announce(customerId, providerId, body) {
  const conv = await findOrCreate(customerId, providerId);
  await sb('conversation_messages', { method: 'POST', prefer: 'return=minimal', body: { conversation_id: conv.id, sender_id: customerId, body: String(body).slice(0, 500) } });
  await sb(`conversations?id=eq.${q(conv.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { provider_unread: true, updated_at: new Date().toISOString() } });
}

// "Read all" and "Delete all" for the Messages page
async function inboxScope(user) {
  if (user.role === 'provider') { const p = await providerOf(user); return p ? `provider_id=eq.${q(p.id)}` : null; }
  return `customer_id=eq.${q(user.id)}`;
}
export async function readAll(user) {
  const s = await inboxScope(user); if (!s) return { ok: true };
  const flag = user.role === 'provider' ? 'provider_unread' : 'customer_unread';
  await sb(`conversations?${s}&${flag}=eq.true`, { method: 'PATCH', prefer: 'return=minimal', body: { [flag]: false } });
  return { ok: true };
}
export async function clearAll(user) {
  const s = await inboxScope(user); if (!s) return { ok: true };
  const isPro = user.role === 'provider';
  await sb(`conversations?${s}`, { method: 'PATCH', prefer: 'return=minimal', body: { [isPro ? 'provider_cleared_at' : 'customer_cleared_at']: new Date().toISOString(), [isPro ? 'provider_unread' : 'customer_unread']: false } });
  return { ok: true };
}