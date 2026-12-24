// The few questions that make the advice fit. The first time they come one by one while the
// video is read, later they sit together in a sheet. Everything has a sensible default.

import { h, choice } from './dom.js';
import { sheet } from './sheet.js';
import { coachPicture } from './scene.js';
import { MISSES } from '../coach/faults.js';
import { COACHES } from '../sim/goose.js';
import { CLUBS } from './words.js';

const QUESTIONS = {
  club: ['Which club is in this video?', () => Object.entries(CLUBS)],
  miss: ['What do your bad shots do?', () => Object.entries(MISSES)],
  active: ['How active are you?', () => [['train', 'I work out every week'], ['some', 'I move a bit'], ['sit', 'I mostly sit']]],
  sore: ['Is anything sore?', () => [[null, 'No'], ['back', 'Back'], ['knee', 'Knee'], ['hip', 'Hip'], ['shoulder', 'Shoulder'], ['elbow', 'Elbow or wrist'], ['several', 'More than one']]],
  compare: ['Compare me with', () => [['any', 'Anyone'], ['women', 'Women on tour'], ['men', 'Men on tour']]],
};

const ask = (id, profile, say) => choice({ legend: QUESTIONS[id][0], name: id, options: QUESTIONS[id][1](), value: profile[id], onpick: (v) => say({ [id]: v }) });

/** Which goose shows you the moves. */
function coachChoice(profile, say) {
  const box = choice({ legend: 'Your coach', name: 'coach', options: Object.entries(COACHES).map(([id, { name }]) => [id, [coachPicture(id), name]]), value: profile.coach, onpick: (v) => say({ coach: v }) });
  box.classList.add('coach');
  return box;
}

/** Height and weight. Every distance is measured with the height, so this one matters. */
function bodySize(profile, say, weight = true) {
  const box = h('fieldset.choice.sizes');
  const number = (label, value, min, max, set, unit) => h('label.number', h('input', {
    type: 'number', inputMode: 'numeric', min: String(min), max: String(max), value: value === null ? '' : String(value), 'aria-label': label,
    onchange: (e) => {
      const v = e.target.value === '' ? null : Number(e.target.value);
      if (v !== null && !(v >= min && v <= max)) { e.target.setCustomValidity(`Between ${min} and ${max}`); e.target.reportValidity(); return; }
      e.target.setCustomValidity('');
      set(v);
    },
  }), h('span', unit));
  const inches = () => Math.round(profile.heightCm / 2.54); // read again on every change, both boxes share it
  const draw = () => {
    const metric = profile.units === 'metric';
    box.replaceChildren(...[
      h('legend', 'How tall are you?'),
      h('p.hint', 'Every distance is measured with it, so please check it.'),
      metric ? number('Height in centimeters', Math.round(profile.heightCm), 120, 220, (v) => v && say({ heightCm: v }), 'cm')
        : h('div.two', number('Height, feet', Math.floor(inches() / 12), 4, 7, (v) => v && say({ heightCm: (Math.floor(v) * 12 + (inches() % 12)) * 2.54 }), 'ft'), number('Height, inches', inches() % 12, 0, 11, (v) => v !== null && say({ heightCm: (Math.floor(inches() / 12) * 12 + v) * 2.54 }), 'in')),
      weight && h('p.also', 'Weight, if you like'),
      weight && (metric ? number('Weight in kilograms, optional', profile.weightKg && Math.round(profile.weightKg), 35, 200, (v) => say({ weightKg: v }), 'kg')
        : number('Weight in pounds, optional', profile.weightKg && Math.round(profile.weightKg * 2.2046), 80, 440, (v) => say({ weightKg: v && v / 2.2046 }), 'lb')),
      h('button.plain', { type: 'button', onclick: () => { say({ units: metric ? 'imperial' : 'metric' }); draw(); box.querySelector('.plain').focus(); } }, metric ? 'Use feet and pounds' : 'Use cm and kg'),
    ].filter(Boolean));
  };
  draw();
  return box;
}

/** One question at a time. A tap answers it and brings the next one. */
export function aboutSteps(profile, change, done) {
  const say = (patch) => { Object.assign(profile, patch); change(patch); };
  const steps = ['size', 'club', 'miss', 'active', 'sore'], told = new Set(), el = h('form.steps', { onsubmit: (e) => { e.preventDefault(); next(); } });
  let at = 0;
  const next = () => { if (steps[at] === 'size') say({ asked: true }); at++; draw(true); }; // the height is the one we need
  function draw(focus) {
    if (at >= steps.length) {
      const thanks = h('p.thanks', { tabIndex: -1 }, 'Thank you. That is all we need.');
      el.replaceChildren(thanks);
      thanks.focus({ preventScroll: true });
      return done();
    }
    // Buttons, not radio buttons: nothing looks chosen before it is, and every tap is an answer.
    const id = steps[at], question = id === 'size' ? bodySize(profile, say, false) : h('fieldset.choice', h('legend', QUESTIONS[id][0]), h('div.options', QUESTIONS[id][1]().map(([key, text]) => h('button.pick', {
      type: 'button', 'aria-pressed': String(told.has(id) && profile[id] === key), onclick: () => { told.add(id); say({ [id]: key }); next(); },
    }, text))));
    el.replaceChildren(
      h('p.count', { 'aria-label': `Question ${at + 1} of ${steps.length}` }, steps.map((_, i) => h('i', { className: i <= at ? 'on' : '' }))),
      question,
      h('div.two', at > 0 ? h('button.plain', { type: 'button', onclick: () => { at--; draw(true); } }, 'Previous') : h('span'), id === 'size' ? h('button.quiet', 'Next') : h('button.plain', 'Skip')));
    if (focus) { const legend = question.querySelector('legend'); legend.tabIndex = -1; legend.focus({ preventScroll: true }); }
  }
  draw();
  return el;
}

/** Only the club, for every later video. It changes what is fine. */
export const askClub = (profile, change) => ask('club', profile, (patch) => { Object.assign(profile, patch); change(patch); });

/** The coach and all questions together, to change them later. The page is drawn again once it closes. */
export function aboutSheet(profile, change, closed) {
  const say = (patch) => { Object.assign(profile, patch); change(patch); };
  sheet('Settings', h('form.about', { onsubmit: (e) => e.preventDefault() }, coachChoice(profile, say), bodySize(profile, say), ['active', 'sore', 'miss', 'compare'].map((id) => ask(id, profile, say))), { onclose: closed });
}
