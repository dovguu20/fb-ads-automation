import { database, json, runtimeEnv } from '@/lib/server';

function authorized(request: Request) {
  const secret = runtimeEnv().ADMIN_API_KEY;
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

export async function GET(request: Request) {
  if (!authorized(request)) return json({ ok: false, error: 'unauthorized' }, 401);

  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get('limit') || 100);
  const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 200) : 100;
  const status = url.searchParams.get('status');
  const allowedStatuses = new Set(['new', 'contacted', 'qualified', 'rejected', 'converted']);
  const db = await database();

  const query = status && allowedStatuses.has(status)
    ? db.prepare('SELECT * FROM leads WHERE status = ? ORDER BY created_at DESC LIMIT ?').bind(status, limit)
    : db.prepare('SELECT * FROM leads ORDER BY created_at DESC LIMIT ?').bind(limit);
  const result = await query.all();

  return json({ ok: true, leads: result.results });
}
