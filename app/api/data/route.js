import { requireUser } from '@/lib/auth';
import { route } from '@/lib/api';
import { readAll, save } from '@/lib/store';

export const GET = route(async (_, req) => {
  const { role } = await requireUser(), q = new URL(req.url).searchParams;
  return readAll({ role, rev: q.get('role') === role ? Number(q.get('rev')) : 0 });
});
export const POST = route(async b => save(await requireUser(), b.ops, b.biz));
