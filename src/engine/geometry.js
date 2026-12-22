// Small math helpers shared by the whole engine. No dependencies.
//
// Points are plain objects { x, y, z, v }.
//   image points: pixels, y grows DOWN, v is the visibility from the pose model
//   world points: metres, y grows DOWN, z grows AWAY from the camera

export const DEG = 180 / Math.PI;
export const RAD = Math.PI / 180;

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function mid(a, b) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: ((a.z ?? 0) + (b.z ?? 0)) / 2,
    v: Math.min(a.v ?? 1, b.v ?? 1),
  };
}

export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

/** Inside angle at joint b, in degrees. 180 is a straight limb. */
export function jointAngle(a, b, c, use3d = false) {
  const ux = a.x - b.x, uy = a.y - b.y, uz = use3d ? a.z - b.z : 0;
  const wx = c.x - b.x, wy = c.y - b.y, wz = use3d ? c.z - b.z : 0;
  const lu = Math.hypot(ux, uy, uz), lw = Math.hypot(wx, wy, wz);
  if (lu === 0 || lw === 0) return NaN;
  return Math.acos(clamp((ux * wx + uy * wy + uz * wz) / (lu * lw), -1, 1)) * DEG;
}

/**
 * Lean of the line from `low` to `high` against the vertical, in degrees.
 * Positive leans toward +x of the image. Multiply by a direction sign to get
 * "toward the target" or "toward the ball".
 */
export function leanFromVertical(low, high) {
  return Math.atan2(high.x - low.x, low.y - high.y) * DEG;
}

/** Shortest signed difference between two angles in degrees. */
export function angleDiff(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function mean(values) {
  const v = values.filter(Number.isFinite);
  return v.length ? v.reduce((s, n) => s + n, 0) / v.length : NaN;
}

/** Median of points, component by component. */
export function medianPoint(points) {
  return {
    x: median(points.map((p) => p.x)),
    y: median(points.map((p) => p.y)),
    z: median(points.map((p) => p.z ?? 0)),
    v: median(points.map((p) => p.v ?? 1)),
  };
}

/** Removes single frame spikes. Works on any evenly or unevenly sampled series. */
export function medianFilter(values, radius = 1) {
  return values.map((_, i) => median(values.slice(Math.max(0, i - radius), i + radius + 1)));
}

/**
 * Best estimate of a noisy series at time t: a straight line fitted to the samples
 * around t with a Gaussian window. `weights` lets us trust well seen points more.
 */
export function estimateAt(times, values, t, sigma, weights) {
  let sw = 0, st = 0, sv = 0, stt = 0, stv = 0;
  for (let j = lowerBound(times, t - 3 * sigma); j < times.length && times[j] <= t + 3 * sigma; j++) {
    if (!Number.isFinite(values[j])) continue;
    const dt = times[j] - t;
    const w = Math.exp(-(dt * dt) / (2 * sigma * sigma)) * (weights ? weights[j] : 1);
    sw += w; st += w * dt; sv += w * values[j]; stt += w * dt * dt; stv += w * dt * values[j];
  }
  if (!(sw > 1e-9)) return sampleAt(times, values, t);
  const det = sw * stt - st * st;
  return Math.abs(det) < 1e-14 * Math.max(1, sw * sw) ? sv / sw : (stt * sv - st * stv) / det;
}

function lowerBound(times, t) {
  let lo = 0, hi = times.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (times[m] < t) lo = m + 1; else hi = m; }
  return lo;
}

/** Zero lag smoothing of a whole series, fine with uneven sampling. */
export function smooth(times, values, sigma, weights) {
  if (!(sigma > 0)) return values.slice();
  return times.map((t) => estimateAt(times, values, t, sigma, weights));
}

/** Rate of change per second, central difference on uneven samples. */
export function derivative(times, values) {
  const n = values.length;
  return values.map((_, i) => {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const dt = times[b] - times[a];
    return dt > 0 ? (values[b] - values[a]) / dt : 0;
  });
}

/** Value of a sampled series at time t, straight line between samples. */
export function sampleAt(times, values, t) {
  const n = times.length;
  if (!n) return NaN;
  if (t <= times[0]) return values[0];
  if (t >= times[n - 1]) return values[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (times[m] <= t) lo = m; else hi = m;
  }
  const k = (t - times[lo]) / (times[hi] - times[lo]);
  return values[lo] + (values[hi] - values[lo]) * k;
}
