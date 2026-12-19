import { LISTS } from './clean';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
export const inr = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: round2(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(round2(n));
export const num = n => Number(n || 0).toLocaleString('en-IN');

export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
export const nice = s => dt(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const short = s => dt(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
export const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const newest = (a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0);

export const value = p => round2(sum(p.items, i => i.q * i.r));
export const pcs = p => sum(p.items, i => i.q);
const nameIn = (list, id) => list.find(x => x.id === id)?.name || 'Hata diya gaya';
export const person = (db, id) => nameIn(db.people, id);
export const product = (db, id) => nameIn(db.products, id);
export const itemText = (db, items) => items.map(i => `${num(i.q)} pcs ${product(db, i.p)}`).join(', ');

export function account(db, id) {
  const pu = db.purchases.filter(x => x.person === id), pa = db.payments.filter(x => x.person === id);
  const bought = round2(sum(pu, value)), paid = round2(sum(pa, x => x.amount));
  return { pu, pa, bought, paid, pcs: sum(pu, pcs), due: round2(bought - paid) };
}

// draft me naam dhoondhna, na mile to naya jodna
export function ensure(draft, list, name, extra) {
  let x = draft[list].find(y => same(y.name, name));
  if (!x) { x = { id: uid(), name: name.trim(), ...extra }; draft[list].push(x); }
  return x.id;
}

export function range(s) {
  const t = today();
  if (s.k === 'today') return [t, t];
  if (s.k === 'week') return [addDays(t, -6), t];
  if (s.k === 'month') return [t.slice(0, 8) + '01', t];
  if (s.k === 'custom') return s.from <= s.to ? [s.from, s.to] : [s.to, s.from];
  return ['0000-00-00', '9999-99-99'];
}
export const DAY = [['orders', 'Orders'], ['rto', 'RTO return'], ['cust', 'Customer return'], ['rating', 'Rating'], ['exch', 'Exchange']];
// RTO aur customer return orders me se hat jate hain, bache har order par MARGIN milta hai.
// Customer return (shipping), rating aur exchange par itne rupaye kat-te hain. Exchange me margin aur kharcha barabar, yani profit 0.
export const MARGIN = 70, CUT = { cust: 175, rating: 60, exch: 70 };
export const cut = x => sum(Object.keys(CUT), k => x[k] * CUT[k]);
export const sold = x => x.orders - x.rto - x.cust;
export const net = x => sold(x) * MARGIN - cut(x);
export const dayTotals = rows => Object.fromEntries(DAY.map(([k]) => [k, sum(rows, x => x[k])]));
export const monthName = m => dt(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
export const shiftMonth = (m, n) => { const d = dt(m + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
export const byMonth = daily => [...new Set(daily.map(x => x.date.slice(0, 7)))].sort().reverse().map(m => { const r = daily.filter(x => x.date.startsWith(m)); return { m, days: r.length, ...dayTotals(r) }; });
export const within = (a, [f, t]) => a.filter(x => x.date >= f && x.date <= t);

// Purane aur naye data ka farak, server ko bhejne ke liye
export function diff(prev, next) {
  const ops = [];
  for (const list of LISTS) {
    if (!prev[list]) continue; // operator ke paas sirf daily hai
    const old = new Map(prev[list].map(x => [x.id, JSON.stringify(x)]));
    for (const rec of next[list]) {
      if (!old.has(rec.id)) ops.push({ type: 'add', list, rec });
      else if (old.get(rec.id) !== JSON.stringify(rec)) ops.push({ type: 'edit', list, rec });
      old.delete(rec.id);
    }
    for (const id of old.keys()) ops.push({ type: 'del', list, id });
  }
  return ops;
}

function download(name, text, type) {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type }));
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
export const backup = ({ rev, role, operator, ...db }) => download(`hisab-backup-${today()}.json`, JSON.stringify(db, null, 1), 'application/json');
export function exportCsv(db, list, rows) {
  const out = list === 'daily'
    ? [['Date', 'Orders', 'Customer return', 'RTO return', 'Total return', 'Exchange', 'Rating', 'Margin (Rs)', 'Minus (Rs)', 'Profit (Rs)', 'Kisne bhara', 'Note'], ...rows.map(x => [x.date, x.orders, x.cust, x.rto, x.cust + x.rto, x.exch, x.rating, sold(x) * MARGIN, cut(x), net(x), x.by, x.note])]
    : list === 'payments'
      ? [['Date', 'Person', 'Kis maal ka', 'Mode', 'Amount', 'Note'], ...rows.map(x => [x.date, person(db, x.person), itemText(db, x.items), x.mode, x.amount, x.note])]
      : [['Date', 'Person', 'Product', 'Pcs', 'Rate', 'Keemat', 'Note'], ...rows.flatMap(x => x.items.map(i => [x.date, person(db, x.person), product(db, i.p), i.q, i.r, round2(i.q * i.r), x.note]))];
  // = + - @ se shuru hone wale text ko Excel formula na samjhe
  const cell = v => `"${(typeof v === 'string' && /^[=+\-@\t]/.test(v) ? "'" + v : String(v)).replace(/"/g, '""')}"`;
  download(`${list}-${today()}.csv`, '\ufeff' + out.map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}
