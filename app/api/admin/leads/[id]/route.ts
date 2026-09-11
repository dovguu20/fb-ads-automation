import { deleteGoogleSheetsLead } from '@/lib/delivery';
import { database, json, runtimeEnv } from '@/lib/server';

const allowedStatuses = new Set(['new', 'contacted', 'qualified', 'rejected', 'converted']);

function authorized(request: Request) {
  const secret = runtimeEnv().ADMIN_API_KEY;
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!authorized(request)) return json({ ok: false, error: 'unauthorized' }, 401);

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

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!authorized(request)) return json({ ok: false, error: 'unauthorized' }, 401);

  const { id } = await context.params;
  const db = await database();
  const lead = await db.prepare('SELECT id FROM leads WHERE id = ? LIMIT 1').bind(id).first<{ id: string }>();
  if (!lead) return json({ ok: false, error: 'lead_not_found' }, 404);

  let sheetMirror: { configured: boolean; deleted: boolean };
  try {
    sheetMirror = await deleteGoogleSheetsLead(id);
  } catch (error) {
    console.error('lead_delete_mirror_failed', {
      leadId: id,
      message: error instanceof Error ? error.message.slice(0, 160) : 'unknown_error',
    });
    return json({ ok: false, error: 'sheet_mirror_delete_failed' }, 502);
  }

  const result = await db.prepare('DELETE FROM leads WHERE id = ?').bind(id).run();
  return json({ ok: true, changed: result.meta.changes, sheetMirror });
}
