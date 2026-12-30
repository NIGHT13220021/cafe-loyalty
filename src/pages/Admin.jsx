import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { Login } from './Dashboard';

export default function Admin() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <main className="box">Loading...</main>;
  return session ? <Panel token={session.access_token} /> : <Login title="Admin login" />;
}

function Panel({ token }) {
  const [cafes, setCafes] = useState([]);
  const [login, setLogin] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const api = useCallback(async (body) => {
    const r = await fetch('/api/admin', {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const out = await r.json().catch(() => ({ error: 'Server not reachable (use the deployed site)' }));
    if (!r.ok || out.error) throw new Error(out.error || 'Failed');
    return out;
  }, [token]);

  const load = useCallback(() => api().then((o) => setCafes(o.cafes)).catch((e) => setError(e.message)), [api]);
  useEffect(() => { load(); }, [load]);

  async function run(body, form) {
    setBusy(true);
    setError('');
    setLogin(null);
    try {
      const out = await api(body);
      if (out.password) setLogin(out);
      form?.reset();
      await load();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  function create(e) {
    e.preventDefault();
    run({ action: 'create', ...Object.fromEntries(new FormData(e.target)) }, e.target);
  }

  function remove(c) {
    const slug = window.prompt(`This deletes ${c.name} and ALL its customers. Type "${c.slug}" to confirm.`);
    if (slug) run({ action: 'delete', id: c.id, slug });
  }

  return (
    <main className="wide">
      <header>
        <h1>Admin</h1>
        <button className="ghost" onClick={() => supabase.auth.signOut()}>Log out</button>
      </header>
      {error && <p className="error">{error}</p>}
      {login && (
        <section className="card">
          <h2>Login details (shown only once)</h2>
          <p>Email: <b>{login.email}</b><br />Password: <b>{login.password}</b></p>
          <button onClick={() => navigator.clipboard.writeText(`Login: ${window.location.origin}\nEmail: ${login.email}\nPassword: ${login.password}`)}>Copy</button>
        </section>
      )}
      <section className="card">
        <h2>Add cafe</h2>
        <form onSubmit={create}>
          <input name="name" placeholder="Cafe name" required maxLength={60} />
          <input name="slug" placeholder="Link name, e.g. brew-house" required pattern="[a-z0-9\-]{3,40}" />
          <input name="email" type="email" placeholder="Owner email" required />
          <button disabled={busy}>{busy ? 'Please wait...' : 'Create cafe'}</button>
        </form>
      </section>
      <section className="card">
        <h2>Cafes ({cafes.length})</h2>
        {cafes.map((c) => (
          <div className="row" key={c.id}>
            <span><b>{c.name}</b><br />{c.email} · /r/{c.slug} · {c.customers} customers</span>
            <span className="actions">
              <button disabled={busy} onClick={() => window.confirm(`New password for ${c.name}?`) && run({ action: 'reset', id: c.id })}>Reset password</button>
              <button disabled={busy} className="ghost" onClick={() => remove(c)}>Delete</button>
            </span>
          </div>
        ))}
      </section>
    </main>
  );
}