'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { diff } from '@/lib/calc';
import { Ctx, Icon } from './ui';
import Login from './Login';
import Operator from './Operator';
import { Daily, Dashboard, Maal, Monthly, Payments, People, Settings } from './pages';
import { Dialog } from './dialogs';

const PAGES = {
  dashboard: ['Dashboard', 'home', Dashboard], monthly: ['Mahina', 'month', Monthly], daily: ['Daily', 'day', Daily], maal: ['Maal', 'box', Maal],
  payments: ['Payment', 'pay', Payments], people: ['Persons', 'ppl', People], settings: ['Settings', 'set', Settings],
};
export async function api(path, method = 'GET', body) {
  let res;
  try { res = await fetch('/api/' + path, { method, cache: 'no-store', ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }); }
  catch { throw Object.assign(Error('Internet nahi hai. Entry save nahi hui, dobara try karein.'), { status: 0 }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(Error(data.error || 'Server me dikkat aayi. Dobara try karein.'), { status: res.status });
  return data;
}

// entry: /himansu-login wala page, jahan sirf roz ki entry aur mahine ka hisab hai
export default function App({ entry = false }) {
  const [db, setDb] = useState(null), [phase, setPhase] = useState('load'), [fatal, setFatal] = useState('');
  const [page, setPage] = useState('dashboard'), [dlg, setDlg] = useState(null), [toast, setToast] = useState(null), [offline, setOffline] = useState(false);
  const [filters, setFilters] = useState({ dashboard: { k: 'today' }, daily: { k: 'all' }, maal: { k: 'all' }, payments: { k: 'all' } });
  const [who, setWho] = useState({ maal: '', payments: '' });
  const dbRef = useRef(null), toastRef = useRef(null), mainRef = useRef(null);

  const put = useCallback(d => { if (!dbRef.current || d.rev >= dbRef.current.rev || d.role !== dbRef.current.role) { dbRef.current = d; setDb(d); } setOffline(false); setPhase('in'); }, []);
  const signedOut = useCallback(() => { dbRef.current = null; setDb(null); setDlg(null); setPhase('login'); }, []);
  const load = useCallback(async () => {
    try { const d = await api(`data?rev=${dbRef.current?.rev || 0}&role=${dbRef.current?.role || ''}`); d.same ? setOffline(false) : put(d); }
    catch (e) { if (e.status === 401) signedOut(); else if (dbRef.current) setOffline(true); else { setFatal(e.status ? e.message : 'Internet check karke dobara try karein.'); setPhase('error'); } }
  }, [put, signedOut]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const f = () => { const h = location.hash.slice(1); setPage(PAGES[h] ? h : 'dashboard'); setDlg(null); scrollTo(0, 0); mainRef.current?.focus({ preventScroll: true }); };
    f(); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f);
  }, []);
  useEffect(() => {   // dusre device ki entries lana
    if (phase !== 'in') return;
    const f = () => document.visibilityState === 'visible' && load(), t = setInterval(f, 30000), off = () => setOffline(true);
    document.addEventListener('visibilitychange', f); addEventListener('online', f); addEventListener('offline', off);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); removeEventListener('online', f); removeEventListener('offline', off); };
  }, [phase, load]);
  useEffect(() => { document.title = db ? `${!entry && db.role === 'admin' ? PAGES[page][0] : 'Daily entry'} | ${db.biz}` : 'Meesho Hisab'; }, [db, page, entry]);
  useEffect(() => {
    if (!toast) return;
    toastRef.current?.showPopover?.();
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 4000); return () => clearTimeout(t);
  }, [toast]);

  const say = useCallback((msg, undo) => setToast({ msg, undo, id: Math.random() }), []);
  // change(draft) me badlav, sirf farak server ko jata hai. Error ho to uska text lautata hai.
  const save = useCallback(async (change, msg, undo) => {
    const prev = dbRef.current, draft = structuredClone(prev); change(draft);
    const ops = diff(prev, draft), biz = draft.biz !== prev.biz ? draft.biz : undefined;
    try { if (ops.length || biz) put(await api('data', 'POST', { ops, biz })); }
    catch (e) { if (e.status === 401) { signedOut(); say('Login ka samay khatam ho gaya. Dobara login karein.'); } else if (e.status === 409) load(); return e.message; }
    setDlg(null); say(msg, undo);
  }, [put, load, say, signedOut]);
  const remove = useCallback(async (list, x) => {
    const d = dbRef.current, all = [...d.purchases, ...d.payments];
    if (list === 'people' ? all.some(y => y.person === x.id) : list === 'products' && all.some(y => y.items.some(i => i.p === x.id))) return say(`${x.name} ki entries hain, isliye hata nahi sakte. Naam badal sakte hain.`);
    const back = async () => { const e = await save(n => { if (!n[list].some(y => y.id === x.id)) n[list].push(x); }, 'Entry wapas aa gayi'); if (e) say(e); };
    const e = await save(n => { n[list] = n[list].filter(y => y.id !== x.id); }, 'Hata diya', back);
    if (e) say(e);
  }, [save, say]);
  const logout = async () => { try { await api('login', 'DELETE'); signedOut(); } catch { say('Logout nahi hua. Internet check karein.'); } };

  const pop = toast && <div key={toast.id} ref={toastRef} className="toast on" role="status" popover="manual"><span>{toast.msg}</span>{toast.undo && <button onClick={() => { setToast(null); toast.undo(); }}>Wapas laayein</button>}</div>;
  if (phase === 'load') return <div className="wait" role="status">Hisab khul raha hai...</div>;
  if (phase === 'error') return <div className="wait"><div><p className="err">{fatal}</p><button className="btn" style={{ marginTop: 14 }} onClick={() => { setPhase('load'); load(); }}>Dobara try karein</button></div></div>;
  if (!db) return <><Login entry={entry} onDone={d => { if (!entry) location.hash = 'dashboard'; put(d); }} />{pop}</>;

  const Page = PAGES[page][2];
  const ctx = { db, save, remove, say, put, signedOut, open: (type, props = {}) => setDlg({ type, props, id: Math.random() }), close: () => setDlg(null) };
  const sync = <span className={`sync ${offline ? 'off' : ''}`} role="status">{offline ? 'Internet nahi hai' : 'Online save hai'}</span>;
  if (entry || db.role !== 'admin') return <Ctx.Provider value={ctx}><Operator sync={sync} logout={logout} />{pop}</Ctx.Provider>;
  return <Ctx.Provider value={ctx}>
    <div className="app">
      <div className="mtop"><span className="brand"><span>{db.biz}</span>{sync}</span><button className="icon" aria-label="Logout" onClick={logout}><Icon n="out" /></button></div>
      <aside className="side">
        <div className="brand"><span>{db.biz}</span>{sync}</div>
        <nav aria-label="Main menu">{Object.entries(PAGES).map(([k, [l, i]]) => <a key={k} href={'#' + k} aria-current={k === page ? 'page' : undefined}><Icon n={i} />{l}</a>)}</nav>
        <button className="out" onClick={logout}><Icon n="out" />Logout</button>
      </aside>
      <main ref={mainRef} tabIndex={-1}><Page filter={filters[page]} setFilter={v => setFilters({ ...filters, [page]: v })} who={who[page]} setWho={v => setWho({ ...who, [page]: v })} /></main>
    </div>
    {dlg && <Dialog key={dlg.id} {...dlg} />}
    {pop}
  </Ctx.Provider>;
}
