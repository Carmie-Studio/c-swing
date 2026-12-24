// The tools behind the drawings. First points in space (metres, y up), then flat shapes in the
// picture. Everything is one plain color: no gradients and no blur.

export const mix = (a, b, k) => a + (b - a) * k;
/** 0 below a, 1 above b, and a soft way between them. */
export const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------- points in space

export const V = (x, y, z) => ({ x, y, z });
export const add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
export const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
export const mul = (a, k) => V(a.x * k, a.y * k, a.z * k);
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const len = (a) => Math.hypot(a.x, a.y, a.z);
export const unit = (a) => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, k) => V(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k));
/** Turns v around the axis n, which has length 1, by an angle in radians. */
export const turn = (v, n, a) => add(add(mul(v, Math.cos(a)), cross(n, v), Math.sin(a)), n, dot(n, v) * (1 - Math.cos(a)));

/**
 * How a camera sees things.
 * @returns see(q) the point in the picture, m(q, metres) a length there in pixels, u one metre in
 *          pixels at the golfer, to the direction from the golfer to the camera
 */
export function lens(cam) {
  const see = (q) => cam.project(q), near = see(V(0, 0.9, 0)).depth, u = Math.abs(see(V(0, 1, 0)).y - see(V(0, 0, 0)).y);
  const away = (x, y, z) => -cam.toCameraAxes(V(x, y, z)).z;
  return { see, u, m: (q, metres) => (metres * u * near) / (see(q).depth || near), to: unit(V(away(1, 0, 0), away(0, 1, 0), away(0, 0, 1))) };
}

// ---------------------------------------------------------------- shapes in the picture, as lists of [x, y]

/** The outline around some circles { x, y, r }: a body like shape from any side. A point is a circle without size. */
export function hull(circles, steps = 32) {
  const pts = [];
  for (const { x, y, r = 0 } of circles) {
    if (!r) { pts.push([x, y]); continue; }
    for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const bend = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const p of list) { while (h.length > 1 && bend(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }
    h.pop();
    return h;
  };
  return [...half(pts), ...half(pts.reverse())];
}

/** Everything on one side of a line: through p, on the side the direction (nx, ny) points to. */
export function halfPlane(p, nx, ny, far = 4000) {
  const l = Math.hypot(nx, ny) || 1, x = (nx / l) * far, y = (ny / l) * far;
  return [[p.x - y, p.y + x], [p.x + y, p.y - x], [p.x + y + x, p.y - x + y], [p.x - y + x, p.y + x + y]];
}

/** The same shape, always running the same way round, so shapes that overlap add up. */
const oneWay = (shape) => (shape.reduce((sum, [x, y], i) => { const [p, q] = shape[(i + 1) % shape.length]; return sum + x * q - p * y; }, 0) < 0 ? [...shape].reverse() : shape);

function trace(ctx, shapes) {
  ctx.beginPath();
  for (const shape of shapes) { shape.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
}
/** Fills shapes as one, without a seam where they meet. */
export function fill(ctx, color, ...shapes) {
  ctx.fillStyle = color;
  trace(ctx, shapes.map(oneWay));
  ctx.fill();
}
export function outline(ctx, color, width, ...shapes) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
  trace(ctx, shapes);
  ctx.stroke();
}
export function disc(ctx, color, { x, y }, r) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, Math.abs(r), 0, 7); ctx.fill();
}
/** Paints only inside the shapes. */
export function inside(ctx, shapes, paint) {
  ctx.save();
  trace(ctx, shapes.map(oneWay)); ctx.clip();
  paint();
  ctx.restore();
}

/** A soft line through points, as many small steps. */
function soften(p, step = 3) {
  const out = [], at = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(3, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / step));
    const way = (k, t) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    for (let j = 0; j < n; j++) out.push({ x: way('x', j / n), y: way('y', j / n) });
  }
  return [...out, p[p.length - 1]];
}

/**
 * One pull of a brush along points { x, y }.
 * @param width  in pixels, or a function of the way done (0 to 1)
 * @param soft   true for a curve through the points, false for straight pieces
 * @param round  false to leave the two ends without a round cap
 */
export function brush(ctx, color, points, width, { soft = true, round = true } = {}) {
  const p = soft ? soften(points) : points, w = typeof width === 'function' ? width : () => width, way = [0];
  for (let i = 1; i < p.length; i++) way.push(way[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y));
  const long = way[way.length - 1] || 1, left = [], right = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, h = w(way[i] / long) / 2;
    left.push([q.x - (dy / l) * h, q.y + (dx / l) * h]); right.push([q.x + (dy / l) * h, q.y - (dx / l) * h]);
  });
  ctx.fillStyle = color;
  trace(ctx, [[...left, ...right.reverse()]]); ctx.fill();
  // Discs along the way close the gaps in tight bends.
  ctx.beginPath();
  p.forEach((q, i) => { if (!round && (i === 0 || i === p.length - 1)) return; const h = w(way[i] / long) / 2; ctx.moveTo(q.x + h, q.y); ctx.arc(q.x, q.y, h, 0, 7); });
  ctx.fill();
}
