'use strict';
// A small canvas line chart. points: [[unixSeconds, value], ...]; a hole longer than gap breaks the line.
// Hover, touch, or focus and use the arrow keys to read exact values.
function drawChart(canvas, points, opt) {
  canvas.hover = null;
  const paint = () => paintChart(canvas, points, opt);
  const show = (i) => { canvas.hover = i; paint(); };
  canvas.tabIndex = points.length ? 0 : -1;
  canvas.onpointermove = canvas.onpointerdown = (e) => {
    if (!points.length || !canvas.toX) return;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(canvas.toX(p[0]) - e.offsetX) < Math.abs(canvas.toX(points[best][0]) - e.offsetX)) best = i; });
    show(best);
  };
  canvas.onpointerleave = canvas.onblur = () => show(null);
  canvas.onkeydown = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move || !points.length) return;
    e.preventDefault();
    const from = canvas.hover === null ? points.length - 1 : canvas.hover + move;
    show(Math.max(0, Math.min(points.length - 1, from)));
  };
  paint();
}
function paintChart(canvas, points, opt) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight, left = 46, bottom = 20, top = 10, right = 8;
  if (!w) return;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '12px Atkinson, system-ui';
  let max = Math.max(opt.min || 1, ...points.map((p) => p[1])) * 1.1;
  if (opt.max) max = opt.max;
  const step = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const tick = [1, 2, 5, 10].map((m) => m * step).find((s) => max / s <= 5);
  max = Math.ceil(max / tick - 1e-9) * tick;
  const x = (t) => left + (t - opt.from) / Math.max(1, opt.to - opt.from) * (w - left - right);
  const y = (v) => h - bottom - Math.min(v, max) / max * (h - bottom - top);
  canvas.toX = x;
  const when = (t) => new Date(t * 1000).toLocaleString([], opt.to - opt.from <= 86400
    ? { hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric' });
  g.strokeStyle = '#262b33';
  g.fillStyle = '#9aa2ae';
  g.textAlign = 'right';
  for (let v = 0; v <= max + tick / 2; v += tick) {
    g.beginPath(); g.moveTo(left, y(v)); g.lineTo(w - right, y(v)); g.stroke();
    g.fillText(+v.toFixed(2), left - 6, y(v) + 4);
  }
  const labels = w < 420 ? 3 : 5;
  for (let i = 0; i < labels; i++) {
    const t = opt.from + (opt.to - opt.from) * i / (labels - 1);
    g.textAlign = i === 0 ? 'left' : i === labels - 1 ? 'right' : 'center';
    g.fillText(when(t), x(t), h - 5);
  }
  if (opt.limit !== undefined && opt.limit <= max) {
    g.strokeStyle = '#ff5d4d99';
    g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(left, y(opt.limit)); g.lineTo(w - right, y(opt.limit)); g.stroke();
    g.setLineDash([]);
  }
  const broken = (i) => !i || points[i][0] - points[i - 1][0] > opt.gap * 1.5;
  g.strokeStyle = g.fillStyle = '#ffd400';
  g.lineWidth = 2;
  g.beginPath();
  points.forEach((p, i) => { if (broken(i)) g.moveTo(x(p[0]), y(p[1])); else g.lineTo(x(p[0]), y(p[1])); });
  g.stroke();
  points.forEach((p, i) => { // lone points would otherwise be invisible
    if (broken(i) && (i === points.length - 1 || broken(i + 1))) g.fillRect(x(p[0]) - 2, y(p[1]) - 2, 4, 4);
  });
  if (canvas.hover === null || !points[canvas.hover]) return;
  const p = points[canvas.hover], px = x(p[0]), py = y(p[1]);
  const lines = [(+p[1].toFixed(2)).toLocaleString() + ' ' + opt.unit,
    new Date(p[0] * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })];
  g.lineWidth = 1;
  g.strokeStyle = '#9aa2ae';
  g.beginPath(); g.moveTo(px, top); g.lineTo(px, h - bottom); g.stroke();
  g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill();
  const bw = Math.max(...lines.map((l) => g.measureText(l).width)) + 20;
  const bx = px + bw + 12 > w ? px - bw - 10 : px + 10;
  g.fillStyle = '#1d2128f5';
  g.fillRect(bx, top, bw, 42);
  g.strokeRect(bx, top, bw, 42);
  g.textAlign = 'left';
  g.fillStyle = '#eceef1';
  g.fillText(lines[0], bx + 10, top + 17);
  g.fillStyle = '#9aa2ae';
  g.fillText(lines[1], bx + 10, top + 34);
}
