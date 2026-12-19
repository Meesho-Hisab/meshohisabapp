'use client';
import { useState } from 'react';
import { api } from './App';
import { Password } from './ui';

export default function Login({ onDone }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); const f = e.target; setErr('');
    if (!f.user.value.trim() || !f.pw.value) return setErr('Username aur password dono bharein.');
    setBusy(true);
    try { onDone(await api('login', 'POST', { user: f.user.value, pw: f.pw.value })); }
    catch (x) { setErr(x.status ? x.message : 'Internet check karke dobara try karein.'); setBusy(false); }
  };
  return <div className="auth">
    <section className="cover"><div className="brand">Meesho Hisab</div><div><h1>Roz ka hisab, ek jagah.</h1><p>Orders, customer return, RTO, kisse kitna maal liya aur kisko kitna payment kiya.</p></div></section>
    <section className="authbox"><form noValidate onSubmit={submit}>
      <div><h2>Login</h2><p className="muted">Apna hisab dekhne ke liye login karein.</p></div>
      <div><label htmlFor="user">Username</label><input id="user" name="user" autoComplete="username" autoCapitalize="none" autoFocus /></div>
      <Password id="pw" label="Password" ac="current-password" />
      <p className="err" role="alert">{err}</p>
      <button className="btn primary" disabled={busy}>{busy ? 'Login ho raha hai...' : 'Login karein'}</button>
    </form></section>
  </div>;
}
