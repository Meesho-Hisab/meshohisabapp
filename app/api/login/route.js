import { login, logout } from '@/lib/auth';
import { route, str } from '@/lib/api';
import { readAll } from '@/lib/store';

export const POST = route(async b => readAll(await login(str(b.user), str(b.pw))));
export const DELETE = route(() => logout());
