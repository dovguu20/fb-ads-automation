import { deliveryConfigured } from '@/lib/delivery';
import { database, json, runtimeEnv } from '@/lib/server';

export async function GET() {
  const config = runtimeEnv();
  let databaseReady = false;
  let pendingDeliveries: number | null = null;
  try {
    const db = await database();
    const row = await db.prepare(`SELECT COUNT(*) AS count FROM delivery_tasks
      WHERE status IN ('pending', 'retry', 'blocked')`).first<{ count: number }>();
    databaseReady = true;
    pendingDeliveries = row?.count || 0;
  } catch {
    databaseReady = false;
  }
  return json({
    ok: databaseReady,
    service: 'europe-agency-leads',
    databaseReady,
    pendingDeliveries,
    deliveryConfigured: deliveryConfigured(),
    rateLimitConfigured: Boolean(config.LEAD_IP_SALT),
    adminApiConfigured: Boolean(config.ADMIN_API_KEY),
    deliveryApiConfigured: Boolean(config.DELIVERY_API_KEY || config.ADMIN_API_KEY),
    meta: {
      browserPixelConfigured: Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID),
      capiConfigured: Boolean(config.META_PIXEL_ID && config.META_ACCESS_TOKEN && config.META_API_VERSION),
      testMode: Boolean(config.META_TEST_EVENT_CODE),
    },
  });
}
