// Browser aur server dono isi se data ka shape check karte hain.
export const LISTS = ['products', 'people', 'daily', 'purchases', 'payments'];

const arr = x => (Array.isArray(x) ? x : []);
const n = x => { const v = Number(x); return Number.isFinite(v) ? Math.max(0, v) : 0; };
const int = x => Math.round(n(x));
const t = (x, max = 200) => String(x ?? '').trim().slice(0, max);
const items = (x, rate) => arr(x).slice(0, 100).map(i => ({ p: t(i?.p, 60), q: int(i?.q), r: rate ? n(i?.r) : 0 })).filter(i => i.p && i.q > 0);
const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

const shape = {
  products: x => ({ name: t(x.name, 60), rate: n(x.rate) }),
  people: x => ({ name: t(x.name, 60), phone: t(x.phone, 20) }),
  daily: x => ({ date: x.date, orders: int(x.orders), cust: int(x.cust), rto: int(x.rto), exch: int(x.exch), rating: int(x.rating), by: t(x.by, 40), note: t(x.note), at: n(x.at) }),
  purchases: x => ({ date: x.date, person: t(x.person, 60), items: items(x.items, true), note: t(x.note), at: n(x.at) }),
  payments: x => ({ date: x.date, person: t(x.person, 60), amount: n(x.amount), mode: t(x.mode, 30), items: items(x.items, false), note: t(x.note), at: n(x.at) }),
};

// Galat record par null
export function cleanRecord(list, x) {
  if (!LISTS.includes(list) || !x || typeof x !== 'object') return null;
  const rec = { id: t(x.id, 60), ...shape[list](x) };
  if ('date' in rec && !isDate(rec.date)) return null;
  if (list === 'daily') rec.id = rec.date; // ek date ka ek hi hisab
  if (!rec.id) return null;
  if ((list === 'products' || list === 'people') && !rec.name) return null;
  if ((list === 'purchases' || list === 'payments') && !rec.person) return null;
  if (list === 'purchases' && !rec.items.length) return null;
  if (list === 'payments' && !(rec.amount > 0)) return null;
  return rec;
}

// Purane HTML page ka backup bhi chalta hai
export function cleanBackup(o) {
  if (!o || typeof o !== 'object' || !LISTS.every(l => Array.isArray(o[l]))) return null;
  const out = { biz: t(o.biz, 40) || 'Meesho Hisab' };
  for (const l of LISTS) out[l] = [...new Map(o[l].map(x => cleanRecord(l, x)).filter(Boolean).map(x => [x.id, x])).values()];
  return out;
}
export const cleanBiz = x => t(x, 40);
