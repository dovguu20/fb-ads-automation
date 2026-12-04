import { database, escapeHtml, runtimeEnv } from '@/lib/server';
import { deliverTelegramRecipients } from '@/lib/telegram-delivery';

export const DELIVERY_CHANNELS = ['telegram', 'meta_capi', 'google_sheets'] as const;
export type DeliveryChannel = typeof DELIVERY_CHANNELS[number];

type LeadRow = {
  id: string;
  created_at: string;
  name: string;
  age: number;
  country: string;
  telegram: string;
  instagram: string | null;
  experience: string;
  message: string | null;
  analytics_consent: number;
  user_agent: string;
  utm_source: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  fbclid: string | null;
  landing_variant: string;
};

type DeliveryPayload = {
  sourceUrl?: string;
  metaBasis?: 'consent' | 'ua_interest' | 'ua_ad_click' | 'none';
  fbp?: string | null;
  fbc?: string | null;
  telegramDeliveredRecipientKeys?: string[];
};

type DeliveryTask = {
  id: string;
  lead_id: string;
  channel: DeliveryChannel;
  payload: string | null;
  attempts: number;
};

const MAX_ATTEMPTS = 8;
const FETCH_TIMEOUT_MS = 15_000;
const BACKOFF_SECONDS = [60, 300, 900, 3600, 21600, 43200, 86400, 172800];

function configured(channel: DeliveryChannel) {
  const config = runtimeEnv();
  if (channel === 'telegram') {
    return Boolean(
      config.TELEGRAM_BOT_TOKEN
      && (config.TELEGRAM_CHAT_IDS || config.TELEGRAM_CHAT_ID),
    );
  }
  if (channel === 'meta_capi') {
    return Boolean(config.META_PIXEL_ID && config.META_ACCESS_TOKEN && config.META_API_VERSION);
  }
  return Boolean(config.GOOGLE_SHEETS_WEBHOOK_URL && config.GOOGLE_SHEETS_WEBHOOK_SECRET);
}

export function deliveryConfigured() {
  return Object.fromEntries(DELIVERY_CHANNELS.map((channel) => [channel, configured(channel)]));
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((part) => part.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return [...new Uint8Array(signature)].map((part) => part.toString(16).padStart(2, '0')).join('');
}

async function deliverTelegram(
  lead: LeadRow,
  payload: DeliveryPayload,
  saveProgress: (payload: DeliveryPayload) => Promise<void>,
) {
  const config = runtimeEnv();
  const token = config.TELEGRAM_BOT_TOKEN;
  const chatIds = (config.TELEGRAM_CHAT_IDS || config.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!token || chatIds.length === 0) throw new Error('telegram_not_configured');

  const instagramLine = lead.instagram ? `\n<b>Instagram:</b> @${escapeHtml(lead.instagram)}` : '';
  const messageLine = lead.message ? `\n<b>Коментар:</b> ${escapeHtml(lead.message)}` : '';
  const sourceLine = lead.utm_source || lead.utm_campaign
    ? `\n<b>Джерело:</b> ${escapeHtml(lead.utm_source || 'direct')} / ${escapeHtml(lead.utm_campaign || '—')}`
    : '';
  const testLine = lead.utm_content || lead.landing_variant
    ? `\n<b>Тест:</b> креатив ${escapeHtml(lead.utm_content || '—')} · воронка ${escapeHtml(lead.landing_variant)}`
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

  const recipientSecret = config.LEAD_IP_SALT || token;
  await deliverTelegramRecipients({
    chatIds,
    deliveredRecipientKeys: payload.telegramDeliveredRecipientKeys,
    recipientKey: (chatId) => hmacSha256(recipientSecret, chatId),
    send: async (chatId) => {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          reply_markup: {
            inline_keyboard: [[{ text: 'Написати кандидатці', url: `https://t.me/${lead.telegram}` }]],
          },
        }),
      });
      if (!response.ok) throw new Error('telegram_delivery_failed');
    },
    checkpoint: async (deliveredRecipientKeys) => {
      payload.telegramDeliveredRecipientKeys = deliveredRecipientKeys;
      await saveProgress(payload);
    },
  });
}

async function deliverMeta(lead: LeadRow, payload: DeliveryPayload) {
  const config = runtimeEnv();
  if (!config.META_PIXEL_ID || !config.META_ACCESS_TOKEN || !config.META_API_VERSION) {
    throw new Error('meta_not_configured');
  }
  if (!/^v\d+\.\d+$/.test(config.META_API_VERSION)) throw new Error('meta_version_invalid');
  // Legacy consent-based tasks have no metaBasis; new UA tasks preserve their
  // non-consent measurement basis in the durable delivery outbox payload.
  if (payload.metaBasis === 'none' || (!payload.metaBasis && !lead.analytics_consent)) return;

  const eventTime = Math.floor(new Date(lead.created_at).getTime() / 1000);
  const fbc = payload.fbc || (lead.fbclid ? `fb.1.${eventTime * 1000}.${lead.fbclid}` : null);
  const response = await fetch(
    `https://graph.facebook.com/${config.META_API_VERSION}/${config.META_PIXEL_ID}/events`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token: config.META_ACCESS_TOKEN,
        ...(config.META_TEST_EVENT_CODE ? { test_event_code: config.META_TEST_EVENT_CODE } : {}),
        data: [{
          event_name: 'Lead',
          event_time: eventTime,
          event_id: lead.id,
          event_source_url: payload.sourceUrl || undefined,
          action_source: 'website',
          user_data: {
            client_user_agent: lead.user_agent,
            ...(payload.metaBasis === 'consent' || (!payload.metaBasis && lead.analytics_consent)
              ? { external_id: [await sha256(lead.id)], ...(payload.fbp ? { fbp: payload.fbp } : {}) }
              : {}),
            ...(fbc ? { fbc } : {}),
          },
        }],
      }),
    },
  );
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { error?: { code?: number } } | null;
    throw new Error(`meta_delivery_failed_${response.status}_${error?.error?.code || 'unknown'}`);
  }
  const result = await response.json().catch(() => null) as { events_received?: number } | null;
  if (!result || result.events_received !== 1) throw new Error('meta_delivery_not_accepted');
}

async function deliverGoogleSheets(lead: LeadRow) {
  const config = runtimeEnv();
  const url = config.GOOGLE_SHEETS_WEBHOOK_URL;
  const secret = config.GOOGLE_SHEETS_WEBHOOK_SECRET;
  if (!url || !secret) throw new Error('google_sheets_not_configured');
  if (!/^https:\/\/script\.google\.com\//i.test(url)) throw new Error('google_sheets_url_invalid');

  const payload = JSON.stringify({
    id: lead.id,
    createdAt: lead.created_at,
    name: lead.name,
    age: lead.age,
    country: lead.country,
    telegram: `@${lead.telegram}`,
    experience: lead.experience,
    status: 'new',
    campaign: lead.utm_campaign || '',
    creative: lead.utm_content || '',
    funnel: lead.landing_variant,
    source: lead.utm_source || '',
  });
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ payload, signature: await hmacSha256(secret, payload) }),
  });
  if (!response.ok) throw new Error(`google_sheets_delivery_failed_${response.status}`);
  const result = await response.json().catch(() => null) as { ok?: boolean } | null;
  if (!result?.ok) throw new Error('google_sheets_delivery_rejected');
}

export async function deleteGoogleSheetsLead(leadId: string) {
  const config = runtimeEnv();
  const url = config.GOOGLE_SHEETS_WEBHOOK_URL;
  const secret = config.GOOGLE_SHEETS_WEBHOOK_SECRET;
  if (!url || !secret) return { configured: false, deleted: false };
  if (!/^https:\/\/script\.google\.com\//i.test(url)) throw new Error('google_sheets_url_invalid');

  const payload = JSON.stringify({ action: 'delete', id: leadId });
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ payload, signature: await hmacSha256(secret, payload) }),
  });
  if (!response.ok) throw new Error(`google_sheets_delete_failed_${response.status}`);
  const result = await response.json().catch(() => null) as { ok?: boolean; deleted?: boolean } | null;
  if (!result?.ok) throw new Error('google_sheets_delete_rejected');
  return { configured: true, deleted: Boolean(result.deleted) };
}

async function deliver(
  channel: DeliveryChannel,
  lead: LeadRow,
  payload: DeliveryPayload,
  saveProgress: (payload: DeliveryPayload) => Promise<void>,
) {
  if (channel === 'telegram') return deliverTelegram(lead, payload, saveProgress);
  if (channel === 'meta_capi') return deliverMeta(lead, payload);
  return deliverGoogleSheets(lead);
}

function retryAt(attempts: number) {
  const seconds = BACKOFF_SECONDS[Math.min(Math.max(attempts - 1, 0), BACKOFF_SECONDS.length - 1)];
  return new Date(Date.now() + seconds * 1000).toISOString();
}

export async function processDeliveryTasks(options: { leadId?: string; limit?: number } = {}) {
  const db = await database();
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await db.prepare(`UPDATE delivery_tasks
    SET status = CASE WHEN attempts >= ? THEN 'dead' ELSE 'retry' END,
        available_at = ?, last_error = 'processing_lease_expired', updated_at = ?
    WHERE status = 'processing' AND updated_at < ?`)
    .bind(MAX_ATTEMPTS, now, now, staleBefore).run();
  const limit = Math.min(Math.max(options.limit || 20, 1), 50);
  const query = options.leadId
    ? db.prepare(`SELECT id, lead_id, channel, payload, attempts FROM delivery_tasks
        WHERE lead_id = ? AND status IN ('pending', 'retry', 'blocked') AND available_at <= ?
        ORDER BY created_at ASC LIMIT ?`).bind(options.leadId, now, limit)
    : db.prepare(`SELECT id, lead_id, channel, payload, attempts FROM delivery_tasks
        WHERE status IN ('pending', 'retry', 'blocked') AND available_at <= ?
        ORDER BY available_at ASC LIMIT ?`).bind(now, limit);
  const tasks = await query.all<DeliveryTask>();
  const summary = { selected: tasks.results.length, delivered: 0, retried: 0, blocked: 0, dead: 0 };

  for (const task of tasks.results) {
    if (!DELIVERY_CHANNELS.includes(task.channel)) continue;
    if (!configured(task.channel)) {
      await db.prepare(`UPDATE delivery_tasks
        SET status = 'blocked', available_at = ?, last_error = 'not_configured', updated_at = ?
        WHERE id = ?`).bind(new Date(Date.now() + 5 * 60 * 1000).toISOString(), now, task.id).run();
      summary.blocked += 1;
      continue;
    }

    const claimed = await db.prepare(`UPDATE delivery_tasks
      SET status = 'processing', attempts = attempts + 1, updated_at = ?
      WHERE id = ? AND status IN ('pending', 'retry', 'blocked') AND available_at <= ?`)
      .bind(now, task.id, now).run();
    if (!claimed.meta.changes) continue;

    const lead = await db.prepare('SELECT * FROM leads WHERE id = ? LIMIT 1')
      .bind(task.lead_id).first<LeadRow>();
    if (!lead) {
      await db.prepare(`UPDATE delivery_tasks SET status = 'dead', last_error = 'lead_missing', updated_at = ?
        WHERE id = ?`).bind(now, task.id).run();
      summary.dead += 1;
      continue;
    }

    let payload: DeliveryPayload = {};
    try {
      payload = task.payload ? JSON.parse(task.payload) as DeliveryPayload : {};
    } catch {
      payload = {};
    }

    try {
      await deliver(task.channel, lead, payload, async (updatedPayload) => {
        const progressAt = new Date().toISOString();
        const progress = await db.prepare(`UPDATE delivery_tasks SET payload = ?, updated_at = ?
          WHERE id = ? AND status = 'processing'`)
          .bind(JSON.stringify(updatedPayload), progressAt, task.id).run();
        if (!progress.meta.changes) throw new Error('delivery_progress_checkpoint_failed');
      });
      const deliveredAt = new Date().toISOString();
      await db.prepare(`UPDATE delivery_tasks
        SET status = 'delivered', delivered_at = ?, updated_at = ?, last_error = NULL
        WHERE id = ?`).bind(deliveredAt, deliveredAt, task.id).run();
      if (task.channel === 'telegram') {
        await db.prepare('UPDATE leads SET telegram_notified = 1, updated_at = ? WHERE id = ?')
          .bind(deliveredAt, task.lead_id).run();
      } else if (task.channel === 'meta_capi') {
        await db.prepare('UPDATE leads SET meta_capi_sent = 1, updated_at = ? WHERE id = ?')
          .bind(deliveredAt, task.lead_id).run();
      }
      summary.delivered += 1;
    } catch (error) {
      const attempts = task.attempts + 1;
      const dead = attempts >= MAX_ATTEMPTS;
      const message = error instanceof Error ? error.message.slice(0, 160) : 'delivery_failed';
      console.error('lead_delivery_failed', {
        leadId: task.lead_id,
        channel: task.channel,
        attempt: attempts,
        terminal: dead,
        message,
      });
      await db.prepare(`UPDATE delivery_tasks
        SET status = ?, available_at = ?, last_error = ?, updated_at = ? WHERE id = ?`)
        .bind(dead ? 'dead' : 'retry', retryAt(attempts), message, new Date().toISOString(), task.id).run();
      if (dead) summary.dead += 1;
      else summary.retried += 1;
    }
  }
  return summary;
}
