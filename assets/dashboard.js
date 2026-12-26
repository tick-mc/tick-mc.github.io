'use strict';
const id = new URLSearchParams(location.search).get('s') || '';
const tokenKey = 'tickmc-token-' + id;
const get = DEMO ? demoApi : api;
let token = store.get(tokenKey), range = '1h', history = null, timers = [];

const CHARTS = [
  ['players', 'Players online', 'players', {}],
  ['tps', 'TPS', 'TPS', { max: 20, limit: 18 }],
  ['mspt', 'MSPT', 'ms', { min: 50, limit: 50 }],
  ['ram', 'RAM used', 'MB', {}],
  ['ping', 'Average ping', 'ms', {}]
];
const fmt = (v, d = 0) => v === null || v === undefined ? '–' : Number(v).toLocaleString(undefined, { maximumFractionDigits: d });
const duration = (s) => s < 120 ? Math.round(s) + ' sec' : s < 7200 ? Math.round(s / 60) + ' min' : s < 172800 ? (s / 3600).toFixed(1) + ' h' : (s / 86400).toFixed(1) + ' days';
function element(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function showLogin(text) {
  timers.forEach(clearInterval);
  timers = [];
  token = null;
  store.del(tokenKey);
  $('dash').hidden = true;
  $('login').hidden = false;
  message($('login-error'), text || '', true);
}
function handle(error) {
  // Only the API itself may say a dashboard is gone; an outage must not sign people out.
  if (error.status === 401) showLogin('Enter the password to continue.');
  else if (error.code === 'not_found') showLogin(error.message);
  else message($('problem'), error.message, true);
}
function card(name, value, level) {
  $('c-' + name).textContent = value;
  $('c-' + name).parentElement.className = 'card' + (level ? ' ' + level : '');
}
async function loadLive() {
  try {
    const d = await get('live', { query: { id }, token });
    message($('problem'), '');
    $('name').textContent = d.name;
    const l = d.last, on = d.online;
    $('state').textContent = !l ? 'Waiting for the first report' : on ? 'Online' : 'Offline';
    $('state').className = !l ? '' : on ? 'on' : 'off';
    $('seen').textContent = l ? 'Last report ' + new Date(l.ts * 1000).toLocaleString() + ' (' + duration(d.age) + ' ago)' : '';
    const ram = l && l.ram_max > 0 ? l.ram_used / l.ram_max * 100 : 0;
    const tpsLevel = !on ? '' : l.tps1 < 15 ? 'alarm' : l.tps1 < 18 ? 'warn' : '';
    const msptLevel = !on ? '' : l.mspt > 50 ? 'alarm' : l.mspt > 40 ? 'warn' : '';
    const ramLevel = !on ? '' : ram > 90 ? 'alarm' : ram > 80 ? 'warn' : '';
    card('players', on ? fmt(l.players) : '–');
    card('tps', on ? Math.min(20, l.tps1).toFixed(1) : '–', tpsLevel);
    card('mspt', on ? l.mspt.toFixed(1) + ' ms' : '–', msptLevel);
    card('ram', on ? Math.round(ram) + '%' : '–', ramLevel);
    card('ping', on ? Math.round(l.ping) + ' ms' : '–', on && l.ping > 200 ? 'warn' : '');
    card('today', fmt(d.peak_today));
    card('all', fmt(d.peak_all));
    const alerts = [];
    if (l && !on) alerts.push(['No report for ' + duration(d.age) + '. The server, plugin or its connection may be down.', 'bad']);
    if (on && tpsLevel) alerts.push(['TPS has dropped to ' + l.tps1.toFixed(1) + '. The server is lagging.', 'bad']);
    if (on && l.mspt > 50) alerts.push(['MSPT is ' + l.mspt.toFixed(1) + ' ms. Ticks are taking longer than the 50 ms budget.', 'bad']);
    if (on && ramLevel === 'alarm') alerts.push(['RAM usage is unusually high (' + Math.round(ram) + '%).', 'bad']);
    if (on && l.ping > 200) alerts.push(['Average player ping is over 200 ms.', '']);
    $('alerts').replaceChildren(...alerts.map(([t, c]) => element('div', 'msg ' + c, t)));
    const hours = Array(24).fill(0), shift = Math.round(-new Date().getTimezoneOffset() / 60);
    d.hours_utc.forEach((h) => { hours[(h.h + shift + 24) % 24] = Number(h.p); });
    const top = Math.max(1, ...hours);
    $('hours').replaceChildren(...hours.map((v, i) => {
      const bar = element('i');
      bar.style.height = v / top * 100 + '%';
      bar.title = i + ':00, ' + v + ' players on average';
      return bar;
    }));
    document.title = (on ? '(' + l.players + ') ' : '') + d.name + ' – TickMC';
  } catch (e) { handle(e); }
}
function render() {
  if (!history) return;
  const d = history, s = d.summary;
  $('empty').hidden = d.series.length > 0;
  CHARTS.forEach(([key, , unit, opt]) => {
    drawChart($('chart-' + key), d.series.map((p) => [p.t, Number(p[key])]), { ...opt, unit, from: d.since, to: d.now, gap: d.gap });
    $('sum-' + key).textContent = s.samples > 0
      ? 'avg ' + fmt(s[key + '_avg'], 1) + ' · min ' + fmt(s[key + '_min'], 1) + ' · max ' + fmt(s[key + '_max'], 1) : '';
  });
  card('uptime', d.uptime === null ? '–' : d.uptime + '%');
  $('uptime-range').textContent = 'selected range';
  const rows = d.outages.slice(-20).reverse().map((o) => element('div', 's',
    new Date(o.from * 1000).toLocaleString() + ' · ' + duration(o.seconds) + (o.ongoing ? ' (ongoing)' : '')));
  $('outages').replaceChildren(...(rows.length ? rows : [element('div', 's', 'No downtime recorded in this range.')]));
}
function health(d) {
  const n = d.series.length, good = d.series.filter((p) => Number(p.mspt_high) <= 50 && Number(p.tps_low) >= 18).length;
  $('health').textContent = n ? 'Health: ' + Math.round(good / n * 100) + '%' : 'Health: no data';
  $('health-note').textContent = n ? (n - good) + ' of ' + n + ' time slots had TPS under 18 or a tick over 50 ms.' : '';
}
function usage(d) {
  const rows = d.plugins.map((p) => {
    const row = element('tr'), cell = element('td'), bar = element('i', 'meter');
    bar.style.width = Math.min(100, p.avg) + '%';
    cell.append(element('span', '', fmt(p.avg, 2) + '%'), bar);
    row.append(element('td', '', p.name), cell, element('td', '', fmt(p.peak, 1) + '%'));
    return row;
  });
  if (!rows.length) {
    const row = element('tr'), cell = element('td', 's', 'No plugin data yet. Check that plugin-usage is on in config.yml and wait a minute.');
    cell.colSpan = 3;
    row.append(cell);
    rows.push(row);
  }
  $('plugins').replaceChildren(...rows);
}
// Least-squares line of tick time against players; the 90th percentile miss is kept as a safety margin.
function capacity(series) {
  const pts = series.map((p) => [Number(p.players), Number(p.mspt)]).filter((p) => p[0] >= 1 && p[1] > 0);
  const xs = pts.map((p) => p[0]), low = Math.min(...xs), top = Math.max(...xs);
  if (pts.length < 20 || top - low < 5) return 'Not enough data yet. This needs about 10 hours with players online, with the count varying by at least 5.';
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const mx = mean(xs), my = mean(pts.map((p) => p[1]));
  const slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (slope <= 0.01) return 'Your tick time does not clearly rise with players yet (up to ' + Math.round(top) + ' online), so no limit can be estimated.';
  const miss = pts.map((p) => p[1] - (my + slope * (p[0] - mx))).sort((a, b) => a - b);
  const margin = Math.max(0, miss[Math.floor(miss.length * 0.9)]);
  const at = (ms) => Math.max(0, Math.floor(mx + (ms - margin - my) / slope));
  if (at(40) > top * 2) return 'At least ' + Math.round(top * 2) + ' players should run well. That is twice your observed peak, too far to estimate beyond.';
  if (at(40) < 1) return 'Your tick time is already high with few players. Check the plugin list below before adding more.';
  return 'Runs well up to about ' + at(40) + ' players. Expect lag past about ' + at(50) + '. Based on up to ' + Math.round(top) + ' players observed.';
}
async function loadStats() {
  const wanted = range;
  try {
    const d = await get('stats', { query: { id, range: wanted }, token });
    if (wanted !== range) return;
    history = d;
    render();
    health(d);
  } catch (e) { handle(e); }
  try {
    const p = await get('plugins', { query: { id, range: wanted }, token });
    if (wanted === range) usage(p);
  } catch (e) { if (e.status !== 404) handle(e); }
}
function start() {
  $('login').hidden = true;
  $('dash').hidden = false;
  loadLive();
  loadStats();
  timers.forEach(clearInterval);
  timers = [setInterval(() => { if (!document.hidden) loadLive(); }, 10000), setInterval(() => { if (!document.hidden) loadStats(); }, 60000)];
}

CHARTS.forEach(([key, title]) => {
  const box = element('article', 'card');
  const canvas = element('canvas');
  canvas.id = 'chart-' + key;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', title + ' over time');
  const sum = element('div', 's');
  sum.id = 'sum-' + key;
  box.append(element('h3', '', title), sum, canvas);
  $('charts').append(box);
});
document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
  range = b.dataset.range;
  document.querySelectorAll('[data-range]').forEach((o) => { o.classList.toggle('active', o === b); o.setAttribute('aria-pressed', o === b); });
  loadStats();
}));
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const d = await api('login', { body: { id, password: $('password').value } });
    token = d.token;
    store.set(tokenKey, token);
    $('password').value = '';
    start();
  } catch (err) { message($('login-error'), err.message, true); }
});
$('copy').addEventListener('click', async () => {
  const top = [...$('plugins').rows].slice(0, 5).map((r) => [...r.cells].map((c) => c.textContent).join('  '));
  const text = [$('name').textContent + ' (' + range + ')', $('health').textContent, $('health-note').textContent, ...top].join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch (e) { $('copy').textContent = 'Copy failed'; }
  setTimeout(() => { $('copy').textContent = 'Copy report'; }, 2000);
});
$('capacity').addEventListener('click', async () => {
  $('capacity-result').textContent = 'Checking your history…';
  try {
    const d = await get('stats', { query: { id, range: '7d' }, token });
    $('capacity-result').textContent = capacity(d.series);
  } catch (e) { $('capacity-result').textContent = ''; handle(e); }
});
$('logout').addEventListener('click', () => {
  api('logout', { token, body: {} }).catch(() => { /* the local copy is removed either way */ });
  showLogin();
});
$('export').addEventListener('click', async () => {
  try {
    const blob = await (await request('export', { query: { id, range }, token })).blob();
    const a = element('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tickmc-' + range + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) { handle(e); }
});
window.addEventListener('resize', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (token || DEMO)) { loadLive(); loadStats(); } });

if (DEMO) {
  $('demo-note').hidden = false;
  $('logout').hidden = $('export').hidden = true;
  start();
} else if (!/^[0-9a-f]{32}$/.test(id)) {
  $('login-form').hidden = true;
  $('login').hidden = false;
  message($('login-error'), 'This link is incomplete. Copy the whole dashboard link from your server console, or type /tickmc.', true);
} else if (token) start();
else $('login').hidden = false;
