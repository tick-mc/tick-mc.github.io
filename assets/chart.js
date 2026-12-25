'use strict';
// A small canvas line chart. points: [[unixSeconds, value], ...]; a hole longer than gap breaks the line.
function drawChart(canvas, points, opt) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight, left = 46, bottom = 20, top = 8, right = 8;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '12px Atkinson, system-ui';
  const values = points.map((p) => p[1]);
  let max = Math.max(opt.min || 1, ...values) * 1.1;
  const step = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const tick = [1, 2, 5, 10].map((m) => m * step).find((s) => max / s <= 5);
  max = Math.ceil(max / tick) * tick;
  const x = (t) => left + (t - opt.from) / Math.max(1, opt.to - opt.from) * (w - left - right);
  const y = (v) => h - bottom - v / max * (h - bottom - top);
  const when = (t) => new Date(t * 1000).toLocaleString([], opt.to - opt.from <= 86400
    ? { hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric' });
  g.strokeStyle = '#262626';
  g.fillStyle = '#a3a199';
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
    g.strokeStyle = '#ff646488';
    g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(left, y(opt.limit)); g.lineTo(w - right, y(opt.limit)); g.stroke();
    g.setLineDash([]);
  }
  g.strokeStyle = g.fillStyle = '#ffd400';
  g.lineWidth = 2;
  g.beginPath();
  points.forEach((p, i) => {
    if (i && p[0] - points[i - 1][0] <= opt.gap * 1.5) g.lineTo(x(p[0]), y(p[1]));
    else g.moveTo(x(p[0]), y(p[1]));
  });
  g.stroke();
  points.forEach((p, i) => { // lone points would otherwise be invisible
    const alone = (!i || p[0] - points[i - 1][0] > opt.gap * 1.5) && (i === points.length - 1 || points[i + 1][0] - p[0] > opt.gap * 1.5);
    if (alone) g.fillRect(x(p[0]) - 2, y(p[1]) - 2, 4, 4);
  });
  canvas.onpointermove = (e) => {
    if (!points.length) return;
    const at = e.offsetX;
    const near = points.reduce((a, b) => Math.abs(x(b[0]) - at) < Math.abs(x(a[0]) - at) ? b : a);
    canvas.title = new Date(near[0] * 1000).toLocaleString() + ': ' + (+near[1].toFixed(2)) + ' ' + opt.unit;
  };
}
