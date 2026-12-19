import { AppError, getDb, transact } from './mongodb';
import { LISTS, cleanBackup, cleanBiz, cleanRecord } from './clean';

// Operator ko sirf daily hisab jata hai, maal aur payment kabhi nahi
export async function readAll({ role, rev } = {}) {
  const { db } = await getDb();
  const main = await db.collection('settings').findOne({ _id: 'main' });
  if (rev && rev === main?.rev) return { same: true };
  const lists = role === 'admin' ? LISTS : ['daily'];
  const out = { role, biz: main?.biz || 'Meesho Hisab', rev: main?.rev || 1 };
  await Promise.all(lists.map(async l => { out[l] = (await db.collection(l).find().sort({ _id: 1 }).toArray()).map(({ _id, ...x }) => ({ id: _id, ...x })); }));
  out.daily = out.daily.map(x => ({ exch: 0, rating: 0, by: '', ...x })); // purani entries me ye nahi the
  if (role === 'admin') out.operator = (await db.collection('settings').findOne({ _id: 'operator' }))?.user || '';
  return out;
}
export const touch = async () => { const { db } = await getDb(); await bump(db, {}); };
const bump = (db, s, set = {}) => db.collection('settings').updateOne({ _id: 'main' }, { $inc: { rev: 1 }, $set: set }, { ...s, upsert: true });

// ops: {list, type:'add'|'edit'|'del', rec|id}. Sirf badli hui entry aati hai, taaki dusre device ka kaam na mite.
export async function save({ role, name: by }, ops, biz) {
  if (!Array.isArray(ops) || ops.length > 500) throw new AppError(400, 'Galat request.');
  if (role !== 'admin' && (biz !== undefined || ops.some(o => o?.list !== 'daily' || o.type === 'del'))) throw new AppError(403, 'Ye sirf admin kar sakta hai.');
  if (role !== 'admin' && ops.some(o => o.type !== 'add')) throw new AppError(403, 'Ye entry save ho chuki hai. Ise sirf admin badal sakta hai.');
  const todo = ops.map(o => {
    if (!LISTS.includes(o?.list)) throw new AppError(400, 'Galat request.');
    if (o.type === 'del' && typeof o.id === 'string') return o;
    const rec = (o.type === 'add' || o.type === 'edit') && cleanRecord(o.list, o.rec);
    if (!rec) throw new AppError(400, 'Entry me kuch galat hai. Check karke dobara save karein.');
    if (o.list === 'daily') rec.by = by;
    return { ...o, rec };
  });
  const name = biz === undefined ? null : cleanBiz(biz);
  if (name === '') throw new AppError(400, 'Business ka naam likhein.');
  await transact(async (db, s) => {
    for (const o of todo) {
      const col = db.collection(o.list);
      if (o.type === 'del') { await col.deleteOne({ _id: o.id }, s); continue; }
      const { id, ...doc } = o.rec;
      if (o.type === 'add') await col.insertOne({ _id: id, ...doc }, s);
      else if (!(await col.replaceOne({ _id: id }, doc, s)).matchedCount) throw new AppError(409, 'Ye entry dusre device se hata di gayi hai.');
    }
    for (const o of todo) {   // kisi entry ka person ya product gayab na ho
      if (o.type === 'del' && (o.list === 'people' || o.list === 'products')) {
        const q = o.list === 'people' ? { person: o.id } : { 'items.p': o.id };
        for (const c of ['purchases', 'payments']) if (await db.collection(c).findOne(q, s)) throw new AppError(409, 'Iski entries hain, isliye hata nahi sakte.');
      }
      if (o.rec?.person) {
        const ids = [...new Set(o.rec.items.map(i => i.p))];
        if (!(await db.collection('people').findOne({ _id: o.rec.person }, s)) || (await db.collection('products').countDocuments({ _id: { $in: ids } }, s)) !== ids.length)
          throw new AppError(409, 'Ye person ya product dusre device se hata diya gaya hai. Dobara chunein.');
      }
    }
    await bump(db, s, name ? { biz: name } : {});
  });
  return readAll({ role });
}

export async function restore(raw) {
  const b = cleanBackup(raw);
  if (!b) throw new AppError(400, 'Ye sahi backup file nahi hai.');
  await transact(async (db, s) => {
    for (const l of LISTS) {
      await db.collection(l).deleteMany({}, s);
      if (b[l].length) await db.collection(l).insertMany(b[l].map(({ id, ...x }) => ({ _id: id, ...x })), s);
    }
    await bump(db, s, { biz: b.biz });
  });
  return readAll({ role: 'admin' });
}
