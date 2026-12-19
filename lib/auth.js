import { createHash, createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { AppError, getDb } from './mongodb';

const scrypt = promisify(_scrypt);
const COOKIE = 'hisab_session', HOURS = 12;
const sha = s => createHash('sha256').update(s).digest('hex');
const eq = (a, b) => timingSafeEqual(Buffer.from(sha(String(a))), Buffer.from(sha(String(b))));

const check = async (pw, a) => timingSafeEqual(await scrypt(pw, a.salt, 64), Buffer.from(a.hash, 'hex'));

// Admin MongoDB me rehta hai (settings/admin). ADMIN_USERNAME aur ADMIN_PASSWORD se wo pehli baar banta hai,
// aur baad me inhe badalne par login reset hota hai. App me badla password inke na badalne tak chalta hai.
let seeded = '';   // isi env ki jaanch har request par dobara na ho
async function loadAdmin(col) {
  const user = process.env.ADMIN_USERNAME?.trim().slice(0, 40), pass = process.env.ADMIN_PASSWORD;
  const admin = await col.findOne({ _id: 'admin' });
  if (!user || !pass || pass.length < 8) {
    if (admin) return admin;
    throw new AppError(500, 'Server par ADMIN_USERNAME aur ADMIN_PASSWORD (8+ akshar) set karein.');
  }
  const pair = `${user}\n${pass}`, tag = a => sha(`${a.seed.hash}|${pair}`);
  if (admin && (seeded === tag(admin) || (await check(pair, admin.seed)))) { seeded = tag(admin); return admin; }
  const doc = { user, ...(await makeHash(pass)), seed: await hashOf(pair) };
  if (admin) await col.updateOne({ _id: 'admin', 'seed.hash': admin.seed.hash }, { $set: doc });
  else await col.updateOne({ _id: 'admin' }, { $setOnInsert: doc }, { upsert: true }).catch(e => { if (e.code !== 11000) throw e; });
  return col.findOne({ _id: 'admin' });
}
async function current() {
  const { db } = await getDb(), col = db.collection('settings');
  const [admin, op] = await Promise.all([loadAdmin(col), col.findOne({ _id: 'operator' })]);
  // MONGODB_URI secret hai, isliye session ki key usi se banti hai
  return { admin, op, user: admin.user, key: sha(`hisab-session|${process.env.MONGODB_URI}`), ver: { admin: sha(admin.hash).slice(0, 16), operator: op && sha(op.hash).slice(0, 16) } };
}
async function hashOf(text) {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: (await scrypt(text, salt, 64)).toString('hex') };
}
async function makeHash(pw) {
  if (pw.length < 8 || pw.length > 200) throw new AppError(400, 'Password kam se kam 8 akshar ka rakhein.');
  return hashOf(pw);
}
async function issue(c, role) {
  const body = `${Date.now() + HOURS * 36e5}.${role}.${c.ver[role]}`;
  const sig = createHmac('sha256', c.key).update(body).digest('hex');
  (await cookies()).set(COOKIE, `${body}.${sig}`, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' });
}

async function limited() {
  const h = await headers(), ip = (h.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const { db } = await getDb(), col = db.collection('attempts'), _id = sha(ip);
  await col.deleteOne({ _id, until: { $lt: new Date() } });
  const a = await col.findOneAndUpdate({ _id }, { $inc: { n: 1 }, $setOnInsert: { until: new Date(Date.now() + 15 * 6e4) } }, { upsert: true, returnDocument: 'after' });
  if (a.n > 10) throw new AppError(429, 'Bahut baar galat try hua. 15 minute baad karein.');
  return () => col.deleteOne({ _id });
}

export async function login(user, pw) {
  const clear = await limited(), c = await current();
  const name = user.trim().toLowerCase(), isAdmin = eq(name, c.user.toLowerCase()), isOp = !isAdmin && c.op && eq(name, c.op.user.toLowerCase());
  const ok = (await check(pw, isOp ? c.op : c.admin)) && (isAdmin || isOp);
  if (!ok) throw new AppError(401, 'Username ya password galat hai.');
  await clear(); await issue(c, isOp ? 'operator' : 'admin');
  return { role: isOp ? 'operator' : 'admin' };
}
export async function logout() { (await cookies()).delete(COOKIE); }

// Admin ya operator, jo bhi logged in hai
export async function requireUser() {
  const [exp, role, ver, sig] = ((await cookies()).get(COOKIE)?.value || '').split('.');
  const c = await current();
  if (!sig || !eq(sig, createHmac('sha256', c.key).update(`${exp}.${role}.${ver}`).digest('hex')) || Number(exp) < Date.now() || !c.ver[role] || ver !== c.ver[role]) throw new AppError(401, 'Login karein.');
  return { ...c, role, name: role === 'operator' ? c.op.user : c.user };
}
export async function requireAdmin() {
  const c = await requireUser();
  if (c.role !== 'admin') throw new AppError(403, 'Ye sirf admin kar sakta hai.');
  return c;
}
export async function setOperator(user, pw) {
  const c = await requireAdmin(), name = user.trim().slice(0, 40);
  if (!name) throw new AppError(400, 'Operator ka username likhein.');
  if (name.toLowerCase() === c.user.toLowerCase()) throw new AppError(400, 'Ye admin ka username hai. Operator ke liye alag rakhein.');
  const { db } = await getDb();
  await db.collection('settings').updateOne({ _id: 'operator' }, { $set: { user: name, ...(await makeHash(pw)) } }, { upsert: true });
}
export async function removeOperator() {
  await requireAdmin();
  const { db } = await getDb();
  await db.collection('settings').deleteOne({ _id: 'operator' });
}
export async function changePassword(old, next) {
  const c = await requireAdmin(), clear = await limited();
  if (!(await check(old, c.admin))) throw new AppError(400, 'Abhi ka password galat hai.');
  const made = await makeHash(next);
  const { db } = await getDb();
  await db.collection('settings').updateOne({ _id: 'admin' }, { $set: made });
  await clear(); await issue(await current(), 'admin');
}
