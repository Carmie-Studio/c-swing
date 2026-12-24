// Two swings next to each other, stopped at the same moments: yours and somebody else's. The other
// one can be a video of a player you like, a friend, an older swing of yours or the goose.

import { h, day, group, row } from './dom.js';
import { sheet } from './sheet.js';
import { still } from './stage.js';
import { VIEWS } from './words.js';
import { METRICS, bandOf, show, sidesIn, worded } from '../coach/metrics.js';
import { FAULTS } from '../coach/faults.js';

const MOMENTS = [['address', 'Address'], ['back', 'Going back'], ['top', 'Top'], ['down', 'Coming down'], ['impact', 'Impact'], ['finish', 'Finish']];
/** How much a number matters: as much as the weightiest fault it can raise. */
const matters = (id) => Math.max(0.1, ...FAULTS.filter((f) => f.signs.some((s) => s.id === id && s.lead)).map((f) => f.weight));

/** Both numbers where they are far apart, the most telling first. `apart` counts in widths of the fine range. */
export function differences(mine, theirs, { body = {} } = {}) {
  return Object.keys(mine.metrics).filter((id) => theirs.metrics[id] && !METRICS[id].info && Math.min(mine.metrics[id].sure, theirs.metrics[id].sure) >= 0.35)
    .map((id) => {
      const { ok } = bandOf(id, { view: mine.setup.view, club: mine.club, body }), [a, b] = [mine.metrics[id].value, theirs.metrics[id].value];
      return { id, a, b, apart: Math.abs(a - b) / (ok[1] - ok[0]), score: (Math.abs(a - b) / (ok[1] - ok[0])) * matters(id) };
    })
    .filter((d) => Math.abs(d.a - d.b) > 1.5 * METRICS[d.id].wobble).sort((p, q) => q.score - p.score);
}

/** Choose who to compare with. @param on { compareWith(swing), compareVideo(), compareGoose() } */
export function chooseRival({ swing, swings, on }) {
  const list = swings.filter((s) => s.id !== swing.id && s.view === swing.view).reverse(), guests = list.filter((s) => s.guest), own = list.filter((s) => !s.guest).slice(0, 6);
  const line = (s, name) => row(name, day(s.at), () => close(() => on.compareWith(s)));
  const close = sheet('Compare with', [
    h('p.rivals', `Pick a full swing filmed from ${VIEWS[swing.view]}. Both stop at the same moments, so you see where you differ.`),
    group(row('Import another video', 'A player or a friend', () => close(on.compareVideo)), row('The goose, doing it right', null, () => close(on.compareGoose))),
    guests.length > 0 && [h('h3', 'Other golfers'), group(guests.map((s) => line(s, 'Another golfer')))],
    own.length > 0 && [h('h3', 'Your own swings'), group(own.map((s) => line(s, 'Your swing')))],
    h('p.hint', 'The other video is only for you: it is read on this device, never sent anywhere and never counted in your progress.'),
  ].flat().filter(Boolean));
}

/** The two swings side by side, then what differs most. */
export function compareSheet({ mine, theirs, name, units, body, on }) {
  const T = (s) => sidesIn(s, mine.setup.handed), same = mine.setup.view === theirs.setup.view;
  if (!same) {
    return sheet('Side by side', [h('h3', 'Filmed from two different spots'), h('p', `Yours is from ${VIEWS[mine.setup.view]}, the other one from ${VIEWS[theirs.setup.view]}. Pick a video from ${VIEWS[mine.setup.view]}.`),
      h('button.main', { type: 'button', onclick: on.compare }, 'Pick another one')]);
  }
  const list = differences(mine, theirs, { body }).slice(0, 6), far = list[0], word = (id, v) => T(show(id, v, { units, view: mine.setup.view }));
  const picture = (s, key, who, what) => h('figure', still({ shot: s.shots[key], box: s.box, label: `${who}, ${what}`, points: s.poses[key]?.image }), h('figcaption', h('strong', who), ` ${what}`));
  return sheet('Side by side', [
    far ? h('p.lead', h('strong', `${T(METRICS[far.id].name)}.`), ` You: ${lower(word(far.id, far.a), far.id)}. ${name}: ${lower(word(far.id, far.b), far.id)}.`) : h('p.lead', 'Nothing we can measure is far apart. Look at the pictures.'),
    ...MOMENTS.filter(([key]) => mine.shots[key] && theirs.shots[key]).map(([key, what]) => h('div.compare', picture(mine, key, 'You', what.toLowerCase()), picture(theirs, key, name, what.toLowerCase()))),
    list.length > 0 && h('h3', 'Where you differ most'),
    list.length > 0 && h('div.versus', { role: 'table', 'aria-label': `You and ${name}` },
      h('div.tr.th', { role: 'row' }, h('span', { role: 'columnheader' }, ''), h('span', { role: 'columnheader' }, 'You'), h('span', { role: 'columnheader' }, name)),
      list.map((d) => h('div.tr', { role: 'row' }, h('span', { role: 'rowheader' }, T(METRICS[d.id].name)), h('span', { role: 'cell' }, word(d.id, d.a)), h('span', { role: 'cell' }, word(d.id, d.b))))),
    h('p.hint', 'Different is not wrong. Good golfers differ too, so copy only what helps your one fix.'),
    h('button.quiet', { type: 'button', onclick: on.compare }, 'Compare with another one'),
    on.drop && h('button.plain', { type: 'button', onclick: on.drop }, 'Delete this one'),
  ].filter(Boolean));
}

const lower = (text, id) => (worded(id) ? text[0].toLowerCase() + text.slice(1) : text);
