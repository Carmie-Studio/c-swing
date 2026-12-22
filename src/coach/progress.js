// Did it really change, or was it just a different swing? Every number has a normal
// wobble from swing to swing and from the camera. Only a change bigger than that counts.

import { METRICS, bandOf, strayOf } from './metrics.js';

const middle = (list) => { const s = [...list].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/**
 * When the practice really began: with the first session. Until one is logged, swings of
 * the same day still count as "before", so filming two more to be sure is not a verdict.
 */
export const beganAt = (focus) => focus.done?.[0]?.at ?? focus.since + 12 * 36e5;

/** Swings that can be compared: same camera view, same kind of club, same number read. */
export const alike = (swings, { view, club, metric }) => swings
  .filter((s) => s.view === view && s.club === club && s.metrics[metric])
  .sort((a, b) => a.at - b.at);

/** How far apart the latest swings are. In one study steadier golfers scored better, whatever their style. */
export function steadiness(points, metric) {
  const last = points.slice(-5).map((p) => p.value);
  if (last.length < 3) return null;
  const spread = Math.max(...last) - Math.min(...last);
  return { spread, of: last.length, steady: spread <= 2.5 * METRICS[metric].wobble };
}

/**
 * @param focus   { metric, view, club, since, done }, see beganAt
 * @param swings  saved swings { at, view, club, metrics }
 */
export function progressOf(focus, swings, body = {}) {
  const list = alike(swings, focus), band = bandOf(focus.metric, { ...focus, body });
  const points = list.map((s) => ({ id: s.id, at: s.at, value: s.metrics[focus.metric].value, good: strayOf(s.metrics[focus.metric].value, band) === 0 }));
  const began = beganAt(focus), before = points.filter((p) => p.at <= began).slice(-3), after = points.filter((p) => p.at > began);
  let streak = 0;
  for (let i = after.length - 1; i >= 0 && after[i].good; i--) streak++;
  // The swing it all began with may have been deleted. Three good ones still count.
  const start = before.length ? middle(before.map((p) => p.value)) : null;
  if (!after.length || (start === null && streak < 3)) return { points, after, band, began, state: 'waiting', streak, before: start, now: null };

  const was = start ?? after[0].value, now = middle(after.slice(-3).map((p) => p.value));
  const moved = Math.abs(now - was) > METRICS[focus.metric].wobble;
  const off = Math.abs(strayOf(now, band)), closer = off === 0 || off < Math.abs(strayOf(was, band));
  const state = streak >= 3 ? 'fixed' : !moved ? 'same' : closer ? 'better' : 'worse';
  return { points, after, band, began, before: was, now, streak, state };
}
