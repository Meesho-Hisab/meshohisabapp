'use client';
import { useEffect, useRef, useState } from 'react';
import { DAY, addDays, nice, num, today } from '@/lib/calc';
import { DayList, MonthCalendar, MonthTotals } from './Month';
import { Icon, useApp } from './ui';

const COLOR = { orders: 'var(--s1)', cust: 'var(--s2)', rto: 'var(--s3)', rating: 'var(--s4)', exch: 'var(--s5)' };
const values = x => ({ note: x?.note || '', ...Object.fromEntries(DAY.map(([k]) => [k, x ? String(x[k]) : ''])) });

export default function Operator({ sync, logout }) {
  const { db, save } = useApp(), top = useRef(null);
  const find = d => db.daily.find(x => x.date === d);
  const [date, setDate] = useState(today()), [v, setV] = useState(() => values(find(today())));
  const [dirty, setDirty] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(today().slice(0, 7));
  const rec = find(date), shown = rec ? values(rec) : v;   // save ke baad entry lock, sirf admin badal sakta hai

  // Phone me page khula rah jaye to naya din ya naya mahina apne aap aa jaye
  const day = useRef(today());
  useEffect(() => {
    const f = () => { const t = today(); if (t === day.current || dirty || busy) return; day.current = t; setDate(t); setMonth(t.slice(0, 7)); setV(values(null)); setErr(''); };
    const i = setInterval(f, 30000); document.addEventListener('visibilitychange', f);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', f); };
  }, [dirty, busy]);

  const pick = d => {
    if (d === date || (dirty && !confirm('Jo bhara hai wo save nahi hua. Phir bhi date badlein?'))) return;
    setDate(d); setMonth(d.slice(0, 7)); setV(values(find(d))); setDirty(false); setErr('');
  };
  const set = k => e => { setV({ ...v, [k]: e.target.value }); setDirty(true); };
  const submit = async e => {
    e.preventDefault(); const f = e.target; setErr('');
    if (rec) return;
    if (!date || !f.date.validity.valid) return setErr('Sahi date chunein. Aage ki date nahi chalegi.');
    for (const [k] of DAY) if (!f[k].validity.valid) { f[k].focus(); return setErr('Sirf poore number likhein, jaise 12.'); }
    if (DAY.every(([k]) => v[k] === '')) { f.orders.focus(); return setErr('Kam se kam ek number bharein.'); }
    if (!confirm(`${nice(date)}\n\n${DAY.map(([k, l]) => `${l}: ${num(v[k])}`).join('\n')}\n\nSave karne ke baad aap ise badal nahi payenge. Save karein?`)) return;
    setBusy(true);
    const next = { id: date, date, ...Object.fromEntries(DAY.map(([k]) => [k, Number(v[k])])), note: v.note.trim(), at: Date.now() };
    const bad = await save(d => { d.daily = [...d.daily.filter(x => x.id !== date), next]; }, `${nice(date)} ka hisab save ho gaya`);
    setBusy(false);
    if (bad) return setErr(bad);
    setDirty(false);
  };

  const edit = d => { pick(d); top.current.scrollIntoView({ block: 'start' }); };

  return <div className="op">
    <header className="opbar"><span className="brand"><span>{db.biz}</span>{sync}</span><button onClick={logout}><Icon n="out" />Logout</button></header>
    <main>
      <div className="opgrid2">
        <section className="panel" ref={top}><form noValidate onSubmit={submit}>
          <div className="ph"><h1>Daily entry</h1>{rec ? <span className="tag ok">Save ho chuka hai</span> : <span className="tag due">Abhi nahi bhara</span>}</div>
          <div className="pb opform">
            <div><label htmlFor="date">Date</label><div className="opdate"><input id="date" name="date" type="date" max={today()} value={date} onChange={e => e.target.value && pick(e.target.value)} />
              <div className="seg" role="group" aria-label="Jaldi date chunein">{[['Aaj', today()], ['Kal', addDays(today(), -1)]].map(([l, d]) => <button key={l} type="button" aria-pressed={date === d} onClick={() => pick(d)}>{l}</button>)}</div></div></div>
            <div className="opgrid">{DAY.map(([k, l]) => <div key={k} className={k === 'orders' ? 'wide' : undefined}><label htmlFor={k}><i className="sw" style={{ background: COLOR[k] }} /> {l}</label><input id={k} name={k} type="number" inputMode="numeric" min="0" step="1" placeholder="0" disabled={!!rec || busy} value={shown[k]} onChange={set(k)} /></div>)}</div>
            <div><label htmlFor="note">Note <span className="opt">(zaroori nahi)</span></label><input id="note" name="note" maxLength={200} autoComplete="off" disabled={!!rec || busy} value={shown.note} onChange={set('note')} /></div>
            <p className="err" role="alert">{err}</p>
            {rec ? <p className="locked">Ye entry lock hai. Kuch galat ho to admin se badalwayein.</p> : <button className="btn primary" disabled={busy}>{busy ? 'Save ho raha hai...' : 'Save karein'}</button>}
          </div>
        </form></section>
        <MonthTotals month={month} setMonth={setMonth} />
        <MonthCalendar month={month} setMonth={setMonth} selected={date} onDay={edit} />
        <DayList month={month} />
      </div>
    </main>
  </div>;
}
