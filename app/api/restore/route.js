import { requireAdmin } from '@/lib/auth';
import { route } from '@/lib/api';
import { restore } from '@/lib/store';

export const maxDuration = 60;
export const POST = route(async b => { await requireAdmin(); return restore(b); });
