/* Demo mode (VITE_DEMO=1): no server and no database. The dummy data lives in this file, and everything the
   visitor does is kept in sessionStorage, which the browser erases when the tab is closed. */
export const DEMO = !!import.meta.env.VITE_DEMO;
export const MAIN_URL = import.meta.env.VITE_MAIN_URL || '';
export const DEMO_MSG = 'Not available in the demo. Pre-register to get your free VIP pass for 3 months.';

export const DEMO_USER = { id: 'demo-user', role: 'regular', status: 'active', firstName: 'Demo', lastName: 'User', username: 'demo', email: 'demo@fixia.ph', avatarUrl: null, packageId: 'fixia-early-birds', packageName: 'Fixia VIP', adsFree: true, subscriptionEnd: null, paymentStatus: 'verified' };

const KEY = 'fixia.demo';
const state = () => { try { return { saved: [], chats: {}, read: {}, ...(JSON.parse(sessionStorage.getItem(KEY)) || {}) }; } catch { return { saved: [], chats: {}, read: {} }; } };
const save = (s) => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };
const err = (message, status = 403) => Object.assign(new Error(message), { status });
const block = () => { throw err(DEMO_MSG); };

/* ── dummy providers ── */
const day = 86400000, ago = (d) => new Date(Date.now() - d * day).toISOString();
const NAMES = ['Maria S***', 'Jun D***', 'Ana R***', 'Carlo M***', 'Liza T***', 'Ben A***'];
const COMMENTS = ['Very professional and on time. Highly recommended!', 'Fair price and clean work. Will book again.', 'Fast response and friendly. Problem fixed in one visit.', 'Good service, explained everything clearly.', 'Great experience from start to finish.', 'Reliable and honest. Thank you!'];
const mk = (i, name, o, ls) => ({ id: `demo-p${i}`, i, name, elite: !!o.elite, rating: o.rating, n: o.n, city: o.city, province: o.prov || 'Metro Manila', bio: o.bio, since: o.since, street: o.street || '',
  listings: ls.map(([title, category, sub, priceLabel, description], k) => ({ id: `demo-p${i}-l${k + 1}`, title, category, sub, priceLabel, description })) });

const PROVIDERS = [
  mk(1, 'AirCool Pro Services', { elite: true, rating: 4.9, n: 48, city: 'Quezon City', bio: 'Aircon cleaning, repair and installation for homes and offices. Licensed technicians with a 6-month service warranty.', since: '2026-01-12', street: 'Katipunan Ave.' },
    [['Aircon cleaning', 'home', 'Aircon Service', 'Starts at ₱500 per unit', 'Split-type or window-type cleaning. Includes drain flush and filter wash.'], ['Aircon repair & freon refill', 'home', 'Aircon Service', '₱800 – ₱2,500', 'Leak check, freon refill and parts replacement.'], ['CCTV installation', 'elec', 'CCTV Installation', 'Starts at ₱6,000', '4-camera package with DVR, wiring and setup.']]),
  mk(2, 'Mang Tonyo Plumbing', { rating: 4.7, n: 32, city: 'Parañaque City', bio: 'Leaks, clogged drains, water heaters and pipe installation. Same-day service in the south of Metro Manila.', since: '2026-02-03', street: 'Sucat Road' },
    [['Leak and pipe repair', 'home', 'Plumbing', 'Starts at ₱600', 'Faucets, shower, hidden leaks and pipe replacement.'], ['Drain unclogging', 'home', 'Plumbing', '₱700 – ₱1,500', 'Kitchen, bathroom and main drain unclogging.']]),
  mk(3, 'Sparkle Home Cleaners', { rating: 4.8, n: 61, city: 'Makati City', bio: 'Trusted cleaning team for condos and houses. We bring our own equipment and supplies.', since: '2026-01-25', street: 'Pasong Tamo' },
    [['Regular house cleaning', 'clean', 'House Cleaning', 'Starts at ₱1,200', 'Sweeping, mopping, dusting, bathroom and kitchen cleaning.'], ['Deep cleaning', 'clean', 'Deep Cleaning', 'Starts at ₱3,500', 'Top-to-bottom cleaning for move-in or move-out.'], ['Sofa and carpet cleaning', 'clean', 'Carpet Cleaning', 'Starts at ₱900', 'Steam and shampoo cleaning.']]),
  mk(4, 'Glow & Go Beauty', { rating: 4.6, n: 27, city: 'Pasig City', bio: 'Home-service hair, makeup and nails. Book for weddings, parties or a simple pampering day.', since: '2026-03-14', street: 'Ortigas Ave.' },
    [['Haircut and styling', 'beauty', 'Haircut & Styling', 'Starts at ₱400', 'Haircut, blow-dry and styling at your home.'], ['Event makeup', 'beauty', 'Makeup Artist', 'Starts at ₱2,000', 'Soft glam or full glam for any event.'], ['Gel manicure', 'beauty', 'Nails Artist', 'Starts at ₱450', 'Manicure and pedicure with gel polish.']]),
  mk(5, 'FixIT Tech Repair', { elite: true, rating: 4.8, n: 40, city: 'Taguig City', bio: 'Laptop, phone and network repair. Free diagnosis and a 30-day warranty on all repairs.', since: '2026-01-30', street: 'BGC' },
    [['Laptop repair', 'tech', 'Laptop Repair', 'Diagnosis is free', 'Screen, battery, keyboard, SSD upgrade and virus removal.'], ['Phone screen replacement', 'tech', 'Phone Repair', 'Starts at ₱1,500', 'Most Android and iPhone models.'], ['WiFi and network setup', 'tech', 'Network Setup', 'Starts at ₱1,000', 'Router setup, mesh WiFi and cabling.']]),
  mk(6, 'Turbo Auto Care', { rating: 4.5, n: 19, city: 'Cebu City', prov: 'Cebu', bio: 'Honest car repair and maintenance. We explain the problem before we start any work.', since: '2026-04-02', street: 'Mandaue Road' },
    [['Change oil and PMS', 'auto', 'General Car Repair', 'Starts at ₱2,500', 'Oil, filters, fluids check and a 30-point inspection.'], ['Car wash and detailing', 'auto', 'Car Wash & Detailing', 'Starts at ₱350', 'Exterior wash, interior vacuum and waxing.']]),
  mk(7, 'BrightMinds Tutorial', { rating: 4.9, n: 22, city: 'Quezon City', bio: 'One-on-one tutoring for elementary and high school. Math, science and English. Online or at home.', since: '2026-02-18', street: 'Teachers Village' },
    [['Math and science tutoring', 'edu', 'Academic Tutoring', '₱400 per hour', 'Grades 4 to 10. Homework help and exam review.'], ['English conversation lessons', 'edu', 'Language Lessons', '₱450 per hour', 'For kids and adults.']]),
  mk(8, 'Pawfect Grooming', { rating: 4.7, n: 15, city: 'Davao City', prov: 'Davao del Sur', bio: 'Gentle grooming and boarding for dogs and cats. Pick-up and delivery available.', since: '2026-03-01', street: 'Lanang' },
    [['Full grooming', 'pet', 'Pet Grooming', 'Starts at ₱500', 'Bath, haircut, nail trim and ear cleaning.'], ['Pet boarding', 'pet', 'Pet Boarding', '₱350 per night', 'Safe and clean boarding with daily updates.']]),
  mk(9, 'Casa Verde Landscaping', { rating: 4.4, n: 9, city: 'Bacoor City', prov: 'Cavite', bio: 'Garden design, lawn care and tree trimming for homes and subdivisions.', since: '2026-05-10', street: 'Molino Road' },
    [['Garden design and landscaping', 'garden', 'Landscaping', 'Free site visit', 'From small gardens to full lot landscaping.'], ['Lawn mowing', 'garden', 'Lawn Mowing', 'Starts at ₱800', 'Mowing, edging and clean-up.']]),
  mk(10, 'SafeMove Movers', { rating: 4.6, n: 17, city: 'Manila', bio: 'House and condo moving with trained manpower and padded trucks.', since: '2026-02-27', street: 'Sampaloc' },
    [['House moving', 'moving', 'House Moving', 'Starts at ₱4,500', 'Truck, driver and 2 helpers. Packing available.'], ['Furniture delivery', 'moving', 'Furniture Delivery', 'Starts at ₱1,200', 'Safe delivery and assembly.']]),
  mk(11, 'Lens & Light Studio', { elite: true, rating: 4.9, n: 35, city: 'Makati City', bio: 'Event photographers and videographers. Weddings, birthdays, debuts and corporate events.', since: '2026-01-18', street: 'Legazpi Village' },
    [['Event photography', 'event', 'Photography', 'Starts at ₱6,000', '4 hours coverage and edited photos in 5 days.'], ['Event videography', 'event', 'Videography', 'Starts at ₱9,000', 'Highlight video with drone shots.']]),
  mk(12, 'New Handyman PH', { rating: 0, n: 0, city: 'Parañaque City', bio: 'New on Fixia. Small repairs, painting and pest control around the house.', since: '2026-11-20', street: 'BF Homes' },
    [['Handyman service', 'home', 'Handyman Services', '₱500 per hour', 'Small repairs, mounting, assembly and touch-up painting.'], ['Pest control', 'home', 'Pest Control', 'Starts at ₱1,500', 'Cockroach, ants and termite treatment.']]),
];

const shape = (p) => ({ id: p.id, name: p.name, avatarUrl: null, isElite: p.elite, rating: p.rating, reviews: p.n, city: p.city, province: p.province, barangay: '', services: [...new Set(p.listings.map((l) => l.sub))] });
const one = (id) => PROVIDERS.find((p) => p.id === id);

function find(q = {}) {
  const t = String(q.q || '').trim().toLowerCase();
  const r = PROVIDERS.filter((p) => {
    if ((q.cat || q.sub) && !p.listings.some((l) => (!q.cat || l.category === q.cat) && (!q.sub || l.sub === q.sub))) return false;
    if (q.city) { if (p.city !== q.city) return false; } else if (q.province && p.province !== q.province) return false;
    if (q.filter === 'elite' && !p.elite) return false;
    if (t && ![p.name, p.bio, p.city, p.province, ...p.listings.flatMap((l) => [l.title, l.sub])].some((s) => s.toLowerCase().includes(t))) return false;
    return true;
  });
  return r.sort((a, b) => (q.sort === 'reviews' ? b.n - a.n || b.rating - a.rating : q.sort === 'newest' ? b.since.localeCompare(a.since) : (b.elite - a.elite) || b.rating - a.rating || b.n - a.n));
}

const reviewsOf = (p) => Array.from({ length: Math.min(p.n, 4) }, (_, k) => ({ stars: p.rating >= 4.8 || k % 3 !== 2 ? 5 : 4, comment: COMMENTS[(p.i + k) % COMMENTS.length], createdAt: ago(3 + k * 9), name: NAMES[(p.i + k) % NAMES.length] }));

/* ── chat ── */
const REPLIES = (p) => [`Hello! This is ${p.name}. Thanks for your message. (Demo reply: real providers answer you here.)`, 'Sure, I am available this week. In the real app we agree on the details here, then you tap Book.', 'Thanks! Use the menu in this chat to quote one of my services. (Demo reply)'];
const visible = (msgs = []) => msgs.filter((m) => m.at <= Date.now());
const item = (m) => ({ id: m.id, mine: m.mine, body: m.body, listingId: m.listingId || null, listingTitle: m.listingTitle || null, listingPrice: m.listingPrice || null, createdAt: new Date(m.at).toISOString() });
const pidOf = (b) => b.providerId || String(b.id || '').replace(/^c-/, '');
const provOf = (b) => { const p = one(pidOf(b)); if (!p) throw err('Chat not found.', 404); return p; };
const unreadChats = (s) => Object.entries(s.chats).filter(([pid, msgs]) => { const v = visible(msgs), last = v[v.length - 1]; return last && !last.mine && last.at > (s.read[pid] || 0); }).length;

/* ── actions ── */
const AUTH = {
  me: () => ({ user: DEMO_USER }),
  logout: () => ({}),
  'prereg.status': () => ({ enabled: false }),
  'fees.public': () => ({ items: [] }),
  'packages.public': () => ({ items: [] }),
};

const APP = {
  home: (p) => { const all = find(p); return { featured: all.filter((x) => x.elite || x.n >= 30).slice(0, 8).map(shape), nearby: all.slice(0, 8).map(shape) }; },
  'providers.list': (p) => { const all = find(p), limit = Math.min(Number(p.limit) || 20, 60), off = Number(p.offset) || 0; return { total: all.length, items: all.slice(off, off + limit).map(shape) }; },
  'providers.get': (b) => {
    const p = one(b.id); if (!p) throw err('This provider is not available.', 404);
    return { provider: { ...shape(p), bio: p.bio, street: p.street, memberSince: p.since }, listings: p.listings.map((l) => ({ ...l, category: l.category })), reviews: reviewsOf(p), saved: state().saved.includes(p.id), reported: false, booking: null, isOwn: false };
  },
  'providers.contact': () => ({ phone: '09170000000' }),
  'saved.list': () => ({ items: state().saved.map(one).filter(Boolean).map(shape) }),
  'saved.set': (b) => { const s = state(); s.saved = s.saved.filter((x) => x !== b.providerId); if (b.saved) s.saved.unshift(b.providerId); save(s); return { saved: !!b.saved }; },

  'chat.list': (b) => {
    const p = provOf(b), s = state();
    s.read[p.id] = Date.now(); save(s);
    return { id: `c-${p.id}`, isCustomer: true, providerId: p.id, withName: p.name, listings: p.listings.map(({ id, title, description, priceLabel }) => ({ id, title, description, priceLabel })), items: visible(s.chats[p.id]).map(item) };
  },
  'chat.send': (b) => {
    const p = provOf(b);
    let text = String(b.body || '').trim(), tag = {};
    if (b.listingId) {
      const l = p.listings.find((x) => x.id === b.listingId);
      if (!l) throw err('That service is not available.', 400);
      tag = { listingId: l.id, listingTitle: l.title, listingPrice: l.priceLabel };
      if (!text) text = l.description || l.title;
    }
    if (!text || text.length > 500) throw err('Write a message of 1–500 characters.', 400);
    const s = state(), list = (s.chats[p.id] ||= []), now = Date.now();
    list.push({ id: `m${now}`, mine: true, body: text, at: now, ...tag });
    const n = list.filter((m) => !m.mine).length;
    const body = tag.listingTitle ? `Hi! Thanks for asking about "${tag.listingTitle}". In the real app I would send my exact quote here. (Demo reply from ${p.name})` : REPLIES(p)[n % 3];
    list.push({ id: `m${now}r`, mine: false, body, at: now + 2500 });
    save(s); return { ok: true };
  },
  'chat.clear': (b) => { const s = state(); delete s.chats[pidOf(b)]; save(s); },
  'chat.clearAll': () => { const s = state(); s.chats = {}; save(s); },
  'chat.readAll': () => { const s = state(); Object.keys(s.chats).forEach((k) => { s.read[k] = Date.now(); }); save(s); },
  'chat.inbox': () => {
    const s = state();
    const items = Object.entries(s.chats).map(([pid, msgs]) => {
      const v = visible(msgs), last = v[v.length - 1], p = one(pid);
      return last && p && { id: `c-${pid}`, name: p.name, avatarUrl: null, preview: (last.listingTitle ? `Quote: ${last.listingTitle}` : last.body).slice(0, 80), mine: last.mine, at: new Date(last.at).toISOString(), unread: !last.mine && last.at > (s.read[pid] || 0) };
    }).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at));
    return { items };
  },
  counts: () => ({ unread: 0, chat: unreadChats(state()) }),

  'bookings.list': () => ({ limit: 999, active: 0, items: [] }),
  'notifications.list': () => ({ items: [] }), 'notifications.read': () => ({}), 'notifications.clear': () => ({}),
  'messages.pending': () => ({ items: [] }), 'messages.ack': () => ({}),
  'push.key': () => ({ key: '' }),
  'ads.list': () => ({ popup: [], inline: [], config: {} }), 'ads.track': () => ({}),
  'plans.list': () => ({ items: [] }),
  'profile.get': () => ({
    account: { firstName: 'Demo', lastName: 'User', username: 'demo', email: 'demo@fixia.ph', phone: '', createdAt: ago(1), subscriptionStart: null, subscriptionEnd: null, paymentStatus: 'verified', avatarUrl: null },
    plan: { id: 'fixia-early-birds', name: 'Fixia VIP', price: 0, period: '3month', listingLimit: 0, bookingLimit: 999, adsFree: true },
    pendingUpgrade: null, provider: null, referral: null,
  }),
};

export async function demoApi(path, body = {}) {
  await new Promise((r) => setTimeout(r, 120));
  const { action, ...payload } = body;
  const run = (path === 'auth' ? AUTH : path === 'app' ? APP : {})[action];
  if (!run) return block();      // booking, payment, reports, profile changes, referrals, admin...
  return (await run(payload)) ?? { ok: true };
}