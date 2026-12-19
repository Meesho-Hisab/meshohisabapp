'use client';
import { useRef, useState } from 'react';
import { DAY, byMonth, dayTotals, monthName, newest, nice, num, today } from '@/lib/calc';
import { Empty, Icon, useApp } from './ui';

// Har mahine ka total. Admin ke Daily page par bhi yahi dikhta hai.
export function MonthTable({ onPick }) {
  const { db } = useApp(), rows = byMonth(db.daily);
  if (!rows.length) return null;
  return <section className="panel" style={{ marginTop: 18 }}><div className="ph"><h2>Mahine ke hisab se</h2></div>
    <table className="stack"><thead><tr><th>Mahina</th>{DAY.map(([k, l]) => <th key={k} className="r">{l}</th>)}</tr></thead><tbody>
      {rows.map(x => <tr key={x.m}><td data-l="Mahina"><div>{onPick ? <button className="link" onClick={() => onPick(x.m)}>{monthName(x.m)}</button> : <b>{monthName(x.m)}</b>}<span className="sub">{x.days} din ka hisab</span></div></td>{DAY.map(([k, l]) => <td key={k} className="r num" data-l={l}>{num(x[k])}</td>)}</tr>)}
    </tbody></table></section>;
}

const shift = (m, n) => { const [y, k] = m.split('-').map(Number), d = new Date(y, k - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const values = x => ({ note: x?.note || '', ...Object.fromEntries(DAY.map(([k]) => [k, x ? String(x[k]) : ''])) });

export default function Operator({ sync, logout }) {
  const { db, save } = useApp(), top = useRef(null), monthRef = useRef(null);
  const find = d => db.daily.find(x => x.date === d);
  const [date, setDate] = useState(today()), [v, setV] = useState(() => values(find(today())));
  const [dirty, setDirty] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(today().slice(0, 7));
  const rec = find(date), now = today().slice(0, 7);
  const rows = db.daily.filter(x => x.date.startsWith(month)).sort(newest), tot = dayTotals(rows);

  const pick = d => {
    if (d === date || (dirty && !confirm('Jo bhara hai wo save nahi hua. Phir bhi date badlein?'))) return;
    setDate(d); setV(values(find(d))); setDirty(false); setErr('');
  };
  const set = k => e => { setV({ ...v, [k]: e.target.value }); setDirty(true); };
  const submit = async e => {
    e.preventDefault(); const f = e.target; setErr('');
    if (!date || !f.date.validity.valid) return setErr('Sahi date chunein. Aage ki date nahi chalegi.');
    for (const [k] of DAY) if (!f[k].validity.valid) { f[k].focus(); return setErr('Sirf poore number likhein, jaise 12.'); }
    if (DAY.every(([k]) => v[k] === '')) { f.orders.focus(); return setErr('Kam se kam ek number bharein.'); }
    setBusy(true);
    const next = { id: date, date, ...Object.fromEntries(DAY.map(([k]) => [k, Number(v[k])])), note: v.note.trim(), at: rec?.at || Date.now() };
    const bad = await save(d => { d.daily = [...d.daily.filter(x => x.id !== date), next]; }, `${nice(date)} ka hisab save ho gaya`);
    setBusy(false);
    if (bad) return setErr(bad);
    setDirty(false); setV(values(next)); setMonth(date.slice(0, 7));
  };

  return <div className="op">
    <header className="opbar"><span className="brand"><span>{db.biz}</span>{sync}</span><button onClick={logout}><Icon n="out" />Logout</button></header>
    <main>
      <section className="panel" ref={top}><form noValidate onSubmit={submit}>
        <div className="ph"><h1>Daily entry</h1>{rec ? <span className="tag ok">Ye din bhara hua hai</span> : <span className="tag due">Abhi nahi bhara</span>}</div>
        <div className="pb opform">
          <div className="opdate"><label htmlFor="date">Date</label><input id="date" name="date" type="date" max={today()} value={date} onChange={e => e.target.value && pick(e.target.value)} /></div>
          <div className="opgrid">{DAY.map(([k, l]) => <div key={k}><label htmlFor={k}>{l}</label><input id={k} name={k} type="number" inputMode="numeric" min="0" step="1" placeholder="0" value={v[k]} onChange={set(k)} /></div>)}</div>
          <div><label htmlFor="note">Note <span className="opt">(zaroori nahi)</span></label><input id="note" name="note" maxLength={200} autoComplete="off" value={v.note} onChange={set('note')} /></div>
          <p className="err" role="alert">{err}</p>
          <button className="btn primary" disabled={busy}>{busy ? 'Save ho raha hai...' : rec ? 'Badlav save karein' : 'Save karein'}</button>
        </div>
      </form></section>

      <section className="panel" ref={monthRef} style={{ marginTop: 18 }}>
        <div className="ph"><h2>{monthName(month)}</h2><div className="step"><button className="icon" aria-label="Pichhla mahina" onClick={() => setMonth(shift(month, -1))}><Icon n="prev" /></button><button className="icon" aria-label="Agla mahina" disabled={month >= now} onClick={() => setMonth(shift(month, 1))}><Icon n="next" /></button></div></div>
        <div className="stats five">{DAY.map(([k, l]) => <div key={k} className="stat"><div className="k">{l}</div><div className="v num">{num(tot[k])}</div></div>)}</div>
        {rows.length ? <table className="stack oprows"><thead><tr><th>Date</th>{DAY.map(([k, l]) => <th key={k} className="r">{l}</th>)}<th>Note</th><th /></tr></thead><tbody>
          {rows.map(x => <tr key={x.id}><td data-l="Date"><b>{nice(x.date)}</b></td>{DAY.map(([k, l]) => <td key={k} className="r num" data-l={l}>{num(x[k])}</td>)}<td data-l="Note">{x.note}</td>
            <td className="act"><button className="icon" aria-label={`${nice(x.date)} ka hisab badlein`} onClick={() => { pick(x.date); top.current.scrollIntoView({ block: 'center' }); }}><Icon n="edit" /></button></td></tr>)}
        </tbody></table> : <Empty>Is mahine ki koi entry nahi hai.</Empty>}
      </section>
      <MonthTable onPick={m => { setMonth(m); monthRef.current.scrollIntoView({ block: 'start' }); }} />
    </main>
  </div>;
}
