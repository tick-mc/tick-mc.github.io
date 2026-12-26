import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

const SECRET = '0123456789abcdef'.repeat(4);
const env = {
  ORIGIN_URL: 'https://spudmc.com/api/index.php',
  ALLOWED_ORIGINS: 'https://tick-mc.github.io',
  RELAY_SECRET: SECRET
};
const realFetch = globalThis.fetch;
let calls = [];

function upstream(handler) {
  globalThis.fetch = async (url, init) => {
    const call = { url: String(url), init, headers: new Headers(init.headers) };
    calls.push(call);
    return handler(call);
  };
}

test.beforeEach(() => { calls = []; });
test.afterEach(() => { globalThis.fetch = realFetch; });

test('answers browser preflight for the GitHub Pages origin', async () => {
  let called = false;
  upstream(() => { called = true; return new Response('{}'); });
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=live', {
    method: 'OPTIONS',
    headers: { Origin: 'https://tick-mc.github.io', 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'x-token' }
  }), env);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://tick-mc.github.io');
  assert.match(res.headers.get('Access-Control-Allow-Headers'), /X-Token/);
  assert.equal(called, false);
});

test('refuses other browser origins', async () => {
  upstream(() => new Response('{}'));
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=ping', {
    headers: { Origin: 'https://evil.example' }
  }), env);
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, 'origin_not_allowed');
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal(calls.length, 0);
});

test('forwards GET with the relay secret and real visitor IP', async () => {
  upstream(async () => new Response(JSON.stringify({ name: 'Test', online: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  }));
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=live&id=abc', {
    headers: {
      Origin: 'https://tick-mc.github.io',
      'X-Token': 'token-123',
      'X-TickMC-Proxy': 'spoofed',
      'X-TickMC-Client-IP': '198.51.100.1',
      'CF-Connecting-IP': '203.0.113.9',
      'X-Not-Forwarded': 'no'
    }
  }), env);
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.url, 'https://spudmc.com/api/index.php?a=live&id=abc');
  assert.equal(call.init.method, 'GET');
  assert.equal(call.headers.get('X-TickMC-Proxy'), SECRET);
  assert.equal(call.headers.get('X-TickMC-Client-IP'), '203.0.113.9');
  assert.equal(call.headers.get('X-Token'), 'token-123');
  assert.equal(call.headers.get('X-Not-Forwarded'), null);
  assert.equal(call.headers.get('Origin'), null);
  assert.equal(call.init.body, undefined);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://tick-mc.github.io');
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await res.json(), { name: 'Test', online: true });
});

test('forwards POST body, API key and response headers', async () => {
  upstream(async (call) => new Response('{"ok":true,"id":"x"}', {
    status: 201,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': '30' }
  }));
  const body = JSON.stringify({ password: 'secret-password', name: 'My server' });
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': 'a'.repeat(64),
      'CF-Connecting-IP': '203.0.113.10'
    },
    body
  }), env);
  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.init.method, 'POST');
  assert.equal(call.headers.get('X-TickMC-Proxy'), SECRET);
  assert.equal(call.headers.get('X-API-Key'), 'a'.repeat(64));
  assert.equal(call.headers.get('X-TickMC-Client-IP'), '203.0.113.10');
  assert.equal(await new Response(call.init.body).text(), body);
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('Retry-After'), '30');
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
});

test('only exposes /index.php', async () => {
  upstream(() => new Response('{}'));
  for (const path of ['/', '/config.php', '/data/config.php', '/index.php/extra']) {
    const res = await worker.fetch(new Request('https://relay.example' + path), env);
    assert.equal(res.status, 404, path);
  }
  assert.equal(calls.length, 0);
});

test('refuses to run without a valid secret', async () => {
  upstream(() => new Response('{}'));
  for (const secret of ['', 'short', 'A'.repeat(64)]) {
    const res = await worker.fetch(new Request('https://relay.example/index.php?a=ping'), { ...env, RELAY_SECRET: secret });
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error, 'relay_not_configured');
  }
  assert.equal(calls.length, 0);
});

test('returns a clean JSON error when spudmc is unreachable', async () => {
  globalThis.fetch = async () => { throw new Error('connect failed'); };
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=ping', {
    headers: { Origin: 'https://tick-mc.github.io' }
  }), env);
  assert.equal(res.status, 502);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://tick-mc.github.io');
  assert.equal((await res.json()).error, 'relay_unreachable');
});

test('passes an API error through with CORS intact', async () => {
  upstream(async () => new Response(JSON.stringify({ error: 'forbidden', message: 'Enter the password.' }), {
    status: 403,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  }));
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=live&id=x', {
    headers: { Origin: 'https://tick-mc.github.io', 'X-Token': 'bad' }
  }), env);
  assert.equal(res.status, 403);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://tick-mc.github.io');
  assert.equal((await res.json()).error, 'forbidden');
});

test('hides a web page returned by the host when the API is missing', async () => {
  upstream(async () => new Response('<h1>Page not found</h1>', { status: 404, headers: { 'Content-Type': 'text/html' } }));
  const res = await worker.fetch(new Request('https://relay.example/index.php?a=ping', {
    headers: { Origin: 'https://tick-mc.github.io' }
  }), env);
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'api_missing');
});
