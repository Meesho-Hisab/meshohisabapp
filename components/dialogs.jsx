'use client';
import { useState } from 'react';
import { DAY, account, ensure, inr, itemText, newest, nice, num, person, product, round2, same, sum, today, uid, value } from '@/lib/calc';
import { Due, Icon, Modal, useApp } from './ui';

const bad = (msg, el) => ({ msg, el });
const badDate = f => f.date.value && f.date.validity.valid ? null : bad('Sahi date chunein. Aage ki date nahi chalegi.', f.date);
const Opt = () => <span className="opt">(zaroori nahi)</span>;
const Field = ({ id, label, opt, hint, ...p }) => <div><label htmlFor={'f-' + id}>{label} {opt && <Opt />}</label><input id={'f-' + id} name={id} autoComplete="off" {...p} />{hint && <p className="hint">{hint}</p>}</div>;
const DateField = p => <Field id="date" label="Date" type="date" max={today()} {...p} />;
const Note = ({ v }) => <Field id="note" label="Note" opt maxLength={200} defaultValue={v} />;
const money = { type: 'number', inputMode: 'decimal', min: 0, step: '0.01' };
const Mode = ({ v }) => <div><label htmlFor="f-mode">Kaise diya</label><select id="f-mode" name="mode" defaultValue={v || 'UPI'}>{[...new Set(['UPI', 'Cash', 'Bank transfer', 'Cheque', ...(v ? [v] : [])])].map(m => <option key={m}>{m}</option>)}</select></div>;
function PersonField({ label, value: v, onChange, first }) {
  const { db } = useApp();
  return <><Field id="person" label={label} list="dl-per" maxLength={60} placeholder="Naam likhein ya chunein" value={v} onChange={e => onChange(e.target.value)} data-first={first || undefined} /><datalist id="dl-per">{db.people.map(p => <option key={p.id} value={p.name} />)}</datalist></>;
}
const upsert = (list, rec) => { const i = list.findIndex(x => x.id === rec.id); if (i < 0) list.push(rec); else list[i] = rec; };

/* Maal ki lines: product + pcs (+ rate) */
const blank = () => ({ k: uid(), name: '', q: '', r: '' });
const toLines = (db, items) => items?.length ? items.map(i => ({ k: uid(), name: i.p ? product(db, i.p) : '', q: i.q || '', r: i.r ?? '' })) : [blank()];
function usualRate(db, name, who) {
  const p = db.products.find(x => same(x.name, name)); if (!p) return '';
  const w = db.people.find(x => same(x.name, who));
  const last = w && db.purchases.filter(x => x.person === w.id).sort(newest).flatMap(x => x.items).find(i => i.p === p.id);
  return last?.r || p.rate || '';
}
function Lines({ lines, setLines, rate, label, who }) {
  const { db } = useApp();
  const set = (k, v) => setLines(lines.map(l => l.k === k ? { ...l, ...v } : l));
  const cls = `line ${rate ? '' : 'norate'}`;
  return <div>
    <div className={cls + ' lh'}><span>{label}</span><span>Pcs</span>{rate && <span>Rate (₹)</span>}<span /></div>
    {lines.map((l, i) => <div key={l.k} className={cls}>
      <input name="p" list="dl-prod" maxLength={60} autoComplete="off" aria-label="Product" placeholder="Product" value={l.name} autoFocus={i > 0 && !l.name} onChange={e => set(l.k, { name: e.target.value })} onBlur={e => rate && l.r === '' && set(l.k, { r: usualRate(db, e.target.value, who) })} />
      <input name="q" type="number" inputMode="numeric" min="1" step="1" aria-label="Kitne pcs" placeholder="Pcs" value={l.q} onChange={e => set(l.k, { q: e.target.value })} />
      {rate && <input name="r" {...money} aria-label="Rate per pc" placeholder="Rate ₹" value={l.r} onChange={e => set(l.k, { r: e.target.value })} />}
      <button type="button" className="icon" aria-label="Ye line hatayein" onClick={() => setLines(lines.length > 1 ? lines.filter(x => x.k !== l.k) : [blank()])}><Icon n="x" /></button>
    </div>)}
    <button type="button" className="link" onClick={() => setLines([...lines, blank()])}>+ Aur maal jodein</button>
    <datalist id="dl-prod">{db.products.map(p => <option key={p.id} value={p.name} />)}</datalist>
  </div>;
}
function readLines(f, rate) {
  const all = n => [...f.querySelectorAll(`[name=${n}]`)], P = all('p'), Q = all('q'), R = all('r'), out = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = Q[i], r = R[i];
    if (!p.value.trim() && !q.value && q.validity.valid && !r?.value) continue;
    if (!p.value.trim()) return bad('Product ka naam likhein.', p);
    if (!q.value || !q.validity.valid) return bad('Kitne pcs hain, poora number likhein.', q);
    if (rate && (!r.value || !r.validity.valid)) return bad('Rate likhein. Free maal ho to 0 likhein.', r);
    out.push({ name: p.value.trim(), q: +q.value, r: rate ? +r.value : 0 });
  }
  return out;
}
const toItems = (d, lines) => lines.map(i => ({ p: ensure(d, 'products', i.name, { rate: i.r }), q: i.q, r: i.r }));

function DailyForm({ rec: given }) {
  const { db, save } = useApp(), [rec, setRec] = useState(given || db.daily.find(x => x.date === today()));
  const [date, setDate] = useState(rec?.date || today());
  const hit = date !== rec?.date && db.daily.find(x => x.date === date);
  const submit = f => {
    const e = badDate(f); if (e) return e;
    if (hit) return bad('Is date ka hisab pehle se bhara hai.', f.date);
    if (DAY.every(([k]) => !f[k].value && f[k].validity.valid)) return bad('Kam se kam ek number bharein.', f.orders);
    for (const [k] of DAY) if (!f[k].validity.valid) return bad('Sirf poore number likhein, jaise 12.', f[k]);
    const next = { id: date, date, ...Object.fromEntries(DAY.map(([k]) => [k, +f[k].value])), note: f.note.value.trim(), at: rec?.at || Date.now() };
    return save(d => { d.daily = [...d.daily.filter(x => x.id !== rec?.id), next]; }, 'Hisab save ho gaya');
  };
  const n = { type: 'number', inputMode: 'numeric', min: 0, step: 1, placeholder: '0' };
  return <Modal title={rec ? `${nice(rec.date)} ka hisab` : 'Daily hisab'} onSave={submit}>
    <DateField value={date} onChange={e => setDate(e.target.value)} />
    {hit && <p className="hint" style={{ margin: 0 }}>Is date ka hisab pehle se hai. <button type="button" className="link" onClick={() => setRec(hit)}>Use kholein</button></p>}
    <div key={rec?.id} style={{ display: 'grid', gap: 17 }}>
      <div className="opgrid">{DAY.map(([k, l], i) => <Field key={k} id={k} label={l} data-first={i ? undefined : true} defaultValue={rec?.[k]} {...n} />)}</div>
      <Note v={rec?.note} />
    </div>
  </Modal>;
}

function PurchaseForm({ rec, productId }) {
  const { db, save } = useApp(), [who, setWho] = useState(rec ? person(db, rec.person) : '');
  const [lines, setLines] = useState(() => toLines(db, rec?.items || (productId && [{ p: productId, r: db.products.find(p => p.id === productId)?.rate || '' }])));
  const total = round2(sum(lines, l => l.q * l.r));
  const submit = f => {
    if (!who.trim()) return bad('Kisse maal liya, naam likhein.', f.person);
    const e = badDate(f); if (e) return e;
    const a = readLines(f, true); if (a.msg) return a;
    if (!a.length) return bad('Kam se kam ek product bharein.', f.querySelector('[name=p]'));
    if (f.paid && !f.paid.validity.valid) return bad('Payment ka sahi amount likhein.', f.paid);
    const paid = round2(+(f.paid?.value || 0)), now = Date.now(), full = paid >= total, id = rec?.id || uid(), payId = uid();
    return save(d => {
      const items = toItems(d, a), pid = ensure(d, 'people', who, { phone: '' });
      upsert(d.purchases, { id, date: f.date.value, person: pid, items, note: f.note.value.trim(), at: rec?.at || now });
      // Poora payment ho tabhi maal ke pcs ka payment hua mana jata hai
      if (paid > 0) d.payments.push({ id: payId, date: f.date.value, person: pid, amount: paid, mode: f.mode.value, items: full ? items.map(i => ({ ...i, r: 0 })) : [], note: full ? '' : 'Maal lete waqt diya', at: now + 1 });
    }, 'Maal entry save ho gayi');
  };
  return <Modal title={rec ? 'Maal entry badlein' : 'Maal entry'} onSave={submit}>
    <div className="two"><PersonField label="Kisse maal liya" value={who} onChange={setWho} first={!rec} /><DateField defaultValue={rec?.date || today()} /></div>
    <Lines lines={lines} setLines={setLines} rate label="Product" who={who} />
    <div className="total"><span>Total</span><span className="num">{inr(total)}</span></div>
    {!rec && <div className="two"><Field id="paid" label="Abhi kitna diya" opt placeholder="₹0" {...money} /><Mode /></div>}
    <Note v={rec?.note} />
  </Modal>;
}

function PaymentForm({ rec, personId }) {
  const { db, save } = useApp(), [who, setWho] = useState(rec || personId ? person(db, rec?.person || personId) : '');
  const [lines, setLines] = useState(() => toLines(db, rec?.items));
  const p = db.people.find(x => same(x.name, who)), due = p && round2(account(db, p.id).due + (rec?.person === p.id ? rec.amount : 0));
  const submit = f => {
    if (!who.trim()) return bad('Kisko payment kiya, naam likhein.', f.person);
    const e = badDate(f); if (e) return e;
    if (!f.amount.validity.valid || !(+f.amount.value > 0)) return bad('Sahi amount likhein.', f.amount);
    const a = readLines(f, false); if (a.msg) return a;
    const id = rec?.id || uid(), at = rec?.at || Date.now();
    return save(d => upsert(d.payments, { id, date: f.date.value, person: ensure(d, 'people', who, { phone: '' }), amount: round2(+f.amount.value), mode: f.mode.value, items: toItems(d, a), note: f.note.value.trim(), at }), 'Payment save ho gaya');
  };
  return <Modal title={rec ? 'Payment badlein' : 'Payment likhein'} onSave={submit}>
    <div className="two"><PersonField label="Kisko payment kiya" value={who} onChange={setWho} first={!rec && !personId} /><DateField defaultValue={rec?.date || today()} /></div>
    <div className="two"><Field id="amount" label="Amount (₹)" placeholder="0" defaultValue={rec?.amount} data-first={personId ? true : undefined} {...money} hint={p && (due > 0 ? `Inka ${inr(due)} baaki hai.` : due < 0 ? `Inko ${inr(-due)} advance diya hua hai.` : 'Inka hisab clear hai.')} /><Mode v={rec?.mode} /></div>
    <Lines lines={lines} setLines={setLines} label={<>Kis maal ka <span style={{ fontWeight: 400 }}>(zaroori nahi)</span></>} />
    <Note v={rec?.note} />
  </Modal>;
}

function NamedForm({ rec, list }) {
  const { db, save } = useApp(), prod = list === 'products';
  const submit = f => {
    const el = f.elements.namedItem('name'), name = el.value.trim();
    if (!name) return bad('Naam likhein.', el);
    if (db[list].some(x => x.id !== rec?.id && same(x.name, name))) return bad('Ye naam pehle se hai.', el);
    if (prod && !f.rate.validity.valid) return bad('Sahi rate likhein.', f.rate);
    const id = rec?.id || uid();
    return save(d => upsert(d[list], prod ? { id, name, rate: +f.rate.value } : { id, name, phone: f.phone.value.trim() }), 'Save ho gaya');
  };
  return <Modal title={prod ? (rec ? 'Product badlein' : 'Naya product') : rec ? 'Person badlein' : 'Naya person'} onSave={submit}>
    <Field id="name" label={prod ? 'Product ka naam' : 'Naam'} maxLength={60} data-first defaultValue={rec?.name} />
    {prod ? <Field id="rate" label="Rate per pc (₹)" opt defaultValue={rec?.rate || ''} {...money} hint="Nayi maal entry me ye rate apne aap aa jayega." /> : <Field id="phone" label="Phone" opt type="tel" maxLength={20} defaultValue={rec?.phone} />}
  </Modal>;
}

// Product ki Entry 1, 2, 3...
function History({ id }) {
  const { db } = useApp();
  const a = db.purchases.filter(x => x.items.some(i => i.p === id)).sort((a, b) => newest(b, a)).flatMap(x => x.items.filter(i => i.p === id).map(i => ({ x, i }))).map((z, n) => ({ ...z, n: n + 1 })).reverse();
  return <Modal title={product(db, id)}><ul className="rows inset">{a.map(({ x, i, n }) => <li key={n}><div><b>Entry {n}</b><span className="sub">{person(db, x.person)} se, {nice(x.date)}</span></div><div className="rt"><b className="num">{num(i.q)} pcs</b><span className="sub num">{inr(i.r)} rate, {inr(i.q * i.r)}</span></div></li>)}</ul></Modal>;
}
function Ledger({ id }) {
  const { db } = useApp(), a = account(db, id), rows = [...a.pu.map(x => ({ ...x, buy: true })), ...a.pa].sort(newest);
  return <Modal title={`${person(db, id)} ka khata`}>
    <div className="pairs"><div className="small muted"><b className="num">{inr(a.bought)}</b>{num(a.pcs)} pcs maal liya</div><div className="small muted"><b className="num">{inr(a.paid)}</b>Payment kiya</div></div><div><Due n={a.due} /></div>
    {rows.length ? <ul className="rows inset2">{rows.map(x => <li key={x.id}><div><b>{x.buy ? 'Maal liya' : 'Payment kiya'}</b><span className="sub">{itemText(db, x.items) || x.note || x.mode}</span></div><div className="rt"><b className="num">{x.buy ? '' : '− '}{inr(x.buy ? value(x) : x.amount)}</b><span className="sub">{nice(x.date)}</span></div></li>)}</ul> : <p className="muted">Abhi koi lena-dena nahi hai.</p>}
  </Modal>;
}

const ALL = { daily: DailyForm, purchases: PurchaseForm, payments: PaymentForm, history: History, ledger: Ledger };
export function Dialog({ type, props }) {
  const C = ALL[type];
  return C ? <C {...props} /> : <NamedForm list={type} {...props} />;
}
