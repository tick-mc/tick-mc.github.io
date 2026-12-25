'use strict';
// Home page demo: each bar is one tick. It is a simulation, not data from a real server.
(() => {
  const canvas = $('ticks'), slider = $('load'), N = 100;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cost = () => 9 + Number(slider.value) * 0.36 + Math.random() * 7 + (Math.random() < 0.02 ? 16 : 0);
  let ticks = Array.from({ length: N }, cost);
  function draw() {
    const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const step = w / N, y = (ms) => h - Math.min(ms, 80) / 80 * h;
    ticks.forEach((ms, i) => {
      g.fillStyle = ms > 50 ? '#ff5d4d' : '#ffd400';
      g.globalAlpha = 0.35 + 0.65 * i / N;
      g.fillRect(i * step + 1, y(ms), Math.max(1, step - 2), h - y(ms));
    });
    g.globalAlpha = 1;
    g.strokeStyle = '#f6f4ea';
    g.setLineDash([6, 5]);
    g.beginPath(); g.moveTo(0, y(50)); g.lineTo(w, y(50)); g.stroke();
    g.fillStyle = '#f6f4ea';
    g.font = '13px Atkinson, sans-serif';
    g.fillText('50 ms: the most a tick can take at 20 TPS', 10, y(50) - 7);
    const mspt = ticks.slice(-40).reduce((a, b) => a + b) / 40;
    const tps = Math.min(20, 1000 / mspt);
    $('demo-mspt').textContent = mspt.toFixed(1);
    $('demo-tps').textContent = tps.toFixed(1);
    $('demo-tps').parentElement.style.color = tps < 19.5 ? '#ff5d4d' : '';
    $('demo-players').textContent = slider.value;
  }
  slider.addEventListener('input', () => {
    if (still) ticks = Array.from({ length: N }, cost);
    draw();
  });
  window.addEventListener('resize', draw);
  if (!still) setInterval(() => {
    if (document.hidden) return;
    ticks.push(cost());
    ticks.shift();
    draw();
  }, 100);
  draw();
})();
