'use client';
import { useEffect, useRef, useState } from 'react';
import { addDays, dt, iso, num, range, short, today, within } from '@/lib/calc';
import { Empty, useApp } from './ui';

export const SERIES = [['orders', 'Orders', 'var(--s1)'], ['cust', 'Customer return', 'var(--s2)'], ['rto', 'RTO', 'var(--s3)']];
const H = 250, L = 42, R = 14, T = 12, B = 28;

export default function Chart({ filter }) {
  const { db, open } = useApp(), box = useRef(null), tipRef = useRef(null);
  const [W, setW] = useState(0), [at, setAt] = useState(null), [tipW, setTipW] = useState(0);
  useEffect(() => { setW(box.current.clientWidth); const o = new ResizeObserver(e => setW(Math.round(e[0].contentRect.width))); o.observe(box.current); return () => o.disconnect(); }, []);
  useEffect(() => { setTipW(tipRef.current?.offsetWidth || 0); }, [at]);

  let [f, t] = range(filter);
  if (f === t) f = addDays(t, -6);
  if (f < '1') { const ds = db.daily.map(x => x.date).sort(); t = ds.at(-1) > today() ? ds.at(-1) : today(); f = ds[0] && ds[0] < addDays(t, -6) ? ds[0] : addDays(t, -6); }
  const rows = within(db.daily, [f, t]);
  const months = (dt(t) - dt(f)) / 864e5 > 62, by = new Map(), keys = [];
  for (const x of rows) { const k = months ? x.date.slice(0, 7) : x.date, y = by.get(k) || { orders: 0, cust: 0, rto: 0 }; for (const [s] of SERIES) y[s] += x[s]; by.set(k, y); }
  if (months) for (const d = dt(f.slice(0, 7) + '-01'); iso(d) <= t; d.setMonth(d.getMonth() + 1)) keys.push(iso(d).slice(0, 7));
  else for (let k = f; k <= t; k = addDays(k, 1)) keys.push(k);
  const label = k => months ? dt(k + '-01').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }) : short(k);

  const raw = Math.max(4, ...[...by.values()].flatMap(v => SERIES.map(s => v[s[0]]))), mag = 10 ** Math.floor(Math.log10(raw / 4));
  const step = Math.max(1, [1, 2, 5, 10].map(m => m * mag).find(s => s * 4 >= raw)), top = step * Math.ceil(raw / step);
  const X = i => keys.length < 2 ? (L + W - R) / 2 : L + 8 + i * (W - L - R - 16) / (keys.length - 1), Y = v => T + (H - T - B) * (1 - v / top);
  const every = Math.ceil(keys.length / Math.max(2, Math.floor((W - L) / 68))), last = keys.length - 1;
  const path = s => { let p = '', pen = false; keys.forEach((k, i) => { const v = by.get(k); if (!v) { pen = false; return; } p += `${pen ? 'L' : 'M'}${X(i)} ${Y(v[s])}`; pen = true; }); return p; };
  const move = e => { const x = e.clientX - e.currentTarget.getBoundingClientRect().left; let i = 0; keys.forEach((_, j) => { if (Math.abs(X(j) - x) < Math.abs(X(i) - x)) i = j; }); setAt(i); };
  const on = at !== null && at <= last ? at : null, v = on !== null && by.get(keys[on]);

  return <div className="pb"><div ref={box}>
    {!rows.length ? <Empty action="Aaj ka hisab bharein" onClick={() => open('daily')}>Daily hisab bharte hi yahan chart banega.</Empty> : W > 0 && <>
      <div className="plot" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Orders, customer return aur RTO ka chart. Number neeche table me hain.">
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map(n => <g key={n}><line x1={L} x2={W - R} y1={Y(n)} y2={Y(n)} stroke="#e8e7ec" /><text x={L - 8} y={Y(n) + 4} textAnchor="end">{num(n)}</text></g>)}
          {keys.map((k, i) => (last - i) % every === 0 && <text key={k} x={X(i)} y={H - 6} dx={i === last ? 10 : 0} textAnchor={i === last && last > 0 ? 'end' : 'middle'}>{label(k)}</text>)}
          {on !== null && <line x1={X(on)} x2={X(on)} y1={T} y2={H - B} stroke="#8d8894" />}
          {SERIES.map(([s, , c]) => <g key={s}><path d={path(s)} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {keys.length <= 31 && keys.map((k, i) => by.has(k) && <circle key={k} cx={X(i)} cy={Y(by.get(k)[s])} r="4" fill={c} stroke="#fff" strokeWidth="2" />)}</g>)}
        </svg>
        {on !== null && <div ref={tipRef} className="tip" style={{ left: Math.max(0, X(on) + 12 + tipW > W ? X(on) - 12 - tipW : X(on) + 12) }}><strong>{label(keys[on])}</strong>
          {v ? SERIES.map(([s, l, c]) => <div key={s}><i className="sw" style={{ background: c }} />{l}<b className="num">{num(v[s])}</b></div>) : <div>Hisab nahi bhara</div>}</div>}
      </div>
      <details className="tbl"><summary>Table me dekhein</summary><table><thead><tr><th>{months ? 'Mahina' : 'Date'}</th><th className="r">Orders</th><th className="r">Customer</th><th className="r">RTO</th></tr></thead>
        <tbody>{keys.filter(k => by.has(k)).reverse().map(k => <tr key={k}><td>{label(k)}</td>{SERIES.map(([s]) => <td key={s} className="r num">{num(by.get(k)[s])}</td>)}</tr>)}</tbody></table></details>
    </>}
  </div></div>;
}
