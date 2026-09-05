import { database, json, runtimeEnv } from '@/lib/server';

const allowedStatuses = new Set(['new', 'contacted', 'qualified', 'rejected', 'converted']);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const secret = runtimeEnv().ADMIN_API_KEY;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null) as { status?: string } | null;
  if (!body?.status || !allowedStatuses.has(body.status)) {
    return json({ ok: false, error: 'invalid_status' }, 422);
  }

  const db = await database();
  const result = await db.prepare(
    'UPDATE leads SET status = ?, updated_at = ? WHERE id = ?',
  ).bind(body.status, new Date().toISOString(), id).run();

  return json({ ok: true, changed: result.meta.changes });
}
