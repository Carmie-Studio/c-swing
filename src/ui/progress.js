// Is it getting better? One sentence, one line over time, then and now, and every swing.

import { h, day, group, row } from './dom.js';
import { trend } from './chart.js';
import { still } from './stage.js';
import { emptyScene } from './scene.js';
import { lower } from './parts.js';
import { VIEWS, CLUBS } from './words.js';
import { faultById } from '../coach/faults.js';
import { show, size, sidesIn, worded } from '../coach/metrics.js';
import { marksFor } from '../coach/marks.js';
import { progressOf, alike, steadiness } from '../coach/progress.js';

/** What the change means, in one sentence. */
export function progressLine(p, focus, { units, handed }) {
  const word = (v) => sidesIn(show(focus.metric, v, { units, view: focus.view }), handed);
  if (p.state === 'waiting') return h('p', 'Film the same swing again after a few sessions, from the same spot. We compare it with your first ones.');
  // Say the direction once when both numbers point the same way.
  const short = !worded(focus.metric) && Math.sign(p.before) === Math.sign(p.now);
  const same = word(p.before) === word(p.now), was = same && worded(focus.metric) ? `Still ${word(p.now)[0].toLowerCase()}${word(p.now).slice(1)}${p.state === 'better' ? ', but less than before' : ''}.` : `Was ${short ? size(focus.metric, Math.abs(p.before), units) : word(p.before)}, now ${worded(focus.metric) ? word(p.now)[0].toLowerCase() + word(p.now).slice(1) : word(p.now)}.`;
  const text = {
    fixed: 'Three good swings in a row. That means fixed.',
    better: 'That is a real change, in the right direction.',
    same: 'That is the normal difference between two swings, so it does not count yet.',
    worse: 'That went the wrong way. Go back to the drill at half speed.',
  }[p.state];
  return h('p', { className: `state ${p.state}` }, h('strong', was), ' ', text);
}

export function progressPage({ swings, stored, focus, profile, body, on }) {
  const { units } = profile, mine = swings.filter((s) => !s.sample);
  const data = group(
    row('Settings', null, on.about),
    stored && row('Save a copy', null, on.exportAll),
    row('Load a copy', null, on.importAll),
    stored && row('Delete everything', null, on.dropAll, 'warn'));
  if (!mine.length) {
    return h('div.empty', emptyScene(), h('h1', 'No swings yet'), h('p', 'Every swing you import is kept here, so you can see what changes.'),
      h('button.main.big', { type: 'button', onclick: on.pick }, 'Import a swing video'), data);
  }
  return h('div.progress',
    h('h1', 'Progress'),
    focus ? focusPart() : h('p', 'Open a swing and tap Practice this. Then this page shows if it really changes.'),
    h('section', h('h2', 'Your swings'), h('ul.swings', [...mine].reverse().map(tile))),
    data,
    h('p.hint', 'Your swings live in this browser only. Phones sometimes clear it, so save a copy now and then.'));

  function focusPart() {
    const fault = faultById(focus.fault), about = { units, handed: focus.handed, view: focus.view, club: focus.club, body };
    const p = progressOf(focus, mine, body), list = alike(mine, { ...focus });
    const first = list.find((s) => s.id === focus.from) ?? list[0], latest = list[list.length - 1], lead = fault.signs.find((s) => s.id === focus.metric);
    const pictured = (s, name) => {
      const good = p.points.find((q) => q.id === s.id)?.good, m = marksFor(focus.fault, s, { club: focus.club, units, frames: s.hands ?? [], metric: focus.metric });
      return h('figure', still({ shot: s.shots[m.frame], box: s.box, marks: { ...m, fine: good }, label: `${name}, ${day(s.at)}` }), h('figcaption', h('strong', name), ` ${day(s.at)}`));
    };
    return h('section.focus',
      h('p.on', `Working on ${sidesIn(lower(fault.name), focus.handed)}`),
      progressLine(p, focus, about),
      p.points.length > 1 && trend({ id: focus.metric, points: p.points, band: p.band, side: lead?.side ?? 1, since: p.began, about }),
      p.state === 'fixed' ? h('button.main.big', { type: 'button', onclick: on.finish }, 'Choose the next fix')
        : h('p.streak', { 'aria-label': `${Math.min(3, p.streak)} good swings in a row. Three means fixed.` }, h('span', [0, 1, 2].map((i) => h('i', { className: i < p.streak ? 'on' : '' }))), 'Three good swings in a row means fixed.'),
      ['better', 'fixed'].includes(p.state) && wobbly(p.after),
      first && latest && first !== latest && h('div.compare', pictured(first, 'Then'), pictured(latest, 'Now')));
  }

  /** Better on average, but every swing different: worth saying, because the next step is another one. */
  function wobbly(points) {
    const s = !worded(focus.metric) && steadiness(points, focus.metric);
    if (!s || s.steady) return null;
    return h('p', h('strong', 'Not steady yet.'), ` Your last ${s.of} swings are up to ${size(focus.metric, s.spread, units).replace(' to 1', '')} apart. Slow down until they look alike, then add speed.`);
  }

  function tile(s) {
    return h('li', h('button', { type: 'button', onclick: () => on.open(s.id), 'aria-label': `${day(s.at)}, from ${VIEWS[s.setup.view]}, ${CLUBS[s.club].toLowerCase()}. ${on.firstFix(s)}` },
      still({ shot: s.shots.top, box: s.box, label: '' }), h('small', day(s.at))));
  }
}
