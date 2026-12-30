import { createClient } from '@supabase/supabase-js';

export const db = () =>
  createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// Sends an approved template. params fill {{1}}, {{2}}... in order
export async function sendTemplate(phone, template, params) {
  const version = process.env.WHATSAPP_API_VERSION || 'v26.0';
  try {
    const r = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: '91' + phone,
        type: 'template',
        template: {
          name: template,
          language: { code: process.env.WHATSAPP_LANG || 'en' },
          components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }],
        },
      }),
    });
    if (r.ok) return { ok: true };
    const body = await r.json().catch(() => ({}));
    console.error('WhatsApp error', body.error?.code, body.error?.message);
    return { ok: false, error: body.error?.message || 'WhatsApp error ' + r.status };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
