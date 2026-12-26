// TickMC relay. The GitHub Pages site and the plugin talk to this Worker.
// It is the only caller that knows the relay secret expected by the spudmc.com API.

const API_PATH = '/index.php';
const REQUEST_HEADERS = ['Content-Type', 'Accept', 'X-Token', 'X-API-Key'];
const RESPONSE_HEADERS = ['Content-Type', 'Content-Disposition', 'Location', 'Retry-After', 'Cache-Control', 'X-Content-Type-Options'];
const SECRET_PATTERN = /^[0-9a-f]{64}$/;

function origins(value) {
  return String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
}

function baseHeaders(cors) {
  const headers = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  };
  if (cors) {
    headers['Access-Control-Allow-Origin'] = cors;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = (request.headers.get('Origin') || '').trim();
    const allowed = origins(env.ALLOWED_ORIGINS);
    const cors = origin && allowed.includes(origin) ? origin : null;
    const headers = baseHeaders(cors);

    // A browser on any other site gets nothing from this relay.
    if (origin && !cors) {
      return json({ error: 'origin_not_allowed', message: 'This relay only serves the TickMC website.' }, 403, headers);
    }

    if (request.method === 'OPTIONS') {
      if (!cors) return new Response(null, { status: 204, headers });
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-Token, X-API-Key',
          'Access-Control-Max-Age': '86400'
        }
      });
    }

    if (request.method !== 'GET' && request.method !== 'POST') {
      return json({ error: 'method_not_allowed', message: 'Only GET and POST are supported.' }, 405, headers);
    }
    if (url.pathname !== API_PATH) {
      return json({ error: 'not_found', message: 'Use /index.php to reach the TickMC API.' }, 404, headers);
    }

    const secret = String(env.RELAY_SECRET || '').trim();
    if (!SECRET_PATTERN.test(secret)) {
      return json({ error: 'relay_not_configured', message: 'The TickMC relay secret is missing. Add TICKMC_RELAY_SECRET in GitHub Actions and redeploy.' }, 503, headers);
    }

    let target;
    try {
      target = new URL(env.ORIGIN_URL);
      const local = target.hostname === 'localhost' || target.hostname === '127.0.0.1';
      if (target.protocol !== 'https:' && !(local && target.protocol === 'http:')) throw new Error('Bad origin URL');
    } catch (e) {
      return json({ error: 'relay_not_configured', message: 'The TickMC relay origin URL is missing or invalid.' }, 503, headers);
    }
    target.search = url.search;

    const upstreamHeaders = new Headers();
    for (const name of REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value !== null) upstreamHeaders.set(name, value);
    }
    upstreamHeaders.set('Accept', request.headers.get('Accept') || 'application/json');
    upstreamHeaders.set('X-TickMC-Proxy', secret);
    const clientIp = request.headers.get('CF-Connecting-IP');
    if (clientIp) upstreamHeaders.set('X-TickMC-Client-IP', clientIp);

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        method: request.method,
        headers: upstreamHeaders,
        body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
        redirect: 'manual',
        signal: AbortSignal.timeout(15000)
      });
    } catch (e) {
      return json({ error: 'relay_unreachable', message: 'The TickMC service is unreachable right now. Try again in a moment.' }, 502, headers);
    }

    // The API only ever sends JSON or CSV. Anything else is the web host's own page, for example its 404.
    const type = upstream.headers.get('Content-Type') || '';
    if (upstream.status !== 204 && !(upstream.status >= 300 && upstream.status < 400) && !/^(application\/json|text\/csv)/i.test(type)) {
      return json({ error: 'api_missing', message: 'The TickMC service is offline for maintenance. Your data is safe. Try again later.' }, 502, headers);
    }

    const out = new Headers(headers);
    for (const name of RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value !== null) out.set(name, value);
    }
    if (!out.has('Cache-Control')) out.set('Cache-Control', 'no-store');
    const empty = upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
    return new Response(empty ? null : upstream.body, { status: upstream.status, headers: out });
  }
};
