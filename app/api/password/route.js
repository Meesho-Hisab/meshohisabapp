import { changePassword } from '@/lib/auth';
import { route, str } from '@/lib/api';

export const POST = route(b => changePassword(str(b.old), str(b.next)));
