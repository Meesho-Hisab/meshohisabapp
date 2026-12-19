'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { addDays, inr, today } from '@/lib/calc';

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const PATHS = {
  home: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', day: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  month: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', pay: 'M7 4h11M7 9h11M7 4h4a5 5 0 010 10H7l8 7',
  ppl: 'M12.5 8a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0M2.5 20c.4-4 3-6 6.5-6s6.1 2 6.5 6M16 5a3.3 3.3 0 010 6.3M18 14.5c2 .8 3.2 2.6 3.5 5.5',
  set: 'M4 7h9M17 7h3M4 17h3M11 17h9M17 7a2 2 0 11-4 0 2 2 0 014 0M11 17a2 2 0 11-4 0 2 2 0 014 0',
  prev: 'M14 6l-6 6 6 6', next: 'M10 6l6 6-6 6',
  out: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9', plus: 'M12 5v14M5 12h14', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5', x: 'M6 6l12 12M18 6L6 18', down: 'M12 4v11M7 11l5 5 5-5M5 20h14',
};
export const Icon = ({ n }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>;

export const Head = ({ title, sub, children }) => <header className="head"><div><h1>{title}</h1><p>{sub}</p></div><div className="acts">{children}</div></header>;
export const Btn = ({ icon, primary, className = '', children, ...p }) => <button type="button" className={`btn ${primary ? 'primary' : ''} ${className}`} {...p}>{icon && <Icon n={icon} />}{children}</button>;
export const Empty = ({ children, action, onClick }) => <div className="empty"><p>{children}</p>{action && <Btn icon="plus" onClick={onClick}>{action}</Btn>}</div>;
export const Due = ({ n }) => n > 0 ? <span className="tag due num">{inr(n)} baaki</span> : n < 0 ? <span className="tag ok num">{inr(-n)} advance</span> : <span className="tag ok">Hisab clear</span>;

export function EditDel({ type, rec, what }) {
  const { open, remove } = useApp();
  return <>
    <button className="icon" aria-label={`${what} badlein`} onClick={() => open(type, { rec })}><Icon n="edit" /></button>
    <button className="icon" aria-label={`${what} hatayein`} onClick={() => remove(type, rec)}><Icon n="del" /></button>
  </>;
}

const PERIODS = [['today', 'Aaj'], ['week', '7 din'], ['month', 'Mahina'], ['all', 'Sab'], ['custom', 'Date']];
export function Filter({ value: s, onChange, person, onPerson }) {
  const { db } = useApp();
  const pick = k => onChange(k === 'custom' && !s.from ? { k, from: addDays(today(), -29), to: today() } : { ...s, k });
  const date = k => e => e.target.value && onChange({ ...s, [k]: e.target.value });
  return <div className="filter">
    <div className="seg" role="group" aria-label="Samay">{PERIODS.map(([k, l]) => <button key={k} type="button" aria-pressed={s.k === k} onClick={() => pick(k)}>{l}</button>)}</div>
    {s.k === 'custom' && <div className="range"><input type="date" aria-label="Kab se" value={s.from} max={today()} onChange={date('from')} /><span>se</span><input type="date" aria-label="Kab tak" value={s.to} max={today()} onChange={date('to')} /></div>}
    {onPerson && db.people.length > 0 && <select aria-label="Person chunein" value={person} onChange={e => onPerson(e.target.value)}><option value="">Sabhi persons</option>{db.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
  </div>;
}

export function Password({ id, label, ac, ...p }) {
  const [show, setShow] = useState(false);
  return <div><label htmlFor={id}>{label}</label><div className="pw"><input id={id} name={id} type={show ? 'text' : 'password'} autoComplete={ac} {...p} /><button type="button" onClick={() => setShow(!show)}>{show ? 'Chhupao' : 'Dikhao'}</button></div></div>;
}

// onSave error ka text lautaye to dialog khula rehta hai
export function Modal({ title, onSave, children }) {
  const { close } = useApp(), ref = useRef(null), dirty = useRef(false);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const d = ref.current; d.showModal(); d.querySelector('[data-first]')?.focus(); return () => d.close(); }, []);
  const ask = () => { if (!busy && (!dirty.current || confirm('Jo bhara hai wo save nahi hua. Phir bhi band karein?'))) close(); };
  const submit = async e => {
    e.preventDefault(); if (!onSave || busy) return;
    setErr(''); setBusy(true);
    const r = await onSave(e.target);
    if (r) { setErr(r.msg || r); setBusy(false); r.el?.focus(); }
  };
  return <dialog ref={ref} aria-labelledby="dlgT" onCancel={e => { e.preventDefault(); ask(); }} onInput={() => { dirty.current = true; }}>
    <form noValidate onSubmit={submit}>
      <div className="dh"><h2 id="dlgT">{title}</h2><button type="button" className="icon" aria-label="Band karein" onClick={ask}><Icon n="x" /></button></div>
      <div className="db">{children}<p className="err" role="alert">{err}</p></div>
      {onSave && <div className="df"><Btn onClick={ask}>Cancel</Btn><button className="btn primary" disabled={busy}>{busy ? 'Save ho raha hai...' : 'Save karein'}</button></div>}
    </form>
  </dialog>;
}
