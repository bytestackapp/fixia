import { sb, q } from './db.js';
import { httpError } from './auth.js';
import { settings } from './settings.js';

// True when the number of featured providers reached the limit set in Admin > Settings (empty = no limit).
export async function poolFull() {
  const limit = parseInt((await settings()).featured_pool_limit) || 0;
  if (!limit) return false;
  const rows = (await sb('providers?is_featured=eq.true&select=id&limit=1000')) || [];
  return rows.length >= limit;
}

export async function assertFeaturedOpen() {
  if (await poolFull()) throw httpError(409, 'Featured plans are full right now. Please choose another plan or try again later.');
}

// Hides plans that include featured placement while the pool is full (keepId = the user's own plan).
export async function hideFeatured(items, keepId) {
  return (await poolFull()) ? items.filter((p) => !p.is_featured || p.id === keepId) : items;
}

// Starts (or restarts) a featured cycle from zero.
export async function startCycle(providerId, quota) {
  const n = parseInt(quota) || parseInt((await settings()).featured_impression_quota) || 500;
  await sb(`providers?id=eq.${q(providerId)}`, {
    method: 'PATCH', prefer: 'return=minimal',
    body: { is_featured: true, featured_impressions: 0, featured_quota: n, featured_status: 'active', featured_notice: null },
  });
  return n;
}