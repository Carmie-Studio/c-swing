// Finds the tour player most like this golfer: body first, then the way they move.

import { PROS } from './pros.js';
import { buildFrom } from './body.js';

const SCALE = {
  build: ['lean', 'medium', 'strong', 'broad'],
  tempo: ['quick', 'medium', 'smooth'],
  turn: ['short', 'medium', 'big'],
  hands: ['low', 'middle', 'high'],
  stance: ['narrow', 'medium', 'wide'],
};
// A phone reads rhythm and stance better than turn, so turn counts little.
const WEIGHT = { height: 0.48, build: 0.22, tempo: 0.13, stance: 0.08, turn: 0.05, hands: 0.04 };

/**
 * The golfer's own style in the same words. Anything this camera angle cannot tell
 * is left out instead of guessed.
 */
export function styleOf(read, { club = 'iron' } = {}) {
  const { events } = read.found, m = read.metrics, out = {};
  const back = events.top - events.start, down = events.impact - events.top;
  if (m.tempo?.sure >= 0.5) {
    // Seconds only mean something in a clip that plays at real speed.
    const real = down > 0.14 && down < 0.42;
    out.tempo = real ? (back < 0.72 ? 'quick' : back > 0.86 ? 'smooth' : 'medium') : (m.tempo.value < 2.7 ? 'quick' : m.tempo.value > 3.3 ? 'smooth' : 'medium');
  }
  if (read.setup.view === 'down_the_line') {
    if (m.shoulderTurn) out.turn = m.shoulderTurn.value < 72 ? 'short' : m.shoulderTurn.value > 92 ? 'big' : 'medium';
    if (m.handsPlane) out.hands = m.handsPlane.value < 36 ? 'low' : m.handsPlane.value > 50 ? 'high' : 'middle';
  } else if (m.stance) {
    const wide = m.stance.value - (club === 'driver' ? 0.15 : 0);
    out.stance = wide < 1.28 ? 'narrow' : wide > 1.62 ? 'wide' : 'medium';
  }
  return out;
}

const gap = (kind, a, b) => Math.abs(SCALE[kind].indexOf(a) - SCALE[kind].indexOf(b)) / (SCALE[kind].length - 1);

/**
 * @param about  { heightCm, weightKg, active, compare: 'men'|'women'|'any', handed }
 * @param style  from styleOf, merged over the golfer's recent swings
 * @param top    id of the fault being worked on, or null
 */
export function matchPro(about, style, top = null) {
  const mine = { ...style, build: about.weightKg ? buildFrom(about.heightCm, about.weightKg, about.active) : undefined };
  const pool = PROS.filter((p) => !about.compare || about.compare === 'any' || p.tour === about.compare);

  const ranked = pool.map((pro) => {
    // Published heights are good to about 3 cm, so a smaller gap means the same height.
    let far = WEIGHT.height * Math.min(1.6, Math.max(0, Math.abs(pro.cm - about.heightCm) - 3) / 12), sum = WEIGHT.height;
    const alike = [];
    for (const kind of Object.keys(SCALE)) {
      if (!mine[kind]) continue;
      sum += WEIGHT[kind];
      const g = pro[kind] ? gap(kind, mine[kind], pro[kind]) : 0.5; // unknown is neither for nor against
      far += WEIGHT[kind] * g;
      if (pro[kind] && g === 0) alike.push(kind);
    }
    let distance = far / sum - (pro.plays === about.handed ? 0.03 : 0); // same hand breaks a tie
    if (top && pro.good.includes(top)) distance -= 0.1;
    if (top && pro.not.includes(top)) distance += 0.25;
    return { pro, distance, alike, body: mine.build && pro.build ? gap('build', mine.build, pro.build) : null, example: Boolean(top && pro.good.includes(top)) };
  }).sort((a, b) => a.distance - b.distance || a.pro.name.localeCompare(b.pro.name));

  const best = ranked[0], off = best.pro.cm - about.heightCm;
  return {
    ...best,
    mine,
    close: Math.abs(off) <= 6,
    off,
    mirrored: Boolean(about.handed && best.pro.plays !== about.handed),
    others: ranked.slice(1, 3).map((r) => r.pro),
  };
}

export const STYLE_WORDS = {
  build: { lean: 'Lean', medium: 'Medium', strong: 'Strong', broad: 'Broad' },
  tempo: { quick: 'Quick', medium: 'Medium', smooth: 'Smooth' },
  turn: { short: 'Compact', medium: 'Medium', big: 'Full' },
  hands: { low: 'Low', middle: 'Middle', high: 'High' },
  stance: { narrow: 'Narrow', medium: 'Shoulder width', wide: 'Wide' },
};
