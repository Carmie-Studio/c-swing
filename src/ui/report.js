// The result of one swing. One screen, one message: the picture with the problem on it, its
// name, its number and one button. Below that the thought and the drill. Everything else
// waits behind a row until somebody wants it.

import { h, icon, group, row } from './dom.js';
import { sheet } from './sheet.js';
import { board, measured, why, cueCard, drill, bodyCheck, allNumbers, lower } from './parts.js';
import { rootOf, targetOf, whyOf } from '../coach/causes.js';
import { filmGuide } from './guide.js';
import { NOTES, VIEWS, CLUBS, HANDS, SURE } from './words.js';
import { show, size, fine, bandOf, sidesIn } from '../coach/metrics.js';
import { faultById } from '../coach/faults.js';
import { triage, strengths, habit } from '../coach/triage.js';
import { checksFor } from '../coach/body.js';
import { marksFor } from '../coach/marks.js';
import { videosOf } from '../coach/watch.js';
import { matchPro, styleOf, STYLE_WORDS } from '../coach/match.js';
import { progressOf, beganAt } from '../coach/progress.js';
import { progressLine } from './progress.js';

/**
 * @param swing    a record from app.js: everything readSwing gives, plus shots and box
 * @param live     { clip, frames, swings, index } while the video is open, else null
 * @param stage    the picture, from createStage
 * @param look     key moment to stay on instead of the first fix
 * @param on       what the buttons do
 */
export function reportPage({ swing, live, stage, look, profile, body, focus, swings, on }) {
  const { view, handed } = swing.setup, { club } = swing, { units } = profile, real = !swing.sample;
  const about = { units, view, handed, club, body }, T = (s) => sidesIn(s, handed);
  const same = real && focus && focus.view === view && focus.club === club;
  const list = triage(swing, { club, miss: profile.miss, body, focus: same ? focus.fault : null }), [lead, ...rest] = list;
  const [good] = strengths(swing, { club, body, faults: list });
  const marks = (f) => marksFor(f.id, swing, { club, units, frames: live?.frames ?? swing.hands ?? [], metric: f.proof[0].id });
  const working = same && focus.fault === lead?.id, busy = real && focus && lead && !working;
  const other = view === 'face_on' ? 'down_the_line' : 'face_on', across = real && swings.filter((s) => s.view === other && s.club === club).pop();

  // What practice did comes first, whether the old fault is still there or not.
  const progress = same && swing.at > beganAt(focus) && progressOf(focus, swings, body), told = progress && progress.state !== 'waiting';
  const done = told && progress.state === 'fixed', often = lead && real && habit(lead.id, swings, about);
  const sure = lead && `${SURE[lead.how]}${often?.of > 1 ? `, in ${often.seen} of ${often.of} swings` : ''}.`;

  // One button: the next step, whatever that is right now.
  const [say, go] = !real ? ['Import your own swing', on.pick]
    : done ? ['Choose the next fix', on.finish]
      : focus && (same || busy) ? ['Go to practice', on.practice]
        : !lead ? (across ? ['Import another swing', on.pick] : [`Film from ${VIEWS[other]} next`, () => filmGuide({ view: other, handed, on })])
          : ['Practice this', () => on.work(lead, root)];

  // The thought and the drill go to the cause as soon as we know it.
  const root = lead ? rootOf(lead.id, swing, body)?.id ?? null : null;
  const numbers = allNumbers(swing, about), cue = lead && !done && cueCard(targetOf(lead.id, root, body), about);
  const news = told && progressLine(progress, focus, about);
  stage.pin(h('button.round.share', { type: 'button', 'aria-label': 'Share this picture', onclick: async () => on.savePicture(await stage.picture()) }, icon('share')));

  const main = h('button.main.big', { type: 'button', onclick: go }, say);
  const words = done ? [h('h1', 'That one is fixed'), news, main]
    : !lead ? [h('h1', 'No clear fault from this angle'),
      h('p', numbers.good < numbers.of ? 'A number or two sits a little outside our range, but nothing points to one clear fault.' : 'What we can measure from here sits in the range of good golfers.'),
      main, news]
      : [h('p.level', board(lead.level), busy ? 'This can wait' : lead.level === 'P0' ? 'Fix this first' : 'Start here'),
        h('h1', T(faultById(lead.id).title)),
        main,
        busy && h('p.hint', `You are working on: ${sidesIn(lower(faultById(focus.fault).title), focus.handed)}.`),
        busy && h('button.plain', { type: 'button', onclick: () => on.work(lead, root) }, 'Switch to this one'),
        working && news && h('section.card', news),
        measured(lead, about),
        h('p.sure', sure),
        h('p.why', T(faultById(lead.id).why)),
        why(lead.id, swing, about, real && ((id) => on.root(lead.id, id))),
        cue.el,
        drill(lead.id, about, root)];
  const el = h('div.report', stage.el, h('div.words', words,
    good && h('p.good', T(good.text), h('small', T(show(good.id, swing.metrics[good.id].value, { units, view })))),
    rows()));

  function rows() {
    // Each angle shows a different part of your style, so use your latest swing from both.
    const match = matchPro({ ...profile, handed }, { ...(across && styleOf(across, { club })), ...styleOf(swing, { club }) }, lead?.id);
    const tests = lead ? checksFor(faultById(lead.id), body).slice(0, 2).length : 0;
    return group(
      rest.length > 0 && row('Also seen', `${rest.length} smaller ${rest.length === 1 ? 'thing' : 'things'}`, () => alsoSeen()),
      real && row('Compare', 'Side by side', on.compare),
      row('The pro most like you', match.pro.name, () => sheet('The pro most like you', proPart(match, { units, about, lead, swing, edit: on.about }))),
      lead && row('Body check', tests ? `${tests} short ${tests === 1 ? 'test' : 'tests'}` : 'One exercise', () => sheet('Body check', bodyCheck(lead.id, about, on.answer), { onclose: on.changed })),
      row('Details', `${numbers.good} of ${numbers.of} in range`, details));
  }

  function alsoSeen() {
    const close = sheet('Also seen', [
      h('p', 'Leave these until the first one is better. Some of them go away by themselves.'),
      ...rest.map((f) => h('section.card',
        h('h3', board(f.level), T(faultById(f.id).title)),
        measured(f, about),
        h('p', T(faultById(f.id).why)),
        because(f),
        h('div.two',
          h('button.quiet', { type: 'button', onclick: () => close(() => { stage.show(marks(f)); scrollTo({ top: 0 }); }) }, 'Show me'),
          real && h('button.quiet', { type: 'button', onclick: () => close(() => on.work(f, rootOf(f.id, swing, body)?.id ?? null)) }, 'Practice this')))),
    ]);
  }

  /** The cause of a smaller thing in one line. */
  function because(f) {
    const [r] = whyOf(f.id, swing, body);
    return r && h('p', h('strong', r.how === 'often' ? 'Often because:' : 'Because:'), ` ${T(lower(r.name))}.`);
  }

  function details() {
    const choose = (label, options, value, change) => h('label.line.set', h('span', label), h('select', { onchange: (e) => { const v = e.target.value; close(() => change(v)); } }, Object.entries(options).map(([v, text]) => h('option', { value: v, selected: v === value }, text))));
    const fixed = (label, text) => h('p.line.set', h('span', label), h('small', text));
    const bones = h('input', { type: 'checkbox', checked: stage.lines, onchange: () => { stage.lines = bones.checked; } });
    bones.setAttribute('switch', '');
    const close = sheet('Details', [
      group(
        live ? choose('Filmed from', VIEWS, view, (v) => on.redo({ view: v })) : fixed('Filmed from', VIEWS[view]),
        live ? choose('Golfer', HANDS, handed, (v) => on.redo({ handed: v })) : fixed('Golfer', HANDS[handed]),
        choose('Club', CLUBS, club, on.club),
        live?.swings.length > 1 && choose('Swing in this clip', Object.fromEntries(live.swings.map((_, i) => [i, `${i + 1} of ${live.swings.length}`])), String(live.index), (i) => on.take(Number(i))),
        h('label.line.set', h('span', 'Show body lines'), bones),
        live && real && row('Moments look wrong?', 'Set them', () => close(on.byHand))),
      swing.quality.warn.length > 0 && h('section.card', h('h3', 'For the next video'), h('ul.dots', swing.quality.warn.map((id) => h('li', NOTES[id])))),
      h('h3', 'All numbers'),
      h('p.hint', 'The ranges are our own estimate, and wide on purpose: good golfers differ.'),
      numbers.el,
      group(
        row('Settings', null, () => close(on.about)),
        row('How to film', null, () => close(() => filmGuide({ handed, on }))),
        real && row('Delete this swing', null, () => close(on.drop), 'warn')),
    ].filter(Boolean));
  }

  stage.show(done ? { ...marksFor(focus.fault, swing, { club, units, frames: live?.frames ?? swing.hands ?? [], metric: focus.metric }), fine: true } : lead ? marks(lead) : null);
  if (look) stage.go(look);
  return { el, close: () => cue?.close() };
}

const tall = (cm, units) => {
  if (units === 'metric') return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
};

/** You next to the tour player with the most similar body and motion. */
function proPart(match, { units, about, lead, swing, edit }) {
  const { pro, mine, body, close, mirrored, example, others } = match, videos = videosOf(match.pro.name, about.view), T = (s) => sidesIn(s, about.handed), { bend } = swing.metrics;
  const rows = [
    ['Height', tall(about.body.heightCm, units), tall(pro.cm, units)],
    // How alike, not a label: nobody needs a word for a stranger's body.
    mine.build && ['Build', STYLE_WORDS.build[mine.build], body === null ? 'Not published' : body === 0 ? 'Similar' : body < 0.4 ? 'Fairly similar' : 'Different'],
    ...[['tempo', 'Rhythm'], ['turn', 'Turn'], ['hands', 'Hands at the top'], ['stance', 'Stance']]
      .filter(([k]) => mine[k])
      .map(([k, name]) => [name, STYLE_WORDS[k][mine[k]], pro[k] ? STYLE_WORDS[k][pro[k]] : 'Not published']),
    // Nobody publishes one player's posture in degrees, so this row uses the range for good players.
    bend && ['Posture', `Bent ${size('bend', bend.value)}`, `Fine is ${fine('bend', bandOf('bend', about))}`],
  ].filter(Boolean);
  return [
    h('p.name', pro.name),
    h('p', sidesIn(pro.known, pro.plays)),
    h('div.versus', { role: 'table', 'aria-label': `You and ${pro.name}` },
      h('div.tr.th', { role: 'row' }, h('span', { role: 'columnheader' }, ''), h('span', { role: 'columnheader' }, 'You'), h('span', { role: 'columnheader' }, pro.name.split(' ').at(-1))),
      rows.map(([name, me, them]) => h('div', { role: 'row', className: me === them || them === 'Similar' ? 'tr same' : 'tr' }, h('span', { role: 'rowheader' }, name), h('span', { role: 'cell' }, me), h('span', { role: 'cell' }, them)))),
    h('section.card.take', h('h3', !lead || example ? 'Borrow this' : 'Borrow this later'), h('p', T(pro.borrow))),
    h('section.card.leave', h('h3', 'Leave this'), h('p', T(pro.leave))),
    example && lead && h('p', h('strong', 'A good model for your fix.'), ` ${videos.length ? 'Watch' : `Search for a slow motion video of ${pro.name}, filmed from ${VIEWS[about.view]}, and watch`} only this one thing.`),
    videos.length > 0 && group(videos.map((v) => h('a.line', { href: v.url, target: '_blank', rel: 'noopener noreferrer' }, h('span', `Watch ${pro.name.split(' ').at(-1)} swing`), h('small', v.channel)))),
    about.body.sore && h('p', 'With something sore, borrow the rhythm and the balance, not the big turn.'),
    mirrored && h('p', `${pro.name} plays ${pro.plays} handed. Watch in a mirror, or flip the video.`),
    !mine.build && h('button.quiet', { type: 'button', onclick: edit }, 'Add your weight to match your build too'),
    h('p.hint', `${close ? '' : 'Nobody in our list has your exact height, so this is the nearest. '}For ideas, not as a target. From public facts. Also close: ${others.map((o) => o.name).join(' and ')}. No player has any link with this app.`),
  ].filter(Boolean);
}
