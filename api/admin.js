// Platform admin only (the login whose email is ADMIN_EMAIL)
import { randomBytes } from 'node:crypto';
import { db } from './_lib/wa.js';

export default async function handler(req, res) {
  const client = db();
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const { data: auth } = await client.auth.getUser(token);
  const admin = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!admin || auth?.user?.email?.toLowerCase() !== admin) return res.status(403).json({ error: 'Admin only' });
  const fail = (msg, code = 400) => res.status(code).json({ error: msg });

  if (req.method === 'GET') {
    const { data: cafes, error } = await client.from('cafes')
      .select('id,name,slug,owner_id,customers(count)').order('created_at', { ascending: false });
    if (error) return fail(error.message, 500);
    const { data: users, error: e2 } = await client.auth.admin.listUsers({ perPage: 1000 });
    if (e2) return fail(e2.message, 500);
    const emails = Object.fromEntries(users.users.map((u) => [u.id, u.email]));
    return res.json({
      cafes: cafes.map((c) => ({ id: c.id, name: c.name, slug: c.slug, email: emails[c.owner_id], customers: c.customers[0]?.count || 0 })),
    });
  }

  if (req.method !== 'POST') return fail('Not allowed', 405);
  const { action, name, slug, email, id } = req.body || {};
  const password = randomBytes(9).toString('base64url');

  if (action === 'create') {
    if (!name?.trim() || !/^[a-z0-9-]{3,40}$/.test(slug || '') || !email?.includes('@'))
      return fail('Enter a name, a link name (a-z, 0-9, -) and an email');
    const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return fail(error.message);
    const { error: e2 } = await client.from('cafes').insert({ name: name.trim(), slug, owner_id: data.user.id });
    if (e2) {
      await client.auth.admin.deleteUser(data.user.id);
      return fail(e2.code === '23505' ? 'This link name is already used' : e2.message);
    }
    return res.json({ email, password });
  }

  const { data: cafe } = await client.from('cafes').select('owner_id,slug').eq('id', id).maybeSingle();
  if (!cafe) return fail('Cafe not found', 404);
  if (cafe.owner_id === auth.user.id) return fail('This cafe belongs to the admin login');

  if (action === 'reset') {
    const { data, error } = await client.auth.admin.updateUserById(cafe.owner_id, { password });
    if (error) return fail(error.message);
    return res.json({ email: data.user.email, password });
  }
  if (action === 'delete') {
    // removes the owner login, the cafe and all its customers
    if (slug !== cafe.slug) return fail('Link name did not match');
    const { error } = await client.auth.admin.deleteUser(cafe.owner_id);
    if (error) return fail(error.message);
    return res.json({});
  }
  return fail('Unknown action');
}