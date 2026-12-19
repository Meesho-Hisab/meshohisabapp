import { MongoClient } from 'mongodb';

const g = globalThis; // dev reload aur warm serverless me ek hi connection

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new AppError(500, 'Server par MONGODB_URI set nahi hai.');
  g._hisab ??= (async () => {
    const client = await new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 }).connect();
    const db = client.db(client.options.dbName === 'test' ? 'hisab' : undefined);
    const opt = { unique: true, collation: { locale: 'en', strength: 2 } };
    await Promise.all(['products', 'people'].map(c => db.collection(c).createIndex({ name: 1 }, opt)));
    await Promise.all([
      ...['products', 'people', 'daily', 'purchases', 'payments', 'settings'].map(c => db.createCollection(c).catch(e => { if (e.code !== 48) throw e; })),
      db.collection('attempts').createIndex({ until: 1 }, { expireAfterSeconds: 0 }),
    ]);
    const now = await db.collection('settings').updateOne({ _id: 'main' }, { $setOnInsert: { biz: 'Meesho Hisab', rev: 1 } }, { upsert: true });
    if (now.upsertedCount) await db.collection('products').insertMany([
      { _id: 'p-nightsuit', name: 'Cotton Night Suit', rate: 0 }, { _id: 'p-kurti', name: 'Kurti', rate: 0 },
    ], { ordered: false }).catch(() => {});
    return { client, db };
  })().catch(e => { g._hisab = null; throw e; });
  return g._hisab;
}

// Sab kuch save ho ya kuch bhi nahi
export async function transact(fn) {
  const { client, db } = await getDb();
  const session = client.startSession();
  try { return await session.withTransaction(() => fn(db, { session })); }
  finally { await session.endSession(); }
}
