// Medziserver medzi Plavkom a Polar AccessLink. Drží len tajný kľúč appky (client secret), ktorý
// nesmie byť vo verejnom kóde. Nič neukladá: prihlasovací token má iba telefón používateľa.
const APP = 'https://kubogabriel-creator.github.io';
const REDIRECT = `${APP}/plavko-web/`;
const API = 'https://www.polaraccesslink.com/v3';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/start') return start(url, env);
    if (request.headers.get('Origin') !== APP) return reply(403, { error: 'origin' });
    if (request.method === 'OPTIONS') return reply(204);
    try {
      const route = `${request.method} ${url.pathname}`;
      if (route === 'POST /connect') return await connect(request, env);
      if (route === 'GET /exercises') return await exercises(request);
      if (route === 'DELETE /connect') return await disconnect(request, url);
      return reply(404, { error: 'path' });
    } catch {
      return reply(502, { error: 'polar' });
    }
  },
};

const HEADERS = {
  'Access-Control-Allow-Origin': APP,
  'Access-Control-Allow-Methods': 'GET, POST, DELETE',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
  Vary: 'Origin',
};

function reply(status, body) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status, headers: { ...HEADERS, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
  });
}

function start(url, env) {
  const query = new URLSearchParams({
    response_type: 'code', client_id: env.POLAR_CLIENT_ID, redirect_uri: REDIRECT, state: url.searchParams.get('state') ?? '',
  });
  return new Response(null, {
    status: 302, headers: { Location: `https://flow.polar.com/oauth2/authorization?${query}`, 'Cache-Control': 'no-store' },
  });
}

/** Vymení jednorazový kód za token a zaregistruje používateľa; bez registrácie Polar tréningy nevydá. */
async function connect(request, env) {
  const { code } = await request.json().catch(() => ({}));
  if (typeof code !== 'string' || !code) return reply(400, { error: 'code' });
  const answer = await fetch('https://polarremote.com/v2/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${env.POLAR_CLIENT_ID}:${env.POLAR_CLIENT_SECRET}`)}`,
      Accept: 'application/json;charset=UTF-8',
    },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
  });
  if (!answer.ok) return reply(answer.status >= 500 ? 502 : 400, { error: answer.status >= 500 ? 'polar' : 'code' });
  const { access_token: token, x_user_id: user } = await answer.json();

  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  let profile = await fetch(`${API}/users`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ 'member-id': crypto.randomUUID() }),
  });
  if (profile.status === 403) return reply(403, { error: 'consent' });
  if (profile.status === 409) profile = await fetch(`${API}/users/${user}`, { headers }); // už bol pripojený
  else if (!profile.ok) return reply(502, { error: 'polar' });
  const person = profile.status === 200 ? await profile.json().catch(() => ({})) : {};
  return reply(200, { token, user: String(user), name: [person['first-name'], person['last-name']].filter(Boolean).join(' ') });
}

/** Tréningy za posledných 30 dní aj s tepom, bezo zmeny. */
async function exercises(request) {
  const answer = await fetch(`${API}/exercises?samples=true&zones=true`, {
    headers: { Authorization: request.headers.get('Authorization') ?? '', Accept: 'application/json' },
  });
  if (answer.status === 204) return reply(200, []);
  if (!answer.ok) return reply([401, 403, 429].includes(answer.status) ? answer.status : 502, { error: 'polar' });
  return new Response(answer.body, { headers: { ...HEADERS, 'Content-Type': 'application/json' } });
}

/** Zruší Plavku prístup k účtu Polar. */
async function disconnect(request, url) {
  const user = url.searchParams.get('user') ?? '';
  if (!/^\d+$/.test(user)) return reply(400, { error: 'user' });
  const answer = await fetch(`${API}/users/${user}`, {
    method: 'DELETE', headers: { Authorization: request.headers.get('Authorization') ?? '' },
  });
  return reply(answer.ok ? 200 : 502, {});
}
