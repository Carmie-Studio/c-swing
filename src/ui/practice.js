// One fix, one thought, and only the next session. Its steps open one after the other.

import { h, group, row } from './dom.js';
import { sheet } from './sheet.js';
import { cueCard, lower } from './parts.js';
import { ROOTS } from '../coach/causes.js';
import { faultById } from '../coach/faults.js';
import { emptyScene } from './scene.js';
import { sidesIn } from '../coach/metrics.js';
import { SAFETY, SPACE } from '../coach/body.js';
import { planFor, nextUp } from '../coach/plan.js';
import { mustRest } from '../coach/triage.js';
import { progressOf } from '../coach/progress.js';
import { progressLine } from './progress.js';

export function practicePage({ focus, profile, body, swings, clean, on }) {
  if (!focus) {
    const any = swings.length > 0 && !clean;
    return h('div.empty', emptyScene(), h('h1', 'Nothing to practice yet'),
      h('p', any ? 'Open your latest swing and tap Practice this.' : clean ? 'Your latest swing has no clear fault. Import another one.' : 'Import a swing first. Your drill shows up here.'),
      h('button.main.big', { type: 'button', onclick: any ? on.latest : on.pick }, any ? 'Open my latest swing' : 'Import a swing video'));
  }
  if (mustRest(focus.fault, body)) {
    return h('div.empty', emptyScene(), h('h1', 'Let it rest first'),
      h('p', 'Turning further can wait until nothing is sore. Pick another swing thought for now, or come back when you feel fine.'),
      h('button.main.big', { type: 'button', onclick: on.latest }, 'Open my latest swing'),
      group(row('Feeling better?', 'Tell the app', on.about), row('Stop working on this', null, on.stop, 'warn')));
  }
  const T = (s) => sidesIn(s, focus.handed), { index, round } = nextUp(focus.done), plan = planFor(focus.fault, body, round, focus.root), session = plan.sessions[index];
  const progress = progressOf(focus, swings.filter((s) => !s.sample), body), fixed = progress.state === 'fixed', ticks = new Set(focus.ticks ?? []);
  const cue = cueCard(plan.fault.id, focus);

  // The first time the safety lines are a step of their own, later they wait behind a row.
  const rules = (list) => h('ul.dots', [SPACE, ...list].map((s) => h('li', s)));
  const steps = [...(focus.done.length ? [] : [{ id: 'safe', name: 'Before you start', dose: 'Read this once', rules: true }]), ...session.items];
  const items = steps.map((it) => {
    const title = h('button.title', { type: 'button', onclick: () => open(how.hidden ? it.id : null) }, h('strong', T(it.name)), h('small', T(it.dose)));
    const how = h('div.how', it.rules && rules(SAFETY.slice(1, 4)), it.how && h('p', T(it.how)), it.steps && h('ol', it.steps.map((s) => h('li', T(s)))));
    const box = h('input', { type: 'checkbox', checked: ticks.has(it.id), 'aria-label': `Done: ${T(it.name)}`, onchange: () => {
      box.checked ? ticks.add(it.id) : ticks.delete(it.id);
      on.tick([...ticks]);
      if (box.checked) open(steps.find((s) => !ticks.has(s.id))?.id ?? null);
    } });
    return { id: it.id, how, title, el: h('li', box, title, how) };
  });
  function open(id) {
    for (const it of items) {
      it.how.hidden = it.id !== id || !it.how.childNodes.length;
      it.title.setAttribute('aria-expanded', String(!it.how.hidden));
    }
  }
  open(steps.find((s) => !ticks.has(s.id))?.id ?? null);

  return {
    el: h('div.practice',
      h('h1', 'Practice'),
      ROOTS[focus.root] && h('p', T(faultById(focus.fault).title), '. ', h('strong', 'Because:'), ` ${T(lower(ROOTS[focus.root].name))}.`),
      cue.el,
      fixed && progressLine(progress, focus, { units: profile.units, handed: focus.handed }),
      fixed ? h('button.main.big', { type: 'button', onclick: on.finish }, 'Choose the next fix') : h('section.session',
        h('ol.week', { 'aria-label': `Session ${index + 1} of 3 this week` }, plan.sessions.map((_, i) => h('li', { className: i < index ? 'was' : i === index ? 'now' : '' }))),
        h('header', h('h2', session.name), h('p', `${session.minutes} minutes`)),
        focus.done.length > 0 && session.note && h('p.hint', session.note),
        plan.adapt && h('p.adapt', T(plan.adapt)),
        h('ul.items', items.map((it) => it.el)),
        session.id === 'mix' ? [h('button.main.big', { type: 'button', onclick: on.pick }, 'Import a swing video'), h('button.plain', { type: 'button', onclick: on.done }, 'Finish without filming')]
          : h('button.main.big', { type: 'button', onclick: on.done }, 'Session done')),
      group(
        row(body.sore ? 'Sore spot better or different?' : 'Something sore today?', 'Tell the app', on.about),
        focus.done.length > 0 && row('Stay safe', null, () => sheet('Stay safe', rules(SAFETY))),
        row('Stop working on this', null, on.stop, 'warn'))),
    close: cue.close,
  };
}
