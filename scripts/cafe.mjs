// Only you (platform admin) run this, on your own PC.
//   New cafe:        npm run cafe -- add "Brew House" brew-house owner@gmail.com
//   Forgot password: npm run cafe -- reset owner@gmail.com
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

const { VITE_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) fail('Add VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env');
const db = createClient(url, key, { auth: { persistSession: false } });
const password = randomBytes(9).toString('base64url');
const [cmd, ...args] = process.argv.slice(2);

function fail(msg) {
  console.error('Error: ' + msg);
  process.exit(1);
}

if (cmd === 'add') {
  const [name, slug, email] = args;
  if (!name || !/^[a-z0-9-]{3,40}$/.test(slug || '') || !email?.includes('@'))
    fail('Use: npm run cafe -- add "Cafe Name" link-name owner@email.com');
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) fail(error.message);
  const { error: e2 } = await db.from('cafes').insert({ name, slug, owner_id: data.user.id });
  if (e2) {
    await db.auth.admin.deleteUser(data.user.id);
    fail(e2.message);
  }
  console.log(`\nCafe created: ${name}\nEmail:    ${email}\nPassword: ${password}\nQR page:  /r/${slug}\n`);
} else if (cmd === 'reset') {
  const email = args[0]?.toLowerCase();
  const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (error) fail(error.message);
  const user = data.users.find((u) => u.email === email);
  if (!user) fail('No user with that email');
  const { error: e2 } = await db.auth.admin.updateUserById(user.id, { password });
  if (e2) fail(e2.message);
  console.log(`\nNew password for ${email}: ${password}\n`);
} else fail('Commands: add, reset');
