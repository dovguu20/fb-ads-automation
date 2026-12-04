import { env } from 'cloudflare:workers';
import { ensureLeadSchema } from '@/db/runtime-schema';

export function runtimeEnv() {
  return env as Cloudflare.Env;
}

export async function database() {
  const db = runtimeEnv().DB;
  if (!db) throw new Error('database_unavailable');
  await ensureLeadSchema(db);
  return db;
}

export async function hashIp(ip: string | null) {
  const salt = runtimeEnv().LEAD_IP_SALT;
  if (!ip || !salt) return null;
  const payload = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
  })[character] || character);
}
