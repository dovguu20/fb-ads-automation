import { json, runtimeEnv } from '@/lib/server';

export async function GET() {
  const config = runtimeEnv();
  return json({
    ok: true,
    service: 'europe-agency-leads',
    meta: {
      browserPixelConfigured: Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID),
      capiConfigured: Boolean(config.META_PIXEL_ID && config.META_ACCESS_TOKEN && config.META_API_VERSION),
      testMode: Boolean(config.META_TEST_EVENT_CODE),
    },
  });
}
