// When a video did not work: why, what to do, and a way to point the swing out by hand.

import { h } from './dom.js';
import { cropFor } from './paint.js';
import { createStage } from './stage.js';
import { spots, tips } from './guide.js';
import { TROUBLE } from './words.js';

const ORDER = ['address', 'top', 'impact', 'finish'];

/**
 * The golfer shows us the key moments.
 * @param known   { address: { t }, ... } what we have so far. It is changed here
 * @param onread  called with { address: seconds, top, impact, finish } when it is time to read
 */
function markMoments({ clip, frames, known, onread }) {
  const size = { width: clip.width, height: clip.height };
  const read = h('button.main.big', { type: 'button', onclick: () => onread(Object.fromEntries(ORDER.filter((k) => known[k]).map((k) => [k, known[k].t]))) }, 'Read my swing');
  const check = () => { read.disabled = !(known.address && known.top && known.impact); };
  const stage = createStage({
    clip, frames, size, box: cropFor(frames, size), moments: known,
    onmark(key, t) {
      known[key] = { t };
      check();
      stage.go(ORDER.slice(ORDER.indexOf(key) + 1).find((k) => !known[k]) ?? key);
      stage.el.querySelector('.slider').focus({ preventScroll: true });
    },
  });
  check();
  stage.show(null);
  return { el: h('section.byhand', stage.el, read), close: () => stage.close() };
}

export function troublePage({ reason, live, file, handed, on }) {
  const w = TROUBLE[reason] ?? TROUBLE.unknown;
  const again = file && ['model_download', 'unknown'].includes(reason); // nothing is wrong with the video
  const by = live && markMoments({ ...live, onread: on.read });
  return {
    el: h('div.trouble', h('h1', w.title), h('p', w.text),
      w.steps.length > 0 && h('ul.dots', w.steps.map((s) => h('li', s))),
      w.film && [spots(reason === 'bad_angle' || !live ? ['face_on', 'down_the_line'] : ['face_on'], handed), tips(2)].slice(live ? 1 : 0),
      h('button', { className: live ? 'quiet' : 'main big', type: 'button', onclick: again ? on.again : on.pick }, again ? 'Try again' : 'Import another video'),
      by && [h('h2', 'Or show us the swing yourself'), h('p', 'Drag to each moment and tap the button below it. Address, top and impact are enough.'), by.el]),
    close: () => by?.close(),
  };
}

/** The same tool from a result, when a moment looks wrong. */
export function momentsPage({ live, known, onread, back }) {
  const by = markMoments({ ...live, known, onread });
  return { el: h('div.trouble', h('h1', 'Set the moments'), h('p', 'Tap a moment, drag to the right picture, then tap the button.'), by.el, h('button.plain', { type: 'button', onclick: back }, 'Cancel')), close: by.close };
}
