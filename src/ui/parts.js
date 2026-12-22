// Pieces shared by the pages: the level sign, the number next to its range, the one thought
// with the right move, the drill, the body check and the list of all numbers.

import { h } from './dom.js';
import { swingScene } from './scene.js';
import { faultById } from '../coach/faults.js';
import { firstDrill } from '../coach/plan.js';
import { METRICS, bandOf, strayOf, show, fine, sidesIn } from '../coach/metrics.js';
import { sureness } from '../coach/triage.js';
import { ASK_FIRST, CHECKS, adaptationFor, checksFor, exerciseFor } from '../coach/body.js';

export const lower = (s) => s[0].toLowerCase() + s.slice(1);

/** P0, P1 or P2 on a small sign, like the yardage boards on a range. */
export const board = (level) => h('span.board', { className: `board ${level.toLowerCase()}` }, level);

/** Where a number sits compared with the fine range. */
function gauge(value, band) {
  const [a, b] = band.ok, wide = b - a;
  const lo = Math.min(Math.max(a - 0.5 * wide, band.far[0]), value - 0.06 * wide), hi = Math.max(Math.min(b + 0.5 * wide, band.far[1]), value + 0.06 * wide);
  const at = (v) => `${(100 * (v - lo)) / (hi - lo)}%`;
  const range = h('i.range'), mark = h('i', { className: strayOf(value, band) === 0 ? 'mark in' : 'mark out' });
  range.style.left = at(a);
  range.style.width = `${(100 * wide) / (hi - lo)}%`;
  mark.style.left = at(value);
  return h('div.gauge', { 'aria-hidden': 'true' }, range, mark);
}

/** The number behind a finding, next to the range we call fine. */
export function measured(finding, { units, view, handed }) {
  const p = finding.proof[0], T = (s) => sidesIn(s, handed);
  const now = T(show(p.id, p.value, { units, view })), good = T(fine(p.id, p.band, p.side, units));
  return h('div.measured',
    h('p', h('span', T(METRICS[p.id].name)), h('span', `Fine: ${good}`)),
    h('strong', now),
    gauge(p.value, p.band));
}

/** One thought to swing with, next to a drawn golfer who does it right. */
export function cueCard(faultId, { view, handed, club }) {
  const fault = faultById(faultId), angle = fault.view === 'both' ? view : fault.view;
  const scene = swingScene({
    fault: faultId, view: angle, handed, club,
    label: 'A drawn golfer shows the right move',
    // Room for the words on the left, the golfer on the right with the whole club in view.
    place: (W, H) => ({ tall: H * 0.76, x: Math.max(W * 0.72, W - H * 0.52), feet: H * 0.93 }),
  });
  return { el: h('figure.cue', scene.canvas, h('figcaption', h('small', 'Think of this'), h('p', sidesIn(fault.cue, handed))), scene.button), close: scene.close };
}

/** The first drill for this golfer: right level, safe for sore spots, with body advice. Practice starts with the same one. */
export function drill(faultId, { body, handed }) {
  const T = (s) => sidesIn(s, handed), fault = faultById(faultId), d = firstDrill(faultId, body), adapt = adaptationFor(faultId, body);
  return h('section.drill',
    h('small', 'Your drill'),
    h('h2', T(d.name)),
    h('p.dose', T(d.dose), d.needs && `. You need ${T(lower(d.needs))}`),
    h('ol', d.steps.map((s) => h('li', T(s)))),
    adapt && h('p.adapt', T(adapt)),
    h('p.done', h('strong', 'Done when'), ' ', lower(T(d.done ?? fault.done))));
}

/** Two quick self checks and one exercise: is the body holding the swing back? */
export function bodyCheck(faultId, { body, handed }, answer) {
  const T = (s) => sidesIn(s, handed), fault = faultById(faultId), ids = checksFor(fault, body).slice(0, 2), el = h('div.checkup');
  const draw = () => {
    const move = exerciseFor(fault.area, body);
    el.replaceChildren(...[
      ids.length > 0 && h('p', `${ids.length === 1 ? 'One short test' : 'Two short tests'}. Go slowly, next to a wall or a chair. If it hurts, stop and tap No. A No makes your drill easier.`),
      h('p.hint', ASK_FIRST),
      ...ids.map((id) => {
        const c = CHECKS[id], said = body.checks?.[id];
        return h('section.card',
          h('h3', c.ask), h('p', c.how),
          h('div.yesno', { role: 'group', 'aria-label': c.ask },
            [['yes', 'Yes'], ['no', 'No']].map(([v, text]) => h('button.pick', { type: 'button', 'aria-pressed': String(said === v), onclick: () => {
              const now = said === v ? undefined : v;
              body.checks = { ...body.checks, [id]: now };
              answer(id, now);
              draw();
              [...el.querySelectorAll('.yesno')][ids.indexOf(id)]?.children[v === 'yes' ? 0 : 1].focus({ preventScroll: true });
            } }, text))),
          said === 'no' && h('p.miss', T(c.miss)));
      }),
      move && h('section.card', h('small', 'At home, 2 or 3 days a week'), h('h3', `${move.name}, ${move.dose}`), h('p', T(move.how))),
    ].filter(Boolean));
  };
  draw();
  return el;
}

/** Every number of this swing, the ones outside the range first. */
export function allNumbers(read, { units, view, handed, club, body }) {
  const T = (s) => sidesIn(s, handed);
  const rows = Object.entries(read.metrics).filter(([id]) => !METRICS[id].info).map(([id, m]) => {
    const band = bandOf(id, { view, club, body });
    return { id, m, band, stray: strayOf(m.value, band) };
  }).sort((a, b) => Math.abs(b.stray) - Math.abs(a.stray));
  const good = rows.filter((r) => r.stray === 0).length;
  const el = h('ul.numbers', rows.map(({ id, m, band, stray }) => {
    const now = T(show(id, m.value, { units, view })), ok = T(fine(id, band, 0, units)), rough = sureness(m.sure) === 'maybe';
    return h('li', { className: stray ? 'out' : '' },
      h('p', h('span', T(METRICS[id].name)), h('strong', now)),
      gauge(m.value, band),
      h('small', `Fine: ${ok}${rough ? '. Rough reading' : ''}`));
  }));
  return { el, good, of: rows.length };
}
