// Finds the swing inside a clip and the four moments that matter:
//   start (club leaves the ball), top, impact, finish.
//
// It only watches the hands. That works from both camera angles, in slow motion,
// and in clips that also contain a practice swing.
//
// A frame is { t, image: 33 points in pixels, world: 33 points in metres }.

import { LM } from './landmarks.js';
import { mid, dist2, smooth, derivative, median, medianFilter } from './geometry.js';

export class SwingNotFound extends Error {
  constructor(reason) { super(reason); this.name = 'SwingNotFound'; this.reason = reason; }
}

/** Hands height is measured from hip level in body sizes. 0.3 is about shoulder height. */
const HIGH = 0.25, LOW = 0.12;

/**
 * The hands as a time series, in units that do not depend on zoom or resolution.
 * `sigma` is the smoothing in seconds (about one frame when left out). `raw` keeps
 * single frame dips: at ten looks a second, impact IS a single frame dip.
 */
export function handTrack(frames, { sigma = 0, raw = false } = {}) {
  const t = frames.map((f) => f.t);
  const size = median(frames.map((f) => {
    const p = f.image, hip = mid(p[LM.leftHip], p[LM.rightHip]);
    return dist2(hip, mid(p[LM.leftShoulder], p[LM.rightShoulder])) + dist2(hip, mid(p[LM.leftAnkle], p[LM.rightAnkle]));
  }));
  const hands = frames.map((f) => {
    const a = f.image[LM.leftWrist], b = f.image[LM.rightWrist];
    const wa = (a.v ?? 1) + 0.05, wb = (b.v ?? 1) + 0.05;
    return { x: (a.x * wa + b.x * wb) / (wa + wb), y: (a.y * wa + b.y * wb) / (wa + wb) };
  });
  const hipY = median(frames.map((f) => mid(f.image[LM.leftHip], f.image[LM.rightHip]).y));
  const step = median(t.slice(1).map((v, i) => v - t[i])) || 1 / 30;
  const calm = (list) => (raw ? list : smooth(t, medianFilter(list), Math.max(step * 0.7, sigma)));
  const x = calm(hands.map((p) => p.x / size)), y = calm(hands.map((p) => p.y / size));
  const h = y.map((v) => hipY / size - v);
  const vx = derivative(t, x), vy = derivative(t, y);
  return { t, x, y, h, speed: vx.map((v, i) => Math.hypot(v, vy[i])), fall: vy, size, step };
}

/**
 * Every full swing in a clip, in order. A swing is the only time the hands go high,
 * drop to hip level in a flash, and go high again. Someone putting a club back in the
 * bag also goes high, low, high, but takes far too long over it.
 */
export function findSwings(track) {
  const { t, h, fall } = track;
  for (const [high, low] of [[HIGH, LOW], [0.12, 0.05]]) {
    const found = [];
    for (let i = 0; i < h.length; i++) {
      if (h[i] < high) continue;
      let a = i; // walk to the end of this high stretch
      while (a + 1 < h.length && h[a + 1] >= high) a++;
      let b = a + 1, lowest = b;
      while (b < h.length && h[b] < high) { if (h[b] < h[lowest]) lowest = b; b++; }
      if (b < h.length && h[lowest] < low) {
        let top = i, finish = b;
        for (let k = i; k <= a; k++) if (h[k] >= h[top]) top = k;
        for (let k = b; k < h.length && h[k] >= high; k++) if (h[k] > h[finish]) finish = k;
        // Look back from the drop for the true top: the last high point before it.
        for (let k = a; k > i && h[k - 1] >= h[k] - 0.01; k--) top = k - 1;
        let drop = 0;
        for (let k = a; k <= lowest; k++) drop = Math.max(drop, fall[k]);
        // Width of the dip times its speed is a distance, so slow motion is fine too.
        if ((t[b] - t[a]) * drop < 2.6) found.push({ top, low: lowest, finish, drop, full: high === HIGH, tTop: t[top], tLow: t[lowest], tFinish: t[finish] });
      }
      i = a;
    }
    // Lowering the club after a practice swing also dips, but slowly.
    const best = Math.max(...found.map((s) => s.drop));
    if (found.length) return found.filter((s) => s.drop > 0.35 * best);
  }
  return [];
}

/**
 * The shot that counts: the fastest swing, or the later one when two are close,
 * because practice swings come first.
 */
export function pickSwing(swings) {
  const best = Math.max(...swings.map((s) => s.drop));
  return swings.filter((s) => s.drop >= 0.8 * best).pop() ?? null;
}

/** The slice of the clip worth a frame by frame look. */
export function swingWindow(track, found) {
  const { t, h, speed } = track;
  const back = Math.max(found.tLow - found.tTop, 1e-3);
  // Walk back from the top to where the hands were low and quiet.
  const quiet = 0.12 * Math.max(...speed.slice(found.top, found.low + 1));
  let i = found.top;
  while (i > 0 && !(h[i] < LOW && speed[i] < quiet)) i--;
  const start = Math.max(t[i], found.tTop - 14 * back);
  const last = t[t.length - 1];
  return {
    from: Math.max(0, start - Math.max(1.4 * back, 0.25)),
    to: Math.min(last, found.tFinish + Math.max(2.2 * back, 0.3)),
    fast: { from: Math.max(0, found.tTop - 0.6 * back), to: Math.min(last, found.tLow + 1.2 * back) },
  };
}

/** Time where the straight line between samples crosses `level`. */
function crossing(t, v, from, to, level) {
  const dir = to > from ? 1 : -1;
  for (let i = from; i !== to; i += dir) {
    const j = i + dir;
    if ((v[i] - level) * (v[j] - level) <= 0 && v[i] !== v[j]) {
      return t[i] + ((level - v[i]) / (v[j] - v[i])) * (t[j] - t[i]);
    }
  }
  return NaN;
}

/** Lowest point of a sampled valley, refined between samples with a parabola. */
function valleyTime(t, v, i) {
  if (i <= 0 || i >= v.length - 1) return t[i];
  const a = v[i - 1], b = v[i], c = v[i + 1], bottom = a - 2 * b + c;
  if (!(bottom > 1e-12)) return t[i];
  const k = Math.max(-0.5, Math.min(0.5, (a - c) / (2 * bottom)));
  return t[i] + k * (k > 0 ? t[i + 1] - t[i] : t[i] - t[i - 1]);
}

/**
 * When the hands really start to go. Measures travel along the takeaway direction, so
 * a forward press or a small waggle does not count. Early travel grows with time
 * squared, so two crossings tell us when it began.
 */
function leaving({ t, x, y }, rest, iQuiet, iRest, iTop) {
  let iAway = iRest;
  while (iAway < iTop && Math.hypot(x[iAway] - rest.x, y[iAway] - rest.y) < 0.16) iAway++;
  const away = { x: x[iAway] - rest.x, y: y[iAway] - rest.y };
  const awayLen = Math.hypot(away.x, away.y) || 1;
  const travel = x.map((v, i) => ((v - rest.x) * away.x + (y[i] - rest.y) * away.y) / awayLen);
  const d1 = 0.014, c4 = crossing(t, travel, iAway, iQuiet, 4 * d1);
  if (!Number.isFinite(c4)) return { start: t[iRest], away };
  let k = iAway;
  while (k > iQuiet && t[k] > c4) k--;
  const c1 = crossing(t, travel, k + 1, iQuiet, d1);
  return { start: Number.isFinite(c1) ? Math.max(2 * c1 - c4, t[iQuiet]) : c4, away };
}

/**
 * Exact moments from the detailed pass.
 * `sideways` is true when the target is left or right in the picture (face on).
 */
export function findEvents(frames, { sideways = true } = {}) {
  if (frames.length < 12) throw new SwingNotFound('too_short');
  // Smooth in proportion to how long this swing takes on screen, so a slow motion
  // clip and a normal one behave the same.
  const span = frames[frames.length - 1].t - frames[0].t;
  let track = handTrack(frames, { sigma: span / 200 });
  let found = pickSwing(findSwings(track));
  if (!found) throw new SwingNotFound('no_swing');
  track = handTrack(frames, { sigma: 0.07 * (found.tLow - found.tTop) });
  found = pickSwing(findSwings(track)) ?? found;
  const { t, x, y, h, speed } = track;
  const notes = [];

  // Top: the middle of the short spell where the hands hardly move. Taking the middle
  // treats a quick change of direction and a deliberate pause fairly.
  let lo = found.top, hi = found.top;
  while (lo > 0 && h[lo - 1] > h[found.top] - 0.12) lo--;
  while (hi < found.low && h[hi + 1] > h[found.top] - 0.12) hi++;
  const peakDown = Math.max(...speed.slice(found.top, found.low + 1));
  let weight = 0, sum = 0;
  for (let k = lo; k <= hi; k++) {
    const w = Math.exp(-((speed[k] / (0.08 * peakDown)) ** 2)) * (t[Math.min(k + 1, t.length - 1)] - t[Math.max(k - 1, 0)]);
    weight += w; sum += w * t[k];
  }
  const top = weight > 1e-9 ? sum / weight : t[found.top];
  let iTop = lo;
  while (iTop < hi && t[iTop + 1] <= top) iTop++;

  // Address: the last quiet moment with the hands low, before the top.
  const quiet = Math.max(0.05 * peakDown, 0.02);
  let iRest = iTop;
  while (iRest > 0 && !(h[iRest] < LOW && speed[iRest] < quiet)) iRest--;
  let clipped = false;
  if (iRest === 0 && !(h[0] < LOW && speed[0] < quiet * 2)) {
    // Never quiet: fall back to the lowest point before the top.
    let k = iTop;
    for (let j = iTop; j >= 0; j--) if (h[j] < h[k]) k = j;
    iRest = k;
    clipped = true;
    notes.push('starts_late');
  }
  let iQuiet = iRest;
  const downTime = Math.max(t[found.low] - t[iTop], 1e-3);
  while (iQuiet > 0 && speed[iQuiet - 1] < quiet * 1.6 && h[iQuiet - 1] < LOW + 0.05 && t[iRest] - t[iQuiet - 1] < 3 * downTime) iQuiet--;
  const rest = { x: median(x.slice(iQuiet, iRest + 1)), y: median(y.slice(iQuiet, iRest + 1)) };

  const { start, away } = leaving(track, rest, iQuiet, iRest, iTop);

  // Impact: the hands are back where they started.
  const back = x.map((v, i) => Math.hypot(v - rest.x, y[i] - rest.y));
  let iHit = found.low;
  let a = found.low, b = found.low;
  while (a > iTop && h[a - 1] < 0.2) a--;
  while (b < h.length - 1 && h[b + 1] < 0.2) b++;
  for (let k = a; k <= b; k++) if (back[k] < back[iHit]) iHit = k;
  let impact = valleyTime(t, back.map((v) => v * v), iHit);
  if (sideways) {
    // Good or bad, most golfers return the hands a touch ahead of where they began.
    const level = rest.x - Math.sign(away.x) * 0.03;
    const c = crossing(t, x, Math.max(a - 1, iTop), Math.min(b + 1, h.length - 1), level);
    if (Number.isFinite(c) && Math.abs(c - impact) < 0.6 * downTime) impact = c;
  }

  // Finish: hands high again and slow, or the highest point if the clip is cut.
  let finish = null;
  if (found.finish > found.low) {
    let k = found.low;
    while (k < h.length - 1 && !(h[k] > 0.2 && speed[k] < 0.14 * peakDown)) k++;
    finish = h[k] > 0.2 && speed[k] < 0.14 * peakDown ? t[k] : t[found.finish];
    if (t[t.length - 1] - finish < 0.12 * (impact - top)) notes.push('ends_early');
  } else notes.push('ends_early');

  if (!(start < top && top < impact)) throw new SwingNotFound('no_swing');
  const framesInDown = t.filter((v) => v > top && v <= impact).length;
  return {
    events: { start, top, impact, finish },
    quiet: { from: t[iQuiet], to: Math.min(t[iRest], start) },
    track,
    rest,
    restHeight: median(h.slice(iQuiet, iRest + 1)),
    clipped,
    partial: !found.full,
    framesInDown,
    notes,
  };
}

/**
 * The golfer marked the moments, because we got them wrong or did not find a swing.
 * Same result as findEvents.
 */
export function eventsByHand(frames, { address, top, impact, finish = null }) {
  if (!(address < top && top < impact)) throw new SwingNotFound('bad_order');
  if (frames.length < 6) throw new SwingNotFound('too_short');
  const down = impact - top, track = handTrack(frames, { sigma: 0.07 * down });
  const { t, x, y } = track;
  let still = t.map((v, i) => i).filter((i) => Math.abs(t[i] - address) <= 0.12 * down);
  if (!still.length) still = [t.reduce((best, v, i) => (Math.abs(v - address) < Math.abs(t[best] - address) ? i : best), 0)];
  const rest = { x: median(still.map((i) => x[i])), y: median(still.map((i) => y[i])) };
  // They mark a still frame. Tempo counts from the moment the hands really leave it.
  const iTop = Math.max(still[still.length - 1] + 1, t.findIndex((v) => v >= top));
  const { start } = leaving(track, rest, still[0], still[still.length - 1], Math.min(iTop, t.length - 1));
  return {
    events: { start: start < top ? start : address, top, impact, finish: finish > impact ? finish : null },
    quiet: { from: t[still[0]], to: t[still[still.length - 1]] },
    track,
    rest,
    clipped: false,
    partial: false,
    framesInDown: t.filter((v) => v > top && v <= impact).length,
    notes: finish > impact ? [] : ['ends_early'],
    byHand: true,
  };
}
