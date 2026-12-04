import { database, json, runtimeEnv } from '@/lib/server';

type Review = {
  leadId?: unknown;
  quality?: unknown;
  outcome?: unknown;
  notes?: unknown;
  reviewedAt?: unknown;
};

async function hmacSha256(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return [...new Uint8Array(signature)].map((part) => part.toString(16).padStart(2, '0')).join('');
}

function safeEqual(left: string, right: string) {
  if (!left || left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return result === 0;
}

function clean(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

export async function POST(request: Request) {
  const secret = runtimeEnv().GOOGLE_SHEETS_WEBHOOK_SECRET;
  if (!secret) return json({ ok: false, error: 'not_configured' }, 503);

  const envelope = await request.json().catch(() => null) as { payload?: string; signature?: string } | null;
  const payload = envelope?.payload || '';
  const expected = await hmacSha256(secret, payload);
  if (!safeEqual(expected, envelope?.signature || '')) {
    return json({ ok: false, error: 'invalid_signature' }, 401);
  }

  let review: Review;
  try {
    review = JSON.parse(payload) as Review;
  } catch {
    return json({ ok: false, error: 'invalid_review' }, 422);
  }
  const leadId = clean(review.leadId, 80);
  const quality = clean(review.quality, 20).toLowerCase();
  const outcome = clean(review.outcome, 80) || null;
  const notes = clean(review.notes, 1000) || null;
  const reviewedAt = clean(review.reviewedAt, 40);
  if (!leadId || !['pending', 'good', 'bad'].includes(quality) || !reviewedAt || Number.isNaN(Date.parse(reviewedAt))) {
    return json({ ok: false, error: 'invalid_review' }, 422);
  }

  const statusMap: Record<string, string> = {
    contacted: 'contacted', replied: 'contacted', interested: 'contacted', no_reply: 'contacted',
    qualified: 'qualified', started: 'converted', converted: 'converted', rejected: 'rejected', not_fit: 'rejected',
  };
  const normalizedOutcome = outcome?.toLowerCase().replace(/\s+/g, '_') || '';
  const nextStatus = statusMap[normalizedOutcome] || null;
  const db = await database();
  const result = await db.prepare(`UPDATE leads SET
      quality = ?, outcome = ?, review_notes = ?, reviewed_at = ?,
      status = COALESCE(?, status), updated_at = ?
    WHERE id = ?`)
    .bind(quality, outcome, notes, reviewedAt, nextStatus, new Date().toISOString(), leadId).run();

  if (!result.meta.changes) return json({ ok: false, error: 'lead_not_found' }, 404);
  return json({ ok: true, leadId });
}
