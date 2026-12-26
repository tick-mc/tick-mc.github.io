'use strict';
// Made-up numbers for dashboard.html?s=demo, so visitors can look around without a server.
const DEMO = new URLSearchParams(location.search).get('s') === 'demo';
const demoApi = (() => {
  const RANGES = { '1h': [3600, 30], '24h': [86400, 300], '7d': [604800, 1800], '30d': [2592000, 7200], '150d': [12960000, 36000] };
  const noise = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const DOWN = [[30 * 3600, 26 * 60], [9 * 86400, 12 * 60], [41 * 86400, 95 * 60], [103 * 86400, 40 * 60]]; // seconds ago, length
  const start = Math.floor(Date.now() / 1000);
  function at(t) {
    const hour = (t / 3600 - new Date().getTimezoneOffset() / 60) % 24;
    const day = 0.5 + 0.5 * Math.cos((hour - 20) / 24 * 2 * Math.PI);
    const n = noise(Math.floor(t / 30));
    const players = Math.round(5 + 48 * day * (0.85 + 0.15 * noise(Math.floor(t / 86400))) + 4 * n);
    const mspt = 11 + players * 0.52 + 5 * noise(Math.floor(t / 30) + 7);
    const spike = noise(Math.floor(t / 1800) + 3) > 0.985 ? 22 : 0;
    const high = mspt + 4 + spike;
    return { players, mspt, mspt_high: high, tps: Math.min(20, 1000 / Math.max(50, high)), ram: 2600 + players * 55 + 500 * n, ping: 48 + 14 * n };
  }
  const isDown = (t) => DOWN.some(([ago, len]) => t >= start - ago && t < start - ago + len);
  function stats(range) {
    const [seconds, bucket] = RANGES[range], now = Math.floor(Date.now() / 1000), since = now - seconds, series = [];
    for (let t = Math.ceil(since / bucket) * bucket; t <= now; t += bucket) {
      if (isDown(t)) continue;
      const v = at(t);
      series.push({ t, ...v, tps_low: v.tps, ram_limit: 8192 });
    }
    const summary = { samples: series.length };
    ['players', 'tps', 'mspt', 'ram', 'ping'].forEach((k) => {
      const all = series.map((p) => p[k]);
      summary[k + '_avg'] = all.reduce((a, b) => a + b, 0) / all.length;
      summary[k + '_min'] = Math.min(...all);
      summary[k + '_max'] = Math.max(...all);
    });
    const outages = DOWN.filter(([ago]) => ago < seconds).map(([ago, len]) => ({ from: start - ago, seconds: len, ongoing: false })).reverse();
    const down = outages.reduce((a, o) => a + o.seconds, 0);
    return { range, since, now, bucket, gap: Math.max(150, bucket), summary, series, outages, uptime: Math.round((1 - down / seconds) * 1e4) / 100 };
  }
  function live() {
    const now = Math.floor(Date.now() / 1000), v = at(now), hours = [];
    for (let h = 0; h < 24; h++) hours.push({ h, p: at(Math.floor(now / 86400) * 86400 + h * 3600).players });
    return { name: 'Demo server', online: true, age: now % 30, interval: 30, peak_today: 55, peak_all: 61, hours_utc: hours,
      last: { ts: now - now % 30, players: v.players, tps1: v.tps, mspt: v.mspt, ram_used: v.ram, ram_max: 8192, ping: v.ping } };
  }
  const plugins = [['Server (not a plugin)', 31.4, 58.2], ['ExampleMobs', 6.8, 21.5], ['ExampleShops', 3.1, 9.7], ['ExampleClaims', 1.9, 6.2],
    ['ExampleChat', 0.7, 2.4], ['TickMC', 0.1, 0.3]].map(([name, avg, peak]) => ({ name, avg, peak }));
  return async (action, { query = {} } = {}) => action === 'live' ? live() : action === 'plugins' ? { plugins } : stats(query.range);
})();
