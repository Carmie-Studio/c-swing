// One number over time, with the fine range behind it. One line, one axis.

import { h, day } from './dom.js';
import { METRICS, show, fine, sidesIn } from '../coach/metrics.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};

/** Round steps for the axis: 1, 2 or 5 times a power of ten. */
function ticks(lo, hi, count = 4) {
  const raw = (hi - lo) / count, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((m) => m * ten).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}

export function trend({ id, points, band, side, since, about }) {
  const { units, handed, view } = about, T = (s) => sidesIn(s, handed), m = METRICS[id];
  const inch = m.unit === 'cm' && units === 'imperial' ? 2.54 : 1;
  const say = (v) => T(show(id, v, { units, view }));
  const values = points.map((p) => p.value), edge = side > 0 ? band.ok[1] : band.ok[0], reach = Math.abs((side > 0 ? band.far[1] : band.far[0]) - edge);
  const lo = Math.min(...values, edge - (side > 0 ? 0.6 : 0.35) * reach), hi = Math.max(...values, edge + (side > 0 ? 0.35 : 0.6) * reach);
  const pad = 0.06 * (hi - lo), from = lo - pad, to = hi + pad;

  const box = h('div.chart', { role: 'group', 'aria-label': `${T(m.name)} over time` });
  const tip = h('div.tip', { hidden: true });
  const plot = h('div.plot', { tabIndex: 0, role: 'img', 'aria-label': `${points.length} swings. First ${say(values[0])}, latest ${say(values[values.length - 1])}. Fine is ${T(fine(id, band, side, units))}.` });

  function draw() {
    const W = plot.clientWidth, H = 220, L = 40, R = 16, Top = 12, Low = 30;
    if (!W) return;
    const x = (i) => L + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - L - R), y = (v) => Top + ((to - v) / (to - from)) * (H - Top - Low);
    const art = svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const top = Math.max(Top, y(Math.min(band.ok[1], to))), low = Math.min(H - Low, y(Math.max(band.ok[0], from)));
    art.append(svg('rect', { class: 'fine', x: L, y: top, width: W - L - R, height: Math.max(0, low - top) }));
    for (const v of ticks(from / inch, to / inch)) {
      const at = y(v * inch);
      art.append(svg('line', { class: 'grid', x1: L, x2: W - R, y1: at, y2: at }));
      const t = svg('text', { class: 'axis', x: L - 8, y: at + 4, 'text-anchor': 'end' });
      t.textContent = m.unit === 'share' ? `${Math.round(v * 100)}%` : `${Number(v.toFixed(2))}${m.unit === 'deg' ? '°' : ''}`;
      art.append(t);
    }
    const name = svg('text', { class: 'axis', x: L + 8, y: Math.min(low - 8, Math.max(top + 16, Top + 16)) });
    name.textContent = 'Fine range';
    art.append(name);
    const begun = points.findIndex((p) => p.at > since);
    if (begun > 0) {
      const at = (x(begun - 1) + x(begun)) / 2;
      art.append(svg('line', { class: 'begun', x1: at, x2: at, y1: Top, y2: H - Low }));
      const t = svg('text', { class: 'axis', x: at + 6, y: H - Low - 8 });
      t.textContent = 'Practice began';
      if (at < W - 110) art.append(t);
    }
    art.append(svg('polyline', { class: 'way', points: points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ') }));
    points.forEach((p, i) => art.append(svg('circle', { class: p.good ? 'dot in' : 'dot out', cx: x(i), cy: y(p.value), r: 5 })));
    for (const [i, anchor] of points.length > 1 ? [[0, 'start'], [points.length - 1, 'end']] : [[0, 'middle']]) {
      const t = svg('text', { class: 'axis', x: anchor === 'start' ? L : anchor === 'end' ? W - R : x(i), y: H - 8, 'text-anchor': anchor });
      t.textContent = day(points[i].at);
      art.append(t);
    }
    const line = svg('line', { class: 'cross', x1: 0, x2: 0, y1: Top, y2: H - Low, visibility: 'hidden' });
    art.append(line);
    plot.replaceChildren(art, tip);

    let now = -1;
    const pick = (i) => {
      now = Math.min(Math.max(i, 0), points.length - 1);
      const p = points[now], at = x(now);
      line.setAttribute('x1', at); line.setAttribute('x2', at); line.setAttribute('visibility', 'visible');
      tip.replaceChildren(h('strong', say(p.value)), h('span', `${day(p.at)}. ${p.good ? 'Inside the fine range' : 'Outside the fine range'}`));
      tip.hidden = false;
      tip.style.left = `${Math.min(Math.max(at, 90), W - 90)}px`;
      tip.style.top = `${Math.max(y(p.value) - 14, 58)}px`;
    };
    const away = () => { tip.hidden = true; line.setAttribute('visibility', 'hidden'); };
    plot.onpointermove = plot.onpointerdown = (e) => {
      const px = e.clientX - plot.getBoundingClientRect().left;
      pick(points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0));
    };
    plot.onpointerleave = plot.onblur = away;
    plot.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pick(now < 0 ? points.length - 1 : now + (e.key === 'ArrowRight' ? 1 : -1)); } };
  }
  new ResizeObserver(draw).observe(plot);

  box.append(h('p.name', h('strong', T(m.name)), m.unit === 'cm' ? ` in ${units === 'imperial' ? 'inches' : 'centimeters'}` : m.unit === 'deg' ? ' in degrees' : ''), plot,
    h('details', h('summary', 'Show as a table'), h('table', h('thead', h('tr', h('th', 'Date'), h('th', T(m.name)), h('th', 'In range'))), h('tbody', points.map((p) => h('tr', h('td', day(p.at)), h('td', say(p.value)), h('td', p.good ? 'Yes' : 'No')))))));
  return box;
}

