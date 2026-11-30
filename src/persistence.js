// Where the app saves its data. Picks one automatically:
//   Supabase   - when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set (used on Vercel)
//   JSON file  - when running locally or in Docker
//   memory     - in tests, or on Vercel before Supabase is connected
const fs = require('fs');
const path = require('path');

function memoryPersistence() {
  let data = null;
  return {
    name: 'memory',
    async read() { return data && structuredClone(data); },
    async write(state) { data = structuredClone(state); },
  };
}

function filePersistence(file) {
  return {
    name: 'file',
    async read() { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null; },
    async write(state) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(state, null, 2));
    },
  };
}

// Saves everything in one row of the app_state table (see supabase/setup.sql).
// Uses Supabase's REST API directly, so no extra package is needed.
// Accepts the project URL (https://abc.supabase.co) or a dashboard link
// (https://supabase.com/dashboard/project/abc/...) and returns the project URL.
function projectUrl(url) {
  const dashboard = url.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i);
  if (dashboard) return `https://${dashboard[1]}.supabase.co`;
  return url.trim().replace(/\/(rest\/v1)?\/?$/, '');
}

function supabasePersistence(url, key) {
  const endpoint = `${projectUrl(url)}/rest/v1/app_state`;
  // New-style keys (sb_secret_...) go only in the apikey header; old JWT keys (eyJ...) also go in authorization.
  const headers = { apikey: key, 'content-type': 'application/json' };
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`;

  async function check(res) {
    if (!res.ok) throw new Error(`Supabase error ${res.status}: ${await res.text()}`);
    return res;
  }

  return {
    name: 'supabase',
    async read() {
      const res = await check(await fetch(`${endpoint}?id=eq.main&select=data`, { headers }));
      let rows;
      try {
        rows = JSON.parse(await res.text());
      } catch {
        throw new Error(`SUPABASE_URL looks wrong (got a web page from ${endpoint}). It should look like https://yourproject.supabase.co`);
      }
      return rows.length ? rows[0].data : null;
    },
    async write(state) {
      await check(await fetch(endpoint, {
        method: 'POST',
        headers: { ...headers, prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ id: 'main', data: state, updated_at: new Date().toISOString() }),
      }));
    },
  };
}

function persistenceFromEnv(env = process.env) {
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return supabasePersistence(url, key);
  if (env.VERCEL) return memoryPersistence(); // Vercel has no writable disk
  return filePersistence(env.STORE_FILE || path.join(__dirname, '..', 'data', 'store.json'));
}

module.exports = { memoryPersistence, filePersistence, supabasePersistence, persistenceFromEnv, projectUrl };
