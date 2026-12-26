// Decides what to fix first.
//
//   P0  fix first   at most one, and only when it is serious
//   P1  fix next    at most two
//   P2  polish      the rest
//
// The order follows what teachers do: setup before motion, the cause before the
// symptom, what explains the ball flight before what only looks odd. See
// docs/how-it-works.md for the reasoning and the test clips.

import { FAULTS, faultById, stageOf } from './faults.js';
import { METRICS, bandOf, strayOf } from './metrics.js';

const FLAG = 0.06, NEXT = 0.13, FIRST = 0.27;

/** How sure we are, in a word the golfer can use. */
export const sureness = (sure) => (sure >= 0.66 ? 'clear' : sure >= 0.42 ? 'likely' : 'maybe');

/** A sore body turns less for a reason, so nobody with a sore back is told to turn more, now or in a running plan. */
const REST = { shortTurn: ['back', 'hip', 'shoulder', 'several'], hipsStuck: ['back', 'hip', 'shoulder', 'several'], legSits: ['back', 'hip', 'several'] };
export const mustRest = (faultId, { sore } = {}) => REST[faultId]?.includes(sore) ?? false;

/** Every fault that shows in this swing, unranked. */
export function spot(read, { club = 'iron', body = {} } = {}) {
  const view = read.setup.view, found = [];
  for (const fault of FAULTS) {
    if ((fault.view !== 'both' && fault.view !== view) || (fault.when && !fault.when(read))) continue;
    let main = null, extra = 0;
    const proof = [], hints = new Set();
    for (const sign of fault.signs) {
      const m = read.metrics[sign.id];
      if (!m) continue;
      const band = bandOf(sign.id, { view, club, body });
      const stray = strayOf(m.value, band) * sign.side;
      // More than halfway to the edge is not a fault, but it does back one up.
      if (m.value * sign.side > 0.6 * Math.abs(band.ok[sign.side > 0 ? 1 : 0])) hints.add(sign.id);
      if (stray <= 0) continue;
      const item = { id: sign.id, side: sign.side, value: m.value, sure: m.sure, stray, band };
      proof.push(item);
      // A soft number that was hard to read is no reason to call anything a fault.
      const weak = METRICS[sign.id].soft && m.sure < 0.42;
      if (sign.lead && !weak && (!main || stray * m.sure > main.stray * main.sure)) main = item;
    }
    if (!main) continue;
    for (const p of proof) if (p !== main) extra += 0.35 * p.stray * p.sure;
    // Two signs that agree make us surer than one.
    const sure = Math.min(1, main.sure + (extra > 0.03 ? 0.08 : 0));
    found.push({ id: fault.id, stray: Math.min(1, main.stray + extra), sure, backed: [...hints].some((h) => h !== main.id), proof: [main, ...proof.filter((p) => p !== main)] });
  }
  return found;
}

/**
 * @param read    from readSwing
 * @param about   { club, miss, body, focus } where focus is the fault being practised
 * @returns list sorted by priority: { id, level, score, stray, sure, how, proof, follows }
 */
export function triage(read, { club = 'iron', miss = null, body = {}, focus = null } = {}) {
  const found = spot(read, { club, body });
  const has = new Set(found.map((f) => f.id));

  // Hips that push in make the body stand up. That is one problem, not two: keep the one
  // that shows more.
  const [hips, tall] = ['earlyExtension', 'posture'].map((id) => found.find((f) => f.id === id));
  if (hips && tall) has.delete(hips.proof[0].stray >= 0.35 * tall.proof[0].stray ? 'posture' : 'earlyExtension');
  for (const id of [...has]) if (mustRest(id, body)) has.delete(id);
  const size = (id) => { const f = found.find((q) => q.id === id); return f.proof[0].stray * f.proof[0].sure * faultById(id).weight; };
  // Too far back or too far forward at the ball: when the hips did their part, it is the chest.
  for (const [whole, chest] of [['hangBack', 'tipBack'], ['lunge', 'onTop']]) if (has.has(whole) && has.has(chest)) has.delete(found.find((f) => f.id === whole).proof.some((p) => p.id === 'shift') && size(whole) >= 0.5 * size(chest) ? chest : whole);
  // One move seen twice: a slide and the knee that goes with it, stuck hips and hips that swing in. Keep the first, unless the other one shows far more.
  for (const [a, b, least = 0.5] of [['hipsInTop', 'hipsStuck', 0.15], ['tipIn', 'hipsInTop'], ['sway', 'trailKneeOut'], ['armFold', 'trailArmFold'], ['riseBack', 'postureTop'], ['posture', 'postureTop'], ['lunge', 'legSlide'], ['lunge', 'tipBack'], ['setupTilt', 'tipBack'], ['crowded', 'handsOutside', 0.15], ['finish', 'shortFinish']]) {
    if (has.has(a) && has.has(b)) has.delete(size(a) >= least * size(b) ? b : a);
  }
  let list = found.filter((f) => has.has(f.id)).map((f) => {
    const fault = faultById(f.id);
    let score = f.stray * fault.weight * f.sure;
    if (miss && miss !== 'none') score *= fault.misses.includes(miss) ? 1.3 : 0.95;
    if (body.sore === 'back' && f.id === 'reverseTilt') score *= 1.5;
    if (fault.stage === 'setup') score *= 1.1; // quickest to change
    return { ...f, how: sureness(f.sure), score, follows: null };
  });

  // Give credit to causes and step their symptoms down.
  for (const f of list) {
    const fed = faultById(f.id).feeds.filter((id) => has.has(id));
    for (const id of fed) {
      const symptom = list.find((x) => x.id === id);
      if (symptom.follows || f.score < 0.35 * symptom.score) continue;
      symptom.follows = f.id;
      f.score += 0.15 * symptom.score;
    }
  }
  for (const f of list) {
    if (f.follows) f.score *= 0.65;
    const { most, backed } = faultById(f.id);
    const thin = !f.backed && (backed || METRICS[f.proof[0].id].soft); // one weak witness is not enough
    if (most === 'P1' || thin) f.score = Math.min(f.score, FIRST - 0.005);
    if (most === 'P2') f.score = Math.min(f.score, NEXT - 0.005);
  }

  list = list.filter((f) => f.score >= FLAG)
    .sort((a, b) => b.score - a.score || stageOf(faultById(a.id)) - stageOf(faultById(b.id)));

  // Changing the plan after every clip is why people quit. Keep the fix they are
  // working on in front unless something is clearly worse.
  const working = list.find((f) => f.id === focus);
  if (working && list[0] !== working && list[0].score < 1.5 * working.score) {
    list = [working, ...list.filter((f) => f !== working)];
    working.kept = true;
  }

  let next = 0;
  for (const [i, f] of list.entries()) {
    const needs = faultById(f.id).needsMiss;
    const alone = f.how !== 'maybe' && (!needs || needs === miss);
    if (i === 0 && f.score >= FIRST && alone) f.level = 'P0';
    else if (f.score >= NEXT && next < 2) { f.level = 'P1'; next++; }
    else f.level = 'P2';
  }
  return list;
}

/** What went well: numbers that sit comfortably inside the range and that no fault is about. */
export function strengths(read, { club = 'iron', body = {}, faults = [] } = {}) {
  const view = read.setup.view, named = new Set(faults.flatMap((f) => faultById(f.id).signs.map((s) => s.id)));
  return PRAISE.filter(({ id, best }) => {
    const m = read.metrics[id];
    return m && !named.has(id) && m.sure >= 0.45 && m.value >= best[0] && m.value <= best[1] && strayOf(m.value, bandOf(id, { view, club, body })) === 0;
  }).slice(0, 3).map(({ id, text }) => ({ id, text }));
}

const PRAISE = [
  { id: 'sway', best: [-5, 4], text: 'Your hips turn on the spot going back' },
  { id: 'thrust', best: [-9, 4], text: 'Your hips keep their distance from the ball' },
  { id: 'leanChange', best: [2, 14], text: 'You turn behind the ball at the top' },
  { id: 'shift', best: [6, 18], text: 'You move onto your {lead} side before impact' },
  { id: 'bendLoss', best: [-12, 8], text: 'You keep your posture through the ball' },
  { id: 'tempo', best: [2.6, 4], text: 'Your rhythm is good' },
  { id: 'throughArm', best: [0, 15], text: 'Your arms stay long through the ball' },
  { id: 'headRise', best: [-17, 1], text: 'You stay down through the ball' },
  { id: 'bend', best: [27, 39], text: 'You bend well from the hips at address' },
  { id: 'finishOver', best: [-0.3, 0.2], text: 'You finish on your {lead} foot' },
  { id: 'stance', best: [1.25, 1.65], text: 'Your stance width gives you a good base' },
  { id: 'armHang', best: [-9, 8], text: 'Your arms hang freely at address' },
];

/**
 * Is it a habit or was it one swing? Counts how often a fault shows in the golfer's
 * latest swings from the same angle with the same kind of club.
 */
export function habit(id, swings, { view, club, body }) {
  const recent = swings.filter((s) => s.view === view && s.club === club).slice(-5);
  return { seen: recent.filter((s) => spot(s, { club, body }).some((f) => f.id === id)).length, of: recent.length };
}
