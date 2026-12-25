'use strict';
const id = new URLSearchParams(location.search).get('s') || '';
const tokenKey = 'tickmc-token-' + id;
let token = store.get(tokenKey), range = '1h', history = null, timers = [];

const CHARTS = [
  ['players', 'Players online', 'players', {}],
  ['tps', 'TPS', 'TPS', { min: 20, limit: 18 }],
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
  if (error.status === 401) showLogin('Enter the password to continue.');
  else if (error.status === 404) showLogin(error.message);
  else message($('problem'), error.message, true);
}
function card(name, value, level) {
  $('c-' + name).textContent = value;
  $('c-' + name).parentElement.className = 'card' + (level ? ' ' + level : '');
}
async function loadLive() {
  try {
    const d = await api('live', { query: { id }, token });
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
async function loadStats() {
  const wanted = range;
  try {
    const d = await api('stats', { query: { id, range: wanted }, token });
    if (wanted !== range) return;
    history = d;
    render();
  } catch (e) { handle(e); }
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
$('logout').addEventListener('click', () => showLogin());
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
document.addEventListener('visibilitychange', () => { if (!document.hidden && token) { loadLive(); loadStats(); } });

if (!/^[0-9a-f]{32}$/.test(id)) {
  $('login-form').hidden = true;
  $('login').hidden = false;
  message($('login-error'), 'This link is incomplete. Copy the whole dashboard link from your server console, or type /tickmc.', true);
} else if (token) start();
else $('login').hidden = false;
