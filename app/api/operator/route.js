import { removeOperator, setOperator } from '@/lib/auth';
import { route, str } from '@/lib/api';
import { readAll, touch } from '@/lib/store';

export const POST = route(async b => { await setOperator(str(b.user), str(b.pw)); await touch(); return readAll({ role: 'admin' }); });
export const DELETE = route(async () => { await removeOperator(); await touch(); return readAll({ role: 'admin' }); });
