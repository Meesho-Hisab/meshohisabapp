'use client';
import { CUT, DAY, MARGIN, addDays, byMonth, cut, dayTotals, inr, monthName, net, newest, nice, num, shiftMonth, sold, today } from '@/lib/calc';
import { Empty, Icon, useApp } from './ui';

// Mahine ka hisab. Operator aur admin dono ke page isi se bante hain.
const MAIN = [['orders', 'Total orders', 'var(--s1)'], ['rto', 'RTO return', 'var(--s3)'], ['cust', 'Customer return', 'var(--s2)'], ['rating', 'Rating', 'var(--s4)'], ['exch', 'Exchange', 'var(--s5)']];
const share = (n, o) => o ? `${(n / o * 100).toFixed(1)}%` : '';
const inMonth = (db, m) => db.daily.filter(x => x.date.startsWith(m)).sort(newest);

// Pehli entry se kal tak ke wo din jinka hisab nahi bhara. Aaj ka din abhi baaki ho sakta hai.
function missing(db, month) {
  const first = db.daily.reduce((a, x) => x.date < a ? x.date : a, '9999-99-99'), done = new Set(db.daily.map(x => x.date)), out = [];
  for (let d = month + '-01'; d.startsWith(month) && d < today(); d = addDays(d, 1)) if (d > first && !done.has(d)) out.push(d);
  return out;
}

export function MonthNav({ month, setMonth }) {
  return <div className="step">
    <button type="button" className="icon" aria-label="Pichhla mahina" onClick={() => setMonth(shiftMonth(month, -1))}><Icon n="prev" /></button>
    <button type="button" className="icon" aria-label="Agla mahina" disabled={month >= today().slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))}><Icon n="next" /></button>
  </div>;
}

export function MonthTotals({ month, setMonth }) {
  const { db } = useApp(), rows = inMonth(db, month), t = dayTotals(rows), back = t.rto + t.cust, miss = missing(db, month).length, left = net(t);
  const live = month === today().slice(0, 7);
  return <section className="panel" aria-label="Mahine ka hisab">
    <div className="ph"><div><h2 className="mname">{monthName(month)}</h2><span className="muted small">{live ? 'Chalu mahina, ' : ''}{rows.length} din ka hisab</span></div>
      <div className="mright">{miss > 0 ? <span className="tag due">{miss} din baaki</span> : rows.length > 0 && <span className="tag ok">Koi din nahi chhuta</span>}<MonthNav month={month} setMonth={setMonth} /></div></div>
    <div className="stats mtot">{MAIN.map(([k, l, c]) => <div key={k} className="stat"><div className="k"><i className="sw" style={{ background: c }} />{l}</div><div className="v num">{num(t[k])}</div>
      <div className="s">{k === 'orders' ? `${num(back)} wapas aaye${t.orders ? ` (${share(back, t.orders)})` : ''}` : t.orders ? `orders ka ${share(t[k], t.orders)}` : 'parcel'}</div></div>)}</div>
    <dl className="ledger">
      <div><dt>Return hatakar orders<span className="sub">{num(t.orders)} − {num(t.rto)} RTO − {num(t.cust)} customer return</span></dt><dd className="num">{num(sold(t))}</dd></div>
      <div><dt>Orders ka margin<span className="sub num">{num(sold(t))} × {inr(MARGIN)}</span></dt><dd className="num">{inr(sold(t) * MARGIN)}</dd></div>
      {MAIN.filter(([k]) => CUT[k]).map(([k, l]) => <div key={k} className="less"><dt>{k === 'cust' ? 'Customer return shipping' : k === 'exch' ? 'Exchange ka kharcha' : l}<span className="sub num">{num(t[k])} × {inr(CUT[k])}</span></dt><dd className="num">− {inr(t[k] * CUT[k])}</dd></div>)}
      <div className={`left ${left < 0 ? 'loss' : ''}`}><dt>{left < 0 ? 'Nuksan' : live ? 'Ab tak ka profit' : 'Mahine ka profit'}</dt><dd className="num">{inr(Math.abs(left))}</dd></div>
    </dl>
  </section>;
}

// Mobile ke liye har din ek line me
export function DayList({ month }) {
  const { db } = useApp(), rows = inMonth(db, month);
  return <section className="panel"><div className="ph"><h2>Roz ka hisab</h2></div>
    {rows.length ? <ul className="rows">{rows.map(x => <li key={x.id}><div><b>{nice(x.date)}</b><span className="sub">{num(x.orders)} orders, {num(x.rto)} RTO, {num(x.cust)} customer return, {num(x.rating)} rating, {num(x.exch)} exchange</span>{x.note && <span className="sub">{x.note}</span>}</div><div className="rt"><b className="num">{inr(net(x))}</b></div></li>)}</ul> : <Empty>Is mahine ki koi entry nahi hai.</Empty>}</section>;
}

// onDay ho to din par click karke entry khulti hai, warna sirf dekhne ke liye
export function MonthCalendar({ month, setMonth, selected, onDay }) {
  const { db } = useApp(), now = today(), by = new Map(inMonth(db, month).map(x => [x.date, x])), miss = new Set(missing(db, month));
  const [y, m] = month.split('-').map(Number), lead = new Date(y, m - 1, 1).getDay(), count = new Date(y, m, 0).getDate();
  return <section className="panel"><div className="ph"><h2>{monthName(month)}</h2>{setMonth && <MonthNav month={month} setMonth={setMonth} />}</div>
    <div className="pb"><div className="cal">
      {['Ravi', 'Som', 'Mangal', 'Budh', 'Guru', 'Shukra', 'Shani'].map(d => <span key={d} className="cd">{d.slice(0, 3)}</span>)}
      {Array.from({ length: count }, (_, i) => {
        const d = `${month}-${String(i + 1).padStart(2, '0')}`, x = by.get(d), state = x ? 'done' : miss.has(d) ? 'miss' : '';
        const Tag = onDay ? 'button' : 'div';
        const p = { className: `day ${state} ${d === now ? 'now' : ''}`, style: i ? undefined : { gridColumnStart: lead + 1 } };
        if (onDay) Object.assign(p, { type: 'button', disabled: d > now, 'aria-pressed': d === selected, onClick: () => onDay(d), 'aria-label': `${nice(d)}, ${x ? `${num(x.orders)} orders` : 'nahi bhara'}` });
        return <Tag key={d} {...p}><span>{i + 1}</span>{x ? <b className="num">{num(x.orders)}</b> : miss.has(d) && <small>Baaki</small>}</Tag>;
      })}
    </div><p className="hint">Har din ke neeche us din ke orders hain.{onDay && ' Baaki din par click karke entry bharein.'}</p></div></section>;
}

export function MonthDays({ month }) {
  const { db } = useApp(), rows = inMonth(db, month), t = dayTotals(rows);
  const cells = (x, W = 'span') => <>{DAY.map(([k, l]) => <td key={k} className="r num" data-l={l}><W>{num(x[k])}</W></td>)}<td className="r num" data-l="Minus"><W>{inr(cut(x))}</W></td><td className="r num" data-l="Profit"><b>{inr(net(x))}</b></td></>;
  return <section className="panel" style={{ marginTop: 18 }}><div className="ph"><h2>Roz ka hisab</h2></div>
    {rows.length ? <table className="stack"><thead><tr><th>Date</th>{DAY.map(([k, l]) => <th key={k} className="r">{l}</th>)}<th className="r">Minus</th><th className="r">Profit</th></tr></thead><tbody>
      {rows.map(x => <tr key={x.id}><td data-l="Date"><div><b>{nice(x.date)}</b>{x.by && <span className="sub">{x.by} ne bhara</span>}{x.note && <span className="sub">{x.note}</span>}</div></td>{cells(x)}</tr>)}
      <tr className="sumrow"><td data-l="Total"><b>{rows.length} din ka total</b></td>{cells(t, 'b')}</tr>
    </tbody></table> : <Empty>Is mahine ki koi entry nahi hai.</Empty>}</section>;
}

export function MonthTable({ onPick }) {
  const { db } = useApp(), rows = byMonth(db.daily);
  if (!rows.length) return null;
  return <section className="panel" style={{ marginTop: 18 }}><div className="ph"><h2>Sabhi mahine</h2></div>
    <table className="stack"><thead><tr><th>Mahina</th>{DAY.map(([k, l]) => <th key={k} className="r">{l}</th>)}<th className="r">Minus</th><th className="r">Profit</th></tr></thead><tbody>
      {rows.map(x => <tr key={x.m}><td data-l="Mahina"><div><button className="link" onClick={() => onPick(x.m)}>{monthName(x.m)}</button><span className="sub">{x.days} din ka hisab</span></div></td>{DAY.map(([k, l]) => <td key={k} className="r num" data-l={l}>{num(x[k])}</td>)}<td className="r num" data-l="Minus">{inr(cut(x))}</td><td className="r num" data-l="Profit"><b>{inr(net(x))}</b></td></tr>)}
    </tbody></table></section>;
}
