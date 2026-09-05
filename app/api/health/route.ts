import { json } from '@/lib/server';

export async function GET() {
  return json({ ok: true, service: 'studio-models-leads' });
}
