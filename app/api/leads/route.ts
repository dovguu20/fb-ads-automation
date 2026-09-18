import { waitUntil } from 'cloudflare:workers';
import { processDeliveryTasks } from '@/lib/delivery';
import { validateLead } from '@/lib/lead';
import { metaMeasurementBasis } from '@/lib/meta-measurement';
import { database, hashIp, json, runtimeEnv } from '@/lib/server';

const TEN_MINUTES = 10 * 60 * 1000;

function requestCookie(request: Request, name: string) {
  const cookies = request.headers.get('cookie') || '';
  const prefix = `${name}=`;
  const value = cookies.split(';').map((item) => item.trim()).find((item) => item.startsWith(prefix));
  if (!value) return null;
  try {
    return decodeURIComponent(value.slice(prefix.length)).slice(0, 240);
  } catch {
    return value.slice(prefix.length, prefix.length + 240);
  }
}

export async function POST(request: Request) {
  if (!runtimeEnv().LEAD_IP_SALT?.trim()) {
    console.error('lead_intake_unavailable', { reason: 'rate_limit_salt_missing' });
    return json({ ok: false, error: 'service_unavailable' }, 503);
  }
  const raw = await request.text();
  if (raw.length > 32_000) return json({ ok: false, error: 'payload_too_large' }, 413);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const validation = validateLead(body as Record<string, unknown>);
  if (!validation.ok) return json({ ok: false, error: validation.error }, 422);

  const db = await database();
  const ip = request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0].trim()
    || null;
  const ipHash = await hashIp(ip);
  const now = new Date();
  const nowIso = now.toISOString();

  const lead = validation.data;
  // Mobile carriers put many people behind one public IP, so a busy address is
  // flagged for the manager in the lead comment instead of rejecting a real applicant.
  let message = lead.message;
  if (ipHash) {
    const since = new Date(now.getTime() - TEN_MINUTES).toISOString();
    const recent = await db.prepare(
      'SELECT COUNT(*) AS count FROM leads WHERE ip_hash = ? AND created_at >= ?',
    ).bind(ipHash, since).first<{ count: number }>();
    const count = recent?.count || 0;
    if (count >= 3) {
      message = [message, `⚠️ ${count + 1}-я заявка с одного интернет-адреса за 10 минут, проверь на спам`]
        .filter(Boolean).join(' | ').slice(0, 600);
    }
  }

  const requestCountry = (request as Request & { cf?: { country?: string } }).cf?.country;
  const metaBasis = metaMeasurementBasis(
    requestCountry,
    lead.analyticsConsent,
    lead.metaMeasurementOptOut,
    {
      country: lead.country,
      utmSource: lead.utmSource,
      utmMedium: lead.utmMedium,
      utmCampaign: lead.utmCampaign,
      fbclid: lead.fbclid,
    },
  );
  const duplicateSince = new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString();
  const duplicate = await db.prepare(
    'SELECT id FROM leads WHERE telegram = ? AND created_at >= ? LIMIT 1',
  ).bind(lead.telegram, duplicateSince).first<{ id: string }>();
  if (duplicate) return json({ ok: true, leadId: duplicate.id, duplicate: true });

  const id = crypto.randomUUID();
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 300);
  const sourceUrl = (request.headers.get('referer') || new URL(request.url).origin).slice(0, 1000);
  const fbp = requestCookie(request, '_fbp');
  const fbc = requestCookie(request, '_fbc');

  const statements: D1PreparedStatement[] = [db.prepare(`INSERT INTO leads (
    id, created_at, updated_at, status, name, age, country, telegram, instagram,
    experience, message, language, consent_at, analytics_consent, ip_hash, user_agent,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid,
    landing_variant, telegram_notified, meta_capi_sent
  ) VALUES (
    ?, ?, ?, 'new',
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
    0, 0
  )`).bind(
    id, nowIso, nowIso, lead.name, lead.age, lead.country, lead.telegram,
    lead.instagram, lead.experience, message, lead.language, nowIso,
    lead.analyticsConsent ? 1 : 0, ipHash, userAgent, lead.utmSource,
    lead.utmMedium, lead.utmCampaign, lead.utmContent, lead.utmTerm,
    lead.fbclid, lead.landingVariant,
  )];

  const deliveryPayload = JSON.stringify({
    sourceUrl,
    metaBasis,
    // Cookie-derived Meta identifiers require the visitor's separate Pixel consent.
    fbp: metaBasis === 'consent' ? fbp : null,
    fbc: metaBasis === 'consent' ? fbc : null,
  });
  const channels = metaBasis !== 'none'
    ? ['telegram', 'meta_capi', 'google_sheets']
    : ['telegram', 'google_sheets'];
  for (const channel of channels) {
    statements.push(db.prepare(`INSERT OR IGNORE INTO delivery_tasks (
      id, lead_id, channel, payload, status, attempts, available_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'pending', 0, ?, ?, ?)`)
      .bind(crypto.randomUUID(), id, channel, deliveryPayload, nowIso, nowIso, nowIso));
  }
  await db.batch(statements);

  waitUntil(processDeliveryTasks({ leadId: id, limit: 3 }).catch((error) => {
    console.error('lead_delivery_background_failed', {
      leadId: id,
      message: error instanceof Error ? error.message.slice(0, 160) : 'unknown_error',
    });
  }));

  return json({ ok: true, leadId: id });
}
