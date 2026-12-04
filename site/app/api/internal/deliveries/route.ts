import { processDeliveryTasks } from '@/lib/delivery';
import { json, runtimeEnv } from '@/lib/server';

function authorized(request: Request) {
  const config = runtimeEnv();
  const secret = config.DELIVERY_API_KEY || config.ADMIN_API_KEY;
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

export async function POST(request: Request) {
  if (!authorized(request)) return json({ ok: false, error: 'unauthorized' }, 401);
  const body = await request.json().catch(() => ({})) as { leadId?: unknown; limit?: unknown };
  const leadId = typeof body.leadId === 'string' ? body.leadId.slice(0, 80) : undefined;
  const limit = Number.isInteger(Number(body.limit)) ? Number(body.limit) : 20;
  const summary = await processDeliveryTasks({ leadId, limit });
  return json({ ok: true, ...summary });
}
