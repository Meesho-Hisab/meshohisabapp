import { AppError } from './mongodb';

export const str = x => (typeof x === 'string' ? x.slice(0, 500) : '');

// Har API isi se guzarti hai: JSON padhna aur error ko saaf message banana
export const route = fn => async req => {
  try {
    let body = {};
    if (req.method === 'POST') {
      if (!req.headers.get('content-type')?.includes('application/json')) throw new AppError(415, 'Galat request.');
      body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object') throw new AppError(400, 'Galat request.');
    }
    return Response.json((await fn(body, req)) ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof AppError) return Response.json({ error: e.message }, { status: e.status });
    if (e?.code === 11000) return Response.json({ error: 'Ye date ya naam pehle se bhara hua hai. Naya data aa gaya hai, dobara dekh kar save karein.' }, { status: 409 });
    console.error(e);
    const net = /^Mongo(ServerSelection|Network|Parse)/.test(e?.name || '');
    return Response.json({ error: net ? 'Database se connection nahi hua. MongoDB settings check karein.' : 'Server me dikkat aayi. Dobara try karein.' }, { status: 500 });
  }
};
