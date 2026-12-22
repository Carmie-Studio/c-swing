// Draws on top of the golfer's picture: what we saw, where it should be, body lines.
// The same painter serves the first page, the report, the small pictures and the file
// you save, so they always agree.

import { BONES } from '../engine/landmarks.js';

export const ROLE = {
  bad: { color: '#ff6a1a', width: 4 },
  fine: { color: '#6fe0a0', width: 4 }, // the same line, once the number is inside the range
  goal: { color: '#8fe3ff', width: 3.2, dash: [10, 8] },
  ref: { color: '#ffffff', width: 2.6 },
};
const HALO = 'rgba(8, 24, 17, .55)';

/** The part of the picture that shows the golfer and the club. */
export function cropFor(frames, { width, height }) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of frames) for (const p of f.image) {
    if (!p || p.v < 0.3) continue;
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const tall = y1 - y0;
  if (!(tall > 0)) return { x: 0, y: 0, w: width, h: height };
  const top = Math.max(0, y0 - 0.16 * tall), bottom = Math.min(height, y1 + 0.14 * tall);
  // Between a tall and a square picture, whatever the phone was held like.
  const half = Math.min(Math.max((x1 - x0) / 2 + 0.2 * tall, 0.34 * (bottom - top)), 0.5 * (bottom - top));
  const mid = Math.min(Math.max((x0 + x1) / 2, Math.min(half, width / 2)), Math.max(width - half, width / 2));
  const left = Math.max(0, mid - half), right = Math.min(width, mid + half);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Points the context at picture coordinates, so shapes can use the numbers they have. */
export function aim(ctx, box, scale) {
  ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
}

/**
 * @param marks  { shapes, tag } from marksFor, plus `fine: true` when the number is in range
 * @param k      screen pixels for one picture pixel, so lines keep their thickness
 * @param box    visible part of the picture, keeps the label inside
 */
export function paintMarks(ctx, { shapes, tag, fine = false }, { k, box, share = 1 }) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha *= share;
  const order = [...shapes].sort((a, b) => (a.role === 'bad') - (b.role === 'bad'));
  for (const halo of [true, false]) for (const s of order) {
    const { color, width, dash } = ROLE[fine && s.role === 'bad' ? 'fine' : s.role];
    ctx.strokeStyle = ctx.fillStyle = halo ? HALO : color;
    ctx.lineWidth = (width + (halo ? 3 : 0)) / k;
    ctx.setLineDash(dash && s.kind !== 'arrow' ? dash.map((d) => d / k) : []);
    ctx.beginPath();
    if (s.kind === 'ring') ctx.arc(s.at.x, s.at.y, s.r, 0, Math.PI * 2);
    else if (s.kind === 'path') s.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    else { ctx.moveTo(s.from.x, s.from.y); ctx.lineTo(s.to.x, s.to.y); }
    if (s.kind !== 'arrow') { ctx.stroke(); continue; }
    // An arrow is only worth drawing when there is a gap to show.
    const dx = s.to.x - s.from.x, dy = s.to.y - s.from.y, long = Math.hypot(dx, dy);
    if (long * k < 12) continue;
    const head = Math.min(13 / k, long * 0.6), ux = dx / long, uy = dy / long;
    ctx.beginPath();
    ctx.moveTo(s.from.x, s.from.y);
    ctx.lineTo(s.to.x - ux * head * 0.7, s.to.y - uy * head * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.to.x, s.to.y);
    ctx.lineTo(s.to.x - ux * head - uy * head * 0.55, s.to.y - uy * head + ux * head * 0.55);
    ctx.lineTo(s.to.x - ux * head + uy * head * 0.55, s.to.y - uy * head - ux * head * 0.55);
    ctx.closePath();
    if (halo) ctx.stroke(); else ctx.fill();
  }
  ctx.restore();
  if (tag?.text) label(ctx, tag, { k, box, share, color: ROLE[fine ? 'fine' : 'bad'].color });
}

/** The number, next to the thing it measures. */
function label(ctx, { at, text, clear = [at.x, at.x] }, { k, box, share, color }) {
  const size = 15 / k, pad = 8 / k, gap = 16 / k, high = size + pad * 1.5;
  ctx.save();
  ctx.globalAlpha *= share;
  ctx.font = `700 ${size}px Archivo, system-ui, sans-serif`;
  const wide = ctx.measureText(text).width + pad * 2;
  let x = clear[1] + gap;
  if (x + wide > box.x + box.w - pad) x = clear[0] - gap - wide;
  x = Math.min(Math.max(x, box.x + pad), box.x + box.w - wide - pad);
  const y = Math.min(Math.max(at.y - high / 2, box.y + pad), box.y + box.h - high - pad);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, wide, high, 5 / k);
  ctx.fill();
  ctx.fillStyle = '#1b0d04';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + pad, y + high / 2 + size * 0.05);
  ctx.restore();
}

/** Thin lines over the limbs, so you can see what the app sees. */
export function paintBody(ctx, points, k, share = 1) {
  if (!points) return;
  ctx.save();
  ctx.globalAlpha *= share;
  ctx.lineCap = 'round';
  for (const [color, width] of [[HALO, 5], ['#ffffff', 2.2]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width / k;
    ctx.beginPath();
    for (const [a, b] of BONES) {
      const p = points[a], q = points[b];
      if (!p || !q) continue;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
