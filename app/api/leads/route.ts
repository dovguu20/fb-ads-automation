import { database, escapeHtml, hashIp, json, runtimeEnv } from '@/lib/server';
import { validateLead } from '@/lib/lead';

const TEN_MINUTES = 10 * 60 * 1000;

async function notifyTelegram(lead: {
  id: string;
  name: string;
  age: number;
  country: string;
  telegram: string;
  instagram: string | null;
  experience: string;
  message: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  landingVariant: string;
}) {
  const config = runtimeEnv();
  const token = config.TELEGRAM_BOT_TOKEN;
  const chatIds = (config.TELEGRAM_CHAT_IDS || config.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!token || chatIds.length === 0) return false;

  const instagramLine = lead.instagram ? `\n<b>Instagram:</b> @${escapeHtml(lead.instagram)}` : '';
  const messageLine = lead.message ? `\n<b>Коментар:</b> ${escapeHtml(lead.message)}` : '';
  const sourceLine = lead.utmSource || lead.utmCampaign
    ? `\n<b>Джерело:</b> ${escapeHtml(lead.utmSource || 'direct')} / ${escapeHtml(lead.utmCampaign || '—')}`
    : '';
  const testLine = lead.utmContent || lead.landingVariant
    ? `\n<b>Тест:</b> креатив ${escapeHtml(lead.utmContent || '—')} · воронка ${escapeHtml(lead.landingVariant)}`
    : '';
  const text = [
    '🟣 <b>Нова заявка Europe Agency</b>',
    '',
    `<b>Ім’я:</b> ${escapeHtml(lead.name)}`,
    `<b>Вік:</b> ${lead.age}`,
    `<b>Країна:</b> ${escapeHtml(lead.country)}`,
    `<b>Telegram:</b> @${escapeHtml(lead.telegram)}${instagramLine}`,
    `<b>Досвід:</b> ${escapeHtml(lead.experience)}${messageLine}${sourceLine}${testLine}`,
    '',
    `<code>${lead.id}</code>`,
  ].join('\n');

  try {
    const results = await Promise.all(chatIds.map(async (chatId) => {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          reply_markup: {
            inline_keyboard: [[
              { text: 'Написати кандидатці', url: `https://t.me/${lead.telegram}` },
            ]],
          },
        }),
      });
      return response.ok;
    }));
    return results.every(Boolean);
  } catch {
    return false;
  }
}

async function sendMetaLead(input: {
  leadId: string;
  sourceUrl: string;
  ip: string | null;
  userAgent: string;
  fbp: string | null;
  fbc: string | null;
}) {
  const config = runtimeEnv();
  if (!config.META_PIXEL_ID || !config.META_ACCESS_TOKEN || !config.META_API_VERSION) return false;
  if (!/^v\d+\.\d+$/.test(config.META_API_VERSION)) return false;

  try {
    const response = await fetch(
      `https://graph.facebook.com/${config.META_API_VERSION}/${config.META_PIXEL_ID}/events`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_token: config.META_ACCESS_TOKEN,
          ...(config.META_TEST_EVENT_CODE ? { test_event_code: config.META_TEST_EVENT_CODE } : {}),
          data: [{
            event_name: 'Lead',
            event_time: Math.floor(Date.now() / 1000),
            event_id: input.leadId,
            event_source_url: input.sourceUrl,
            action_source: 'website',
            user_data: {
              ...(input.ip ? { client_ip_address: input.ip } : {}),
              client_user_agent: input.userAgent,
              ...(input.fbp ? { fbp: input.fbp } : {}),
              ...(input.fbc ? { fbc: input.fbc } : {}),
            },
          }],
        }),
      },
    );
    if (response.ok) return true;
    const error = await response.json().catch(() => null) as {
      error?: { code?: number; type?: string; message?: string };
    } | null;
    console.error('meta_capi_delivery_failed', {
      status: response.status,
      code: error?.error?.code || null,
      type: error?.error?.type || null,
      message: (error?.error?.message || 'unknown_error').slice(0, 240),
    });
    return false;
  } catch (error) {
    console.error('meta_capi_request_failed', {
      message: error instanceof Error ? error.message.slice(0, 240) : 'unknown_error',
    });
    return false;
  }
}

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
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim() || null;
  const ipHash = await hashIp(ip);
  const now = new Date();
  const nowIso = now.toISOString();

  if (ipHash) {
    const since = new Date(now.getTime() - TEN_MINUTES).toISOString();
    const recent = await db.prepare(
      'SELECT COUNT(*) AS count FROM leads WHERE ip_hash = ? AND created_at >= ?',
    ).bind(ipHash, since).first<{ count: number }>();
    if ((recent?.count || 0) >= 3) return json({ ok: false, error: 'rate_limited' }, 429);
  }

  const lead = validation.data;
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
  await db.prepare(`INSERT INTO leads (
    id, created_at, updated_at, status, name, age, country, telegram, instagram,
    experience, message, language, consent_at, analytics_consent, ip_hash, user_agent,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid,
    landing_variant, telegram_notified, meta_capi_sent
  ) VALUES (
    ?, ?, ?, 'new',
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
    0, 0
  )`)
    .bind(
      id, nowIso, nowIso, lead.name, lead.age, lead.country, lead.telegram,
      lead.instagram, lead.experience, lead.message, lead.language, nowIso,
      lead.analyticsConsent ? 1 : 0, ipHash, userAgent, lead.utmSource,
      lead.utmMedium, lead.utmCampaign, lead.utmContent, lead.utmTerm,
      lead.fbclid, lead.landingVariant,
    ).run();

  const telegramNotified = await notifyTelegram({ id, ...lead });
  const metaCapiSent = lead.analyticsConsent
    ? await sendMetaLead({ leadId: id, sourceUrl, ip, userAgent, fbp, fbc })
    : false;

  await db.prepare(
    'UPDATE leads SET telegram_notified = ?, meta_capi_sent = ?, updated_at = ? WHERE id = ?',
  ).bind(telegramNotified ? 1 : 0, metaCapiSent ? 1 : 0, new Date().toISOString(), id).run();

  return json({ ok: true, leadId: id });
}
