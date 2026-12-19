'use client';
import { useRef, useState } from 'react';
import { account, addDays, cut, dayTotals, net, backup, exportCsv, inr, itemText, newest, nice, num, pcs, person, product, range, shiftMonth, short, sum, today, value, within } from '@/lib/calc';
import { cleanBackup } from '@/lib/clean';
import { api } from './App';
import Chart, { SERIES } from './Chart';
import { MonthCalendar, MonthDays, MonthTable, MonthTotals } from './Month';
import { Btn, Due, EditDel, Empty, Filter, Head, Password, useApp } from './ui';

const Stat = ({ k, v, s, c }) => <div className="stat"><div className="k">{c && <i className="sw" style={{ background: c }} />}{k}</div><div className="v num">{v}</div>{s && <div className="s">{s}</div>}</div>;
const Csv = ({ list, rows }) => { const { db } = useApp(); return <Btn icon="down" disabled={!rows.length} onClick={() => exportCsv(db, list, rows)}>Excel (CSV)</Btn>; };

export function Dashboard({ filter, setFilter }) {
  const { db, open } = useApp(), r = range(filter);
  const D = within(db.daily, r), P = within(db.purchases, r), Y = within(db.payments, r);
  const o = sum(D, x => x.orders), c = sum(D, x => x.cust), rto = sum(D, x => x.rto);
  const pct = n => o ? `orders ka ${(n / o * 100).toFixed(1)}%` : 'is samay ke orders nahi';
  const acc = db.people.map(p => ({ p, a: account(db, p.id) })), due = sum(acc, x => Math.max(0, x.a.due));
  const owed = acc.filter(x => x.a.due).sort((a, b) => b.a.due - a.a.due).slice(0, 6);
  const label = { today: 'Aaj, ' + nice(today()), week: 'Pichhle 7 din', month: 'Is mahine', all: 'Shuru se ab tak', custom: filter.k === 'custom' && `${nice(r[0])} se ${nice(r[1])}` }[filter.k];
  const prod = db.products.map(x => {
    const it = P.flatMap(y => y.items.filter(i => i.p === x.id));
    return { x, q: sum(it, i => i.q), v: sum(it, i => i.q * i.r), paid: sum(Y.flatMap(y => y.items.filter(i => i.p === x.id)), i => i.q) };
  }).filter(z => z.q || z.paid);
  const acts = [...P.map(x => ({ ...x, buy: true })), ...Y].sort(newest).slice(0, 8);
  return <>
    <Head title="Dashboard" sub={label}>
      <Btn primary icon="plus" onClick={() => open('daily')}>Daily hisab</Btn><Btn icon="plus" onClick={() => open('purchases')}>Maal entry</Btn><Btn icon="plus" onClick={() => open('payments')}>Payment</Btn>
    </Head>
    <Filter value={filter} onChange={setFilter} />
    <section className="panel" aria-label="Summary">
      <div className="stats six">
        <Stat k="Orders" c={SERIES[0][2]} v={num(o)} s={filter.k === 'today' && !D.length ? 'Aaj ka hisab abhi nahi bhara' : `${D.length} din ka hisab`} />
        <Stat k="Customer return" c={SERIES[1][2]} v={num(c)} s={pct(c)} /><Stat k="RTO return" c={SERIES[2][2]} v={num(rto)} s={pct(rto)} /><Stat k="Total return" v={num(c + rto)} s={pct(c + rto)} />
        <Stat k="Exchange" v={num(sum(D, x => x.exch))} s={pct(sum(D, x => x.exch))} /><Stat k="Rating" v={num(sum(D, x => x.rating))} s="Kitni rating aayi" />
      </div>
      <div className="stats money">
        <Stat k="Maal aaya" v={`${num(sum(P, pcs))} pcs`} s={`${P.length} entry`} /><Stat k="Maal ki keemat" v={inr(sum(P, value))} />
        <Stat k="Payment kiya" v={inr(sum(Y, x => x.amount))} s={`${Y.length} payment`} /><Stat k="Dena baaki" v={inr(due)} s="Ab tak ka total" />
      </div>
    </section>
    <div className="grid2">
      <section className="panel"><div className="ph"><h2>Orders aur returns{filter.k === 'today' && <span className="muted small" style={{ fontWeight: 400 }}> pichhle 7 din</span>}</h2><div className="legend">{SERIES.map(([s, l, col]) => <span key={s}><i className="sw" style={{ background: col }} />{l}</span>)}</div></div><Chart filter={filter} /></section>
      <section className="panel"><div className="ph"><h2>Kisko kitna dena hai</h2></div>{owed.length ? <ul className="rows">{owed.map(({ p, a }) => <li key={p.id}><div><button className="link" onClick={() => open('ledger', { id: p.id })}>{p.name}</button><span className="sub">{num(a.pcs)} pcs liya, {inr(a.paid)} diya</span></div><div className="rt"><Due n={a.due} /></div></li>)}</ul> : <Empty>{db.people.length ? 'Sabka hisab clear hai.' : 'Maal entry karte hi yahan persons dikhenge.'}</Empty>}</section>
    </div>
    <div className="grid2 even">
      <section className="panel"><div className="ph"><h2>Product ke hisab se</h2></div>{prod.length ? <table className="stack"><thead><tr><th>Product</th><th className="r">Maal aaya</th><th className="r">Keemat</th><th className="r">Payment hua</th></tr></thead><tbody>{prod.map(z => <tr key={z.x.id}><td data-l="Product"><b>{z.x.name}</b></td><td className="r num" data-l="Maal aaya">{num(z.q)} pcs</td><td className="r num" data-l="Keemat">{inr(z.v)}</td><td className="r num" data-l="Payment hua">{num(z.paid)} pcs</td></tr>)}</tbody></table> : <Empty>Is samay me koi maal entry nahi hai.</Empty>}</section>
      <section className="panel"><div className="ph"><h2>Maal aur payment</h2></div>{acts.length ? <ul className="rows">{acts.map(x => <li key={x.id}><div><b>{person(db, x.person)}</b> {x.buy ? 'se maal liya' : 'ko payment kiya'}<span className="sub">{itemText(db, x.items) || x.note || 'Bina maal detail ke'}</span></div><div className="rt"><b className="num">{inr(x.buy ? value(x) : x.amount)}</b><span className="sub">{short(x.date)}</span></div></li>)}</ul> : <Empty>Is samay me koi lena-dena nahi hai.</Empty>}</section>
    </div>
  </>;
}

export function Daily({ filter, setFilter }) {
  const { db, open } = useApp(), a = within(db.daily, range(filter)).sort(newest);
  const cells = (x, W = 'span') => [['Orders', x.orders], ['Customer return', x.cust], ['RTO return', x.rto], ['Total return', x.cust + x.rto], ['Exchange', x.exch], ['Rating', x.rating]].map(([l, n]) => <td key={l} className="r num" data-l={l}><W>{num(n)}</W></td>).concat(<td key="cut" className="r num" data-l="Minus"><W>{inr(cut(x))}</W></td>, <td key="net" className="r num" data-l="Profit"><b>{inr(net(x))}</b></td>);
  const tot = dayTotals(a);
  return <>
    <Head title="Daily hisab" sub="Roz ke orders, returns, exchange aur rating"><Btn primary icon="plus" onClick={() => open('daily')}>Daily hisab</Btn><Csv list="daily" rows={a} /></Head>
    <Filter value={filter} onChange={setFilter} />
    <section className="panel">{a.length ? <table className="stack"><thead><tr><th>Date</th><th className="r">Orders</th><th className="r">Customer return</th><th className="r">RTO return</th><th className="r">Total return</th><th className="r">Exchange</th><th className="r">Rating</th><th className="r">Minus</th><th className="r">Profit</th><th /></tr></thead><tbody>
      {a.map(x => <tr key={x.id}><td data-l="Date"><div><b>{nice(x.date)}</b>{x.by && <span className="sub">{x.by} ne bhara</span>}{x.note && <span className="sub">{x.note}</span>}</div></td>{cells(x)}<td className="act"><EditDel type="daily" rec={x} what={`${nice(x.date)} ka hisab`} /></td></tr>)}
      <tr><td data-l="Total"><b>{a.length} din</b></td>{cells(tot, 'b')}<td /></tr>
    </tbody></table> : <Empty action="Aaj ka hisab bharein" onClick={() => open('daily')}>Yahan abhi koi hisab nahi hai.</Empty>}</section>
  </>;
}

// Admin yahan sirf check karta hai, entry operator bharta hai
export function Monthly() {
  const { db } = useApp(), [month, setMonth] = useState(today().slice(0, 7));
  const rows = db.daily.filter(x => x.date.startsWith(month)).sort(newest);
  const end = addDays(shiftMonth(month, 1) + '-01', -1), to = end > today() ? today() : end;
  return <>
    <Head title="Mahine ka hisab" sub="Total orders, RTO, customer return aur rating"><Csv list="daily" rows={rows} /></Head>
    <MonthTotals month={month} setMonth={setMonth} />
    <div className="grid2 even">
      <MonthCalendar month={month} />
      <section className="panel"><div className="ph"><h2>Orders aur returns</h2><div className="legend">{SERIES.map(([s, l, col]) => <span key={s}><i className="sw" style={{ background: col }} />{l}</span>)}</div></div>
        {rows.length ? <Chart filter={{ k: 'custom', from: month + '-01', to }} /> : <Empty>Is mahine ki koi entry nahi hai.</Empty>}</section>
    </div>
    <MonthDays month={month} />
    <MonthTable onPick={m => { setMonth(m); scrollTo(0, 0); }} />
  </>;
}

export function Maal({ filter, setFilter, who, setWho }) {
  const { db, open } = useApp(), a = within(db.purchases, range(filter)).filter(x => !who || x.person === who).sort(newest);
  return <>
    <Head title="Maal" sub="Products aur kisse kitna maal liya"><Btn primary icon="plus" onClick={() => open('purchases')}>Maal entry</Btn><Btn icon="plus" onClick={() => open('products')}>Naya product</Btn><Csv list="purchases" rows={a} /></Head>
    {db.products.length ? <div className="cards" style={{ marginBottom: 28 }}>{db.products.map(p => {
      const it = db.purchases.flatMap(x => x.items.filter(i => i.p === p.id));
      return <section key={p.id} className="panel card"><div className="top"><h2>{p.name}</h2><div className="cardacts"><EditDel type="products" rec={p} what={p.name} /></div></div>
        <div className="pairs"><div className="small muted"><b className="num">{num(sum(it, i => i.q))} pcs</b>Total liya</div><div className="small muted"><b className="num">{inr(sum(it, i => i.q * i.r))}</b>Keemat</div></div>
        <div className="foot"><Btn icon="plus" onClick={() => open('purchases', { productId: p.id })}>Entry</Btn><Btn disabled={!it.length} onClick={() => open('history', { id: p.id })}>{it.length} entry dekhein</Btn></div></section>;
    })}</div> : <section className="panel" style={{ marginBottom: 28 }}><Empty action="Naya product" onClick={() => open('products')}>Koi product nahi hai.</Empty></section>}
    <h2 style={{ marginBottom: 12 }}>Sabhi maal entries</h2>
    <Filter value={filter} onChange={setFilter} person={who} onPerson={setWho} />
    <section className="panel">{a.length ? <table className="stack"><thead><tr><th>Date</th><th>Kisse liya</th><th>Maal</th><th className="r">Pcs</th><th className="r">Keemat</th><th /></tr></thead><tbody>{a.map(x => <tr key={x.id}>
      <td className="num" data-l="Date">{nice(x.date)}</td><td data-l="Kisse liya"><b>{person(db, x.person)}</b></td>
      <td data-l="Maal"><div>{x.items.map((i, n) => <div key={n}>{product(db, i.p)} <span className="muted num">{num(i.q)} × {inr(i.r)}</span></div>)}{x.note && <span className="sub">{x.note}</span>}</div></td>
      <td className="r num" data-l="Pcs">{num(pcs(x))}</td><td className="r num" data-l="Keemat"><b>{inr(value(x))}</b></td><td className="act"><EditDel type="purchases" rec={x} what={`${person(db, x.person)} ki maal entry`} /></td>
    </tr>)}</tbody></table> : <Empty action="Maal entry karein" onClick={() => open('purchases')}>Yahan abhi koi maal entry nahi hai.</Empty>}</section>
  </>;
}

export function Payments({ filter, setFilter, who, setWho }) {
  const { db, open } = useApp(), a = within(db.payments, range(filter)).filter(x => !who || x.person === who).sort(newest);
  return <>
    <Head title="Payment" sub="Kisko, kitna aur kis maal ka payment kiya"><Btn primary icon="plus" onClick={() => open('payments')}>Payment</Btn><Csv list="payments" rows={a} /></Head>
    <Filter value={filter} onChange={setFilter} person={who} onPerson={setWho} />
    <section className="panel">{a.length ? <><div className="ph"><h2 className="num">{inr(sum(a, x => x.amount))} diya</h2><span className="muted">{a.length} payment</span></div>
      <table className="stack"><thead><tr><th>Date</th><th>Kisko diya</th><th>Kis maal ka</th><th>Kaise</th><th className="r">Amount</th><th /></tr></thead><tbody>{a.map(x => <tr key={x.id}>
        <td className="num" data-l="Date">{nice(x.date)}</td><td data-l="Kisko diya"><b>{person(db, x.person)}</b></td>
        <td data-l="Kis maal ka"><div>{itemText(db, x.items) || <span className="muted">Detail nahi di</span>}{x.note && <span className="sub">{x.note}</span>}</div></td>
        <td data-l="Kaise">{x.mode}</td><td className="r num" data-l="Amount"><b>{inr(x.amount)}</b></td><td className="act"><EditDel type="payments" rec={x} what={`${person(db, x.person)} ka payment`} /></td>
      </tr>)}</tbody></table></> : <Empty action="Payment likhein" onClick={() => open('payments')}>Yahan abhi koi payment nahi hai.</Empty>}</section>
  </>;
}

export function People() {
  const { db, open } = useApp();
  return <>
    <Head title="Persons" sub="Jinse maal lete hain, unka poora khata"><Btn primary icon="plus" onClick={() => open('people')}>Naya person</Btn></Head>
    {db.people.length ? <div className="cards">{db.people.map(p => { const a = account(db, p.id);
      return <section key={p.id} className="panel card"><div className="top"><div><h2>{p.name}</h2><span className="muted small">{p.phone || 'Phone nahi diya'}</span></div><div className="cardacts"><EditDel type="people" rec={p} what={p.name} /></div></div>
        <div className="pairs"><div className="small muted"><b className="num">{inr(a.bought)}</b>{num(a.pcs)} pcs maal liya</div><div className="small muted"><b className="num">{inr(a.paid)}</b>Payment kiya</div></div><div><Due n={a.due} /></div>
        <div className="foot"><Btn onClick={() => open('ledger', { id: p.id })}>Khata dekhein</Btn><Btn onClick={() => open('payments', { personId: p.id })}>Payment</Btn></div></section>;
    })}</div> : <section className="panel"><Empty action="Naya person" onClick={() => open('people')}>Abhi koi person nahi hai. Maal entry me naya naam likhne par bhi yahan jud jayega.</Empty></section>}
  </>;
}

export function Settings() {
  const { db, save, say, put, signedOut } = useApp(), file = useRef(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [opErr, setOpErr] = useState('');
  const run = async fn => { setBusy(true); try { await fn(); } catch (e) { if (e.status === 401) signedOut(); return e.message; } finally { setBusy(false); } };
  const restore = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let data; try { data = cleanBackup(JSON.parse(await f.text())); } catch {}
    if (!data) return say('Ye sahi backup file nahi hai.');
    if (!confirm(`Abhi ka poora online hisab hat jayega aur backup wala aa jayega (${data.daily.length} din, ${data.purchases.length} maal entry, ${data.payments.length} payment). Aage badhein?`)) return;
    const bad = await run(async () => { put(await api('restore', 'POST', data)); say('Backup lag gaya'); });
    if (bad) say(bad);
  };
  const rename = async e => { e.preventDefault(); const v = e.target.biz.value.trim(); if (!v) return say('Business ka naam likhein.'); const bad = await save(d => { d.biz = v; }, 'Naam save ho gaya'); if (bad) say(bad); };
  const password = async e => {
    e.preventDefault(); const f = e.target; setErr('');
    if (f.next.value.length < 8) return setErr('Naya password kam se kam 8 akshar ka rakhein.');
    const bad = await run(async () => { await api('password', 'POST', { old: f.old.value, next: f.next.value }); f.reset(); say('Password badal gaya. Dusre devices par dobara login karna hoga.'); });
    if (bad) setErr(bad);
  };
  const operator = async e => {
    e.preventDefault(); const f = e.target; setOpErr('');
    if (!f.opuser.value.trim()) return setOpErr('Operator ka username likhein.');
    if (f.oppw.value.length < 8) return setOpErr('Password kam se kam 8 akshar ka rakhein.');
    const bad = await run(async () => { put(await api('operator', 'POST', { user: f.opuser.value, pw: f.oppw.value })); f.oppw.value = ''; say('Operator login save ho gaya'); });
    if (bad) setOpErr(bad);
  };
  const dropOperator = async () => {
    if (!confirm(`${db.operator} ka login band karein? Uski bhari entries rahengi.`)) return;
    const bad = await run(async () => { put(await api('operator', 'DELETE')); say('Operator ka login band ho gaya'); });
    if (bad) setOpErr(bad);
  };
  return <><Head title="Settings" sub="Account aur backup" /><div className="set">
    <section className="panel"><div className="ph"><h2>Operator login</h2>{db.operator ? <span className="tag ok">Chalu hai: {db.operator}</span> : <span className="tag due">Abhi nahi bana</span>}</div><form className="pb" noValidate onSubmit={operator} autoComplete="off">
      <p>Himansu is website ke /himansu-login page par apne username se login karega. Wo sirf daily entry aur mahine ka hisab dekhega. Save ki hui entry wo badal nahi sakta, sirf aap Daily page se badal sakte hain. Maal, payment, persons aur settings use nahi dikhenge.</p>
      <div><label htmlFor="opuser">Operator ka username</label><input key={db.operator} id="opuser" name="opuser" maxLength={40} autoComplete="off" autoCapitalize="none" defaultValue={db.operator} /></div>
      <Password id="oppw" label={db.operator ? 'Operator ka naya password' : 'Operator ka password'} ac="new-password" />
      <p className="err" role="alert">{opErr}</p>
      <div className="acts"><button className="btn primary" disabled={busy}>{db.operator ? 'Login badlein' : 'Operator login banayein'}</button>{db.operator && <Btn className="danger" disabled={busy} onClick={dropOperator}>Login band karein</Btn>}</div>
    </form></section>
    <section className="panel"><div className="ph"><h2>Backup</h2></div><div className="pb"><p>Hisab online save hota hai aur har device par same dikhta hai. Galti se kuch hat jaye to backup kaam aata hai, isliye mahine me ek baar download kar lein.</p>
      <div className="acts"><Btn primary icon="down" onClick={() => backup(db)}>Backup download karein</Btn><Btn disabled={busy} onClick={() => file.current.click()}>Backup wapas lagayein</Btn></div><input ref={file} type="file" accept=".json,application/json" hidden onChange={restore} /></div></section>
    <section className="panel"><div className="ph"><h2>Business ka naam</h2></div><form className="pb" onSubmit={rename}><input name="biz" aria-label="Business ka naam" maxLength={40} defaultValue={db.biz} /><div><button className="btn">Naam save karein</button></div></form></section>
    <section className="panel"><div className="ph"><h2>Password badlein</h2></div><form className="pb" noValidate onSubmit={password}><Password id="old" label="Abhi ka password" ac="current-password" /><Password id="next" label="Naya password" ac="new-password" /><p className="err" role="alert">{err}</p><div><button className="btn" disabled={busy}>Password badlein</button></div></form></section>
  </div></>;
}
