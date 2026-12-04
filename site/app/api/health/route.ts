import { deliveryConfigured } from '@/lib/delivery';
import { database, json, runtimeEnv } from '@/lib/server';

export async function GET(request: Request) {
  const config = runtimeEnv();
  let databaseReady = false;
  let pendingDeliveries: number | null = null;
  let deadDeliveries: number | null = null;
  try {
    const db = await database();
    const row = await db.prepare(`SELECT COUNT(*) AS count FROM delivery_tasks
      WHERE status IN ('pending', 'retry', 'blocked', 'processing')`).first<{ count: number }>();
    const dead = await db.prepare(`SELECT COUNT(*) AS count FROM delivery_tasks
      WHERE status = 'dead'`).first<{ count: number }>();
    databaseReady = true;
    pendingDeliveries = row?.count || 0;
    deadDeliveries = dead?.count || 0;
  } catch {
    databaseReady = false;
  }
  const authorization = request.headers.get('authorization');
  const authorized = [config.ADMIN_API_KEY, config.DELIVERY_API_KEY]
    .filter((secret): secret is string => Boolean(secret))
    .some((secret) => authorization === `Bearer ${secret}`);
  if (!authorized) return json({ ok: databaseReady });

  const browserPixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  return json({
    ok: databaseReady,
    service: 'europe-agency-leads',
    databaseReady,
    pendingDeliveries,
    deadDeliveries,
    deliveryConfigured: deliveryConfigured(),
    rateLimitConfigured: Boolean(config.LEAD_IP_SALT),
    adminApiConfigured: Boolean(config.ADMIN_API_KEY),
    deliveryApiConfigured: Boolean(config.DELIVERY_API_KEY || config.ADMIN_API_KEY),
    meta: {
      browserPixelConfigured: Boolean(browserPixelId),
      capiConfigured: Boolean(config.META_PIXEL_ID && config.META_ACCESS_TOKEN && config.META_API_VERSION),
      pixelIdsMatch: Boolean(browserPixelId && config.META_PIXEL_ID && browserPixelId === config.META_PIXEL_ID),
      testMode: Boolean(config.META_TEST_EVENT_CODE),
    },
  });
}
