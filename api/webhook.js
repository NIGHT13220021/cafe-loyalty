// Meta calls this. A customer replying STOP is removed from offers.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from './_lib/wa.js';

export function GET(request) {
  const q = new URL(request.url).searchParams;
  const ok = process.env.WHATSAPP_VERIFY_TOKEN && q.get('hub.verify_token') === process.env.WHATSAPP_VERIFY_TOKEN;
  return new Response(ok ? q.get('hub.challenge') : 'forbidden', { status: ok ? 200 : 403 });
}

export async function POST(request) {
  const raw = await request.text();
  const secret = process.env.WHATSAPP_APP_SECRET;
  const got = Buffer.from(request.headers.get('x-hub-signature-256') || '');
  const want = Buffer.from('sha256=' + createHmac('sha256', secret || '').update(raw).digest('hex'));
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want))
    return new Response('forbidden', { status: 403 });

  const messages = JSON.parse(raw).entry?.flatMap((e) => e.changes || []).flatMap((c) => c.value?.messages || []) || [];
  for (const m of messages) {
    if (m.text?.body?.trim().toUpperCase() !== 'STOP') continue;
    const { error } = await db().from('customers').update({ consent: false }).eq('phone', m.from.slice(-10));
    if (error) return new Response('retry', { status: 500 });
  }
  return new Response('ok');
}
