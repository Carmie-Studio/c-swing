// The coaching rules, checked against simulated swings with one known fault each.

import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateSwing, filmSwing } from '../src/sim/golfer.js';
import { readSwing } from '../src/engine/read.js';
import { FAULTS, faultById, drillFor } from '../src/coach/faults.js';
import { METRICS, bandOf, strayOf, show, fine, sidesIn } from '../src/coach/metrics.js';
import { triage, strengths, habit, mustRest } from '../src/coach/triage.js';
import { CHECKS, EXERCISES, LEVELS, SAFETY, levelOf, drillLevel, buildFrom, checksFor, ruledOut } from '../src/coach/body.js';
import { PROS } from '../src/coach/pros.js';
import { matchPro, styleOf } from '../src/coach/match.js';
import { planFor, nextUp } from '../src/coach/plan.js';
import { progressOf, steadiness } from '../src/coach/progress.js';
import { CAUSES, LOOK, ROOTS, chainMoments, checkOf, rootOf, targetOf, whyOf } from '../src/coach/causes.js';
import { MEASURED } from '../src/coach/measured.js';
import { marksFor } from '../src/coach/marks.js';

const read = (options, view, film = {}) => {
  const swing = filmSwing(simulateSwing(options), view, { fps: 60, noisePx: 3, noiseM: 0.012, ...film });
  return Object.assign(readSwing(swing.frames), { frames: swing.frames });
};
const F = 'face_on', D = 'down_the_line';

/** Just enough of a swing for the ranking: these numbers, all read with the same certainty. */
const seen = (values, { view = F, sure = 0.9, back = 0.8, down = 0.27 } = {}) => ({
  setup: { view }, view, club: 'iron', found: { events: { start: 1, top: 1 + back, impact: 1 + back + down } },
  metrics: Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value, sure }])),
});

const PLANTED = Object.entries(LOOK).filter(([id]) => !['trailArmFold'].includes(id)).map(([id, look]) => [id, look, faultById(id).view === 'down_the_line' ? D : F]).concat([
  ['earlyExtension', { thrust: 0.11 }, D], ['shortTurn', { shoulderTurn: 46, hipTurn: 34, topReach: 0.7 }, D],
]);

for (const [id, options, view] of PLANTED) {
  test(`finds a planted fault: ${id}`, () => {
    for (const handed of ['right', 'left']) {
      const list = triage(read({ ...options, handed }, view));
      assert.equal(list[0]?.id, id, `${handed} handed: got ${list.map((f) => f.id)}`);
    }
  });
}

test('three good swings count even when the first swing was deleted', () => {
  const day = 864e5, focus = { fault: 'sway', metric: 'sway', view: 'face_on', club: 'iron', since: 0, done: [{ at: 5 * day }] };
  const swing = (at, value) => ({ id: String(at), at: at * day, view: 'face_on', club: 'iron', metrics: { sway: { value, sure: 1 } } });
  const good = [6, 7, 8].map((d) => swing(d, 4));
  assert.equal(progressOf(focus, [swing(1, 12), ...good]).state, 'fixed');
  assert.equal(progressOf(focus, good).state, 'fixed');
  assert.equal(progressOf(focus, good.slice(1)).state, 'waiting');
});

test('a good swing is left alone, from both angles and for both hands', () => {
  for (const view of [F, D]) for (const handed of ['right', 'left']) for (const seed of [1, 2, 3, 4]) {
    const r = read({ handed }, view, { seed });
    const list = triage(r);
    assert.deepEqual(list.filter((f) => f.level !== 'P2').map((f) => f.id), [], `${view} ${handed} seed ${seed}`);
    assert.ok(strengths(r).length >= 1);
  }
});

test('at most one P0 and two P1, sorted, whatever is wrong', () => {
  for (const view of [F, D]) {
    const list = triage(read({ sway: 0.13, topTilt: -9, stance: 2.3, shift: -0.05, finishShift: 0, throughElbow: 70, back: 0.4, bend: 12, impactBend: 2, thrust: 0.14, knee: 55 }, view));
    assert.ok(list.length >= 3);
    assert.ok(list.filter((f) => f.level === 'P0').length === 1 && list[0].level === 'P0');
    assert.ok(list.filter((f) => f.level === 'P1').length <= 2);
    assert.ok(list.every((f, i) => i === 0 || list[i - 1].score >= f.score));
  }
});

test('numbers a phone reads less surely never become the first fix', () => {
  for (const [view, metrics] of [
    [F, { leadArmTop: 200, headLift: -40, headDrift: 40, throughArm: 120, tempo: 9, stance: 3 }],
    [D, { leadArmTop: 200, headLift: 40, shoulderTurn: 5, hipTurn: 0, tempo: 1.1 }],
  ]) {
    const list = triage(seen(metrics, { view, sure: 1, back: 0.4 }));
    assert.ok(list.length >= 3 && list.every((f) => f.level !== 'P0'), list.map((f) => f.id + f.level).join());
  }
});

test('hips toward the ball need a second sign to be the first fix', () => {
  assert.equal(triage(seen({ thrust: 13 }, { view: D }))[0].level, 'P1');
  assert.equal(triage(seen({ thrust: 13, bendLoss: 2 }, { view: D }))[0].level, 'P1');
  assert.equal(triage(seen({ thrust: 13, bendLoss: 9 }, { view: D }))[0].level, 'P0');
  assert.equal(triage(seen({ thrust: 13, bendLoss: 17 }, { view: D }))[0].level, 'P0');
});

test('a slow downswing is not called a rushed backswing', () => {
  const ids = (back, down) => triage(seen({ tempo: back / down }, { back, down })).map((f) => f.id);
  assert.deepEqual(ids(0.45, 0.3), ['rushed']);
  assert.deepEqual(ids(0.8, 0.43), []);
});

test('the club changes what is fine', () => {
  const lean = (club) => triage(seen({ leanChange: -8.6 }), { club })[0];
  assert.equal(lean('driver').level, 'P0');
  assert.ok(!lean('iron') || lean('iron').level === 'P2');
});

test('a habit is counted over the latest swings from the same angle and club', () => {
  const swings = [2, 11, 12, 3, 12, 13].map((sway) => seen({ sway }));
  assert.deepEqual(habit('sway', swings, { view: F, club: 'iron' }), { seen: 4, of: 5 });
  assert.deepEqual(habit('sway', swings, { view: D, club: 'iron' }), { seen: 0, of: 0 });
});

test('a tilted phone does not invent a lean and is pointed out', () => {
  const swing = simulateSwing(), { frames } = filmSwing(swing, F, { fps: 60 });
  const turn = (deg) => { const c = Math.cos((deg * Math.PI) / 180), k = Math.sin((deg * Math.PI) / 180); return frames.map((f) => ({ ...f, image: f.image.map((p) => ({ ...p, x: 360 + (p.x - 360) * c - (p.y - 640) * k, y: 640 + (p.x - 360) * k + (p.y - 640) * c })) })); };
  const level = readSwing(frames), tilted = readSwing(turn(8));
  assert.ok(!level.quality.warn.includes('tilted') && tilted.quality.warn.includes('tilted'));
  assert.ok(level.metrics.addressTilt && !tilted.metrics.addressTilt, 'lean at address is left out');
  assert.ok(Math.abs(level.metrics.leanChange.value - tilted.metrics.leanChange.value) < 1, 'lean from address to the top does not care');
});

test('the cause goes in front of the symptom', () => {
  const list = triage(read({ sway: 0.12, throughElbow: 60 }, F));
  assert.equal(list[0].id, 'sway');
  assert.equal(list.find((f) => f.id === 'throughArm').follows, 'sway');
});

test('over the top is only a first priority when the ball agrees', () => {
  const r = read({ overTheTop: 0.3 }, D);
  assert.notEqual(triage(r)[0].level, 'P0');
  const slicer = triage(r, { miss: 'slice' })[0];
  assert.equal(slicer.id, 'overTheTop');
});

test('the fix you are working on stays in front unless something is clearly worse', () => {
  const close = seen({ shift: -2, leanChange: -11.5 });
  const [first, second] = triage(close);
  assert.ok(second && second.score * 1.5 > first.score, 'needs two close faults');
  assert.equal(triage(close, { focus: second.id })[0].id, second.id);
  assert.equal(triage(seen({ shift: 2, leanChange: -16.5 }), { focus: 'hangBack' })[0].id, 'reverseTilt');
  assert.equal(triage(seen({ shift: 10, leanChange: -11.5 }), { focus: 'hangBack' })[0].id, 'reverseTilt', 'a fixed fault lets go');
});

test('a sore spot never gets a drill or an exercise that loads it', () => {
  // Moves each sore spot must never meet, by name, so a changed list cannot hide a mistake.
  const never = {
    back: ['Hop and land', 'One leg hinge', 'One leg bridge', 'One leg bridge on a step', 'Plank row', 'Half kneeling turn', 'Pause at the top', 'Slow, fast, natural', 'Wall turn with speed'],
    knee: ['Hop and land', 'Stork turns', 'Half kneeling turn', 'Step into it', 'Step through', 'One leg turn', 'Slow, fast, natural', 'Wall turn with speed', 'One leg stand with slow turns'],
    hip: ['Hop and land', 'Stork turns', 'Reverse clamshell', 'One leg hinge', 'Step into it', 'Step through', 'One leg turn', 'Tall {trail} leg', 'Wall turn with speed'],
    shoulder: ['Plank row', 'Bird dog', 'Open book', 'Half kneeling turn', 'Split hands', 'Long arm punch', 'Club on your back', 'Club on back hinge'],
    elbow: ['Plank row', 'Bird dog', 'Five tees', 'Push it away', 'Long arm punch', 'Reach and turn'],
  };
  never.several = [...new Set(Object.values(never).flat())];
  const answers = [{}, { toes: 'yes', turn: 'yes' }, { balance: 'no' }, { hips: 'no', turn: 'no' }];
  for (const [sore, names] of Object.entries(never)) for (const fault of FAULTS) for (const active of ['train', 'some', 'sit']) for (const checks of answers) for (const round of [0, 2]) {
    const plan = planFor(fault.id, { active, sore, checks }, round), text = JSON.stringify(plan.sessions);
    for (const name of names) assert.ok(!text.includes(`"name":"${name}"`) && plan.drill?.name !== name, `${fault.id} ${active} ${sore}: ${name}`);
    assert.ok(plan.drill && !text.includes('full speed'), `${fault.id} ${sore}`);
    for (const id of checksFor(fault, { sore })) assert.ok(!ruledOut(CHECKS[id].skipIf, sore));
    assert.ok(plan.adapt, 'a sore spot always changes the advice');
  }
  for (const fault of FAULTS) assert.ok(!fault.drills.easy.avoid, `${fault.id}: the easy drill has to be safe for everybody`);
  for (const [area, levels] of Object.entries(EXERCISES)) assert.ok(area === 'ankles' || !levels.easy.avoid, area);
});

test('the body level follows training and self checks', () => {
  assert.equal(levelOf({ active: 'train', checks: {} }), 'medium', 'strong has to be earned');
  assert.equal(levelOf({ active: 'train', checks: { toes: 'yes', turn: 'yes' } }), 'strong');
  assert.equal(levelOf({ active: 'train', sore: 'knee', checks: { toes: 'yes', turn: 'yes' } }), 'medium');
  assert.equal(levelOf({ active: 'train', checks: { toes: 'no' } }), 'medium');
  assert.equal(levelOf({ active: 'train', checks: { toes: 'no', balance: 'no' } }), 'easy');
  assert.equal(levelOf({ active: 'sit' }), 'easy');
  assert.equal(levelOf({ active: 'sit', checks: { toes: 'yes', turn: 'yes' } }), 'medium');
  assert.equal(levelOf({}), 'medium');
  assert.equal(buildFrom(180, 65), 'lean');
  assert.equal(buildFrom(180, 78), 'medium');
  assert.equal(buildFrom(180, 100, 'some'), 'broad');
  assert.equal(buildFrom(180, 95, 'train'), 'strong');
  assert.equal(buildFrom(180, 110, 'train'), 'broad');
});

test('a missed self check makes the drill easier', () => {
  const golfer = { active: 'some', checks: {} };
  for (const fault of FAULTS) for (const id of checksFor(fault, golfer)) {
    const before = drillFor(fault, drillLevel(fault, golfer)), after = drillFor(fault, drillLevel(fault, { ...golfer, checks: { [id]: 'no' } }));
    assert.equal(after.level, 'easy');
    if (before.level !== 'easy') assert.notEqual(before.name, after.name, `${fault.id} ${id}`);
  }
});

test('stiff golfers are not asked for a tour turn', () => {
  const easy = bandOf('shoulderTurn', { view: D, body: { checks: { turn: 'no' } } }), full = bandOf('shoulderTurn', { view: D });
  assert.ok(easy.ok[0] < full.ok[0] && easy.eased);
});

test('pros: clean data and sensible matches', () => {
  assert.ok(PROS.length >= 40);
  for (const p of PROS) {
    assert.ok(p.cm >= 145 && p.cm <= 205 && ['men', 'women'].includes(p.tour) && ['left', 'right'].includes(p.plays), p.name);
    for (const id of [...p.good, ...p.not]) assert.ok(faultById(id), `${p.name}: ${id}`);
    assert.ok(p.known && p.borrow && p.leave);
  }
  const m = matchPro({ heightCm: 165, compare: 'women', handed: 'left' }, { tempo: 'smooth' }, 'sway');
  assert.ok(Math.abs(m.pro.cm - 165) <= 8 && m.pro.tour === 'women' && m.mirrored && m.others.length === 2);
  for (const heightCm of [140, 178, 215]) assert.ok(matchPro({ heightCm }, {}).pro);
  const style = styleOf(read({}, D));
  assert.ok(style.tempo && style.turn && style.hands && !style.stance);
});

test('a plan is three short sessions around one drill', () => {
  for (const fault of FAULTS) for (const active of ['train', 'some', 'sit']) {
    const plan = planFor(fault.id, { active, checks: {} });
    assert.equal(plan.sessions.length, 3);
    for (const s of plan.sessions) assert.ok(s.minutes <= 20 && s.items.length >= 3 && new Set(s.items.map((i) => i.id)).size === s.items.length);
    assert.ok(plan.moves.length >= 1 && plan.sessions[0].note);
    // Nothing that needs a wall on the range, nothing that needs grass in the living room.
    const [home, range] = plan.sessions.map((s) => JSON.stringify(s.items.find((i) => i.id === 'drill')?.steps ?? []));
    assert.ok(!/\bwall\b|mirror|door frame|cushion/i.test(range), `${fault.id} ${active}: ${range}`);
    assert.ok(!/into the (ground|grass)|tee up|hit (5|the first|a ball|a shot|a punch|small)/i.test(home), `${fault.id} ${active}: ${home}`);
  }
  assert.deepEqual(nextUp([1, 2, 3, 4]), { index: 1, round: 1 });
  assert.notEqual(planFor('sway', {}, 0).speed, planFor('sway', {}, 2).speed);
});

test('progress ignores noise, sees real change and knows when it is fixed', () => {
  const swing = (at, value, more = {}) => ({ id: at, at, view: F, club: 'iron', metrics: { sway: { value, sure: 1 } }, ...more });
  const focus = { metric: 'sway', view: F, club: 'iron', since: 5, done: [{ at: 10 }] };
  assert.equal(progressOf(focus, [swing(10, 12)]).state, 'waiting');
  assert.equal(progressOf(focus, [swing(10, 12), swing(20, 11)]).state, 'same');
  assert.equal(progressOf(focus, [swing(10, 12), swing(20, 9)]).state, 'better');
  assert.equal(progressOf(focus, [swing(10, 12), swing(20, 15)]).state, 'worse');
  assert.equal(progressOf(focus, [swing(10, 12), swing(20, 5), swing(30, 4), swing(40, 6)]).state, 'fixed');
  assert.equal(progressOf(focus, [swing(10, 6), swing(20, 1)]).state, 'better', 'inside the range is never the wrong way');
  assert.equal(steadiness([4, 5].map((value) => ({ value })), 'sway'), null);
  assert.ok(steadiness([9, 4, 5, 6].map((value) => ({ value })), 'sway').steady === false);
  assert.ok(steadiness([20, 4, 5, 6, 5, 4].map((value) => ({ value })), 'sway').steady);
  // Filmed again on the same day, before any practice: no verdict yet.
  assert.equal(progressOf({ ...focus, done: [] }, [swing(5, 9), swing(20, 12)]).state, 'waiting');
  assert.equal(progressOf({ ...focus, done: [] }, [swing(5, 12), swing(3e8, 8)]).state, 'better');
  // another view or club never mixes in
  assert.equal(progressOf(focus, [swing(10, 12), swing(20, 3, { club: 'driver' }), swing(30, 3, { view: D })]).state, 'waiting');
});

test('drawings land on the picture for every fault', () => {
  const reads = { [F]: read({}, F), [D]: read({}, D) };
  for (const fault of FAULTS) for (const view of fault.view === 'both' ? [F, D] : [fault.view]) {
    const r = reads[view], m = marksFor(fault.id, r, { frames: r.frames });
    assert.ok(r.poses[m.frame], fault.id);
    if (!['rushed'].includes(fault.id)) assert.ok(m.shapes.length && m.tag?.text, fault.id);
    const flat = JSON.stringify(m);
    assert.ok(!flat.includes('null,') || m.tag === null, `${fault.id}: ${flat.slice(0, 200)}`);
    for (const s of m.shapes) for (const p of [s.from, s.to, s.at, ...(s.points ?? [])].filter(Boolean)) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), fault.id);
  }
});

test('numbers read like sentences', () => {
  assert.equal(show('sway', 11.2), '11 cm away from the target');
  assert.equal(show('leanChange', -5.4), '5° toward the target');
  assert.equal(show('sway', 0.2), '0 cm');
  assert.equal(show('sway', 10.16, { units: 'imperial' }), '4.0 in away from the target');
  assert.equal(fine('sway', bandOf('sway', { view: F }), 1), 'up to 7 cm');
  assert.equal(fine('shift', bandOf('shift', { view: F }), -1), 'at least 4 cm toward the target');
  assert.equal(fine('tempo', bandOf('tempo')), '2 to 1 up to 5 to 1');
  for (const id of Object.keys(METRICS)) for (const view of [F, D]) {
    const b = bandOf(id, { view });
    assert.ok(b.far[0] < b.ok[0] && b.ok[0] < b.ok[1] && b.ok[1] < b.far[1], id);
    assert.equal(strayOf((b.ok[0] + b.ok[1]) / 2, b), 0);
    assert.ok(show(id, b.ok[1], { view }).length > 0);
  }
});

test('all coaching copy is clean: sides filled in, no dashes, no pronoun guesses', () => {
  const copy = JSON.stringify([FAULTS, METRICS, CHECKS, EXERCISES, SAFETY, PROS]);
  assert.ok(!/[\u2012-\u2015]| - /.test(copy), 'dash found');
  for (const text of copy.match(/"(?:[^"\\]|\\.)*"/g)) assert.ok(!/[{}]/.test(sidesIn(text, 'left')), text);
  assert.ok(!/\b(his|hers?|him|he|she)\b/i.test(copy), copy.match(/.{20}\b(his|hers?|him|he|she)\b.{10}/i)?.[0]);
});

test('how you know it works fits the drill you were given', () => {
  // Things named in "done when" have to be part of the drill itself.
  const props = ['stick', 'chair', 'box', 'tape', 'cushion', 'headcover', 'glove', 'tees', 'frame', 'wall', 'punch', 'mark'];
  for (const fault of FAULTS) for (const level of LEVELS) for (const sore of [null, 'back', 'knee', 'hip', 'shoulder']) {
    const d = drillFor(fault, level, sore), done = d.done ?? fault.done, about = [d.name, ...d.steps, d.dose].join(' ').toLowerCase();
    for (const thing of props) for (const line of [done, fault.cue]) {
      if (new RegExp(`\\b${thing}\\b`).test(line.toLowerCase()) && !/imaginary|invisible|as if/.test(line)) assert.ok(about.includes(thing) || /wall behind you/.test(line), `${fault.id} ${level}: "${line}" but the drill is ${d.name}`);
    }
  }
});

test('one page never argues with itself', () => {
  // The same number in the words and on the picture, and no praise for what is being fixed.
  for (const [options, view, want] of [
    [{ shift: 0.1, impactTilt: 38 }, F, 'tipBack'], [{ shift: -0.03, impactTilt: 26 }, F, 'hangBack'], [{ shift: 0.3, impactTilt: 36 }, F, 'lunge'],
    [{ impactBend: 20 }, D, 'posture'], [{ sway: -0.1, topTilt: 2 }, F, 'reverseTilt'],
  ]) {
    const r = read(options, view), list = triage(r), top = list[0];
    assert.equal(top?.id, want, `got ${list.map((f) => f.id)}`);
    const { metric } = { metric: top.proof[0].id }, m = marksFor(top.id, r, { frames: r.frames, metric });
    assert.equal(m.tag.text, show(metric, Math.abs(top.proof[0].value)).match(/^\S+( cm|°)?/)[0].trim(), `${want}: ${m.tag.text}`);
    const named = new Set(list.flatMap((f) => faultById(f.id).signs.map((s) => s.id)));
    for (const g of strengths(r, { faults: list })) assert.ok(!named.has(g.id), g.text);
  }
});

test('standing up is not blamed on the hips when they hardly moved', () => {
  assert.equal(triage(seen({ thrust: 7.2, bendLoss: 27, headRise: 15 }, { view: D }))[0].id, 'posture');
  assert.equal(triage(seen({ thrust: 12, bendLoss: 17, headRise: 6 }, { view: D }))[0].id, 'earlyExtension');
  // Head height alone is never the first fix.
  assert.notEqual(triage(seen({ headRise: 14 }, { view: D }))[0].level, 'P0');
});

// ---------------------------------------------------------------- why it happens

test('every fault has a reason, every reason a test, and the words are whole', () => {
  for (const fault of FAULTS) {
    const list = CAUSES[fault.id];
    assert.ok(list?.length >= 1, fault.id);
    assert.equal(new Set(list.map(([root]) => root)).size, list.length, `${fault.id}: the same reason twice`);
    for (const [id, proof, one, two, three, own] of list) {
      const steps = [one, two, three];
      assert.ok([undefined, 'own'].includes(own));
      const root = ROOTS[id];
      assert.ok(root?.name && root.test.length > 30 && steps.length === 3 && steps.every((s) => s.length > 12 && s.length < 125 && s.endsWith('.')), `${fault.id}: ${id}`);
      for (const [metric, [low, high]] of Object.entries(proof ?? {})) assert.ok(METRICS[metric] && low < high, `${fault.id} ${id}: ${metric}`);
      if (root.fix) assert.ok(faultById(root.fix), id);
    }
    assert.ok(LOOK[fault.id], `${fault.id}: the goose has to show it`);
  }
  assert.ok(FAULTS.length >= 45);
});

test('hips that never turned back are named as the reason for the push toward the ball', () => {
  // Same fault, three different backswings. The advice has to follow the backswing.
  const push = { thrust: 0.12, impactBend: 27 };
  for (const [options, want, target] of [
    [{ ...push, hipTurn: 8 }, 'hipsStuck', 'hipsStuck'],
    [{ ...push, thrustTop: 0.07 }, 'hipsAround', 'hipsInTop'],
    [{ ...push, heelUp: 0.07 }, 'toePush', 'heelJump'],
  ]) for (const handed of ['right', 'left']) {
    const r = read({ ...options, handed }, D), root = rootOf('earlyExtension', r, {});
    assert.equal(root?.id, want, whyOf('earlyExtension', r).map((w) => `${w.id} ${w.how}`).join());
    assert.equal(root.how, 'seen');
    assert.equal(targetOf('earlyExtension', root.id), target);
    assert.equal(planFor('earlyExtension', {}, 0, root.id).fault.id, target, 'the practice goes to the cause');
  }
});

test('a reason the video speaks against is not named, and one we cannot see is called a guess', () => {
  const good = read({}, D), list = whyOf('earlyExtension', good);
  assert.ok(!list.some((w) => ['hipsStuck', 'hipsAround', 'heels'].includes(w.id)), 'these hips turned');
  assert.ok(list.every((w) => w.how === 'often') && rootOf('earlyExtension', good) === null);
  assert.equal(rootOf('earlyExtension', good, { roots: { earlyExtension: 'giveUpBend' } }).how, 'told');
  assert.equal(rootOf('earlyExtension', good, { checks: { toes: 'no' } }).how, 'body');
  assert.ok(checkOf('giveUpBend').ask);
  // Nobody with a sore back is sent to turn more, whatever the reason.
  assert.equal(targetOf('earlyExtension', 'hipsStuck', { sore: 'back' }), 'earlyExtension');
});

test('a good swing gives no reason away, with any club and for both hands', () => {
  for (const view of [F, D]) for (const handed of ['right', 'left']) for (const seed of [1, 2, 3]) {
    const r = read({ handed }, view, { seed });
    for (const fault of FAULTS) if (fault.view === 'both' || fault.view === view) for (const club of ['iron', 'driver']) {
      const list = whyOf(fault.id, r, {}, club).filter((w) => ['seen', 'near'].includes(w.how));
      assert.deepEqual(list.map((w) => `${fault.id} ${w.id} ${w.proof.id} ${w.proof.value}`), [], `${view} ${handed} ${club}`);
    }
  }
});

test('what is called seen lies outside its range, and there is always something to go on', () => {
  for (const [id, look] of Object.entries(LOOK)) for (const view of faultById(id).view === 'both' ? [F, D] : [faultById(id).view]) {
    const r = read(look, view), list = whyOf(id, r);
    assert.ok(list.length >= 1, `${id}: no reason left`);
    for (const w of list) if (w.how === 'seen') assert.notEqual(strayOf(w.proof.value, bandOf(w.proof.id, { view })), 0, `${id} ${w.id}`);
  }
  // A driver stance is not too wide because an iron would want less.
  assert.ok(!whyOf('sway', read({ stance: 2, sway: 0.13 }, F), {}, 'driver').some((w) => w.id === 'wide' && w.how !== 'often'));
});

test('a tapped reason gives way when the video speaks against it, and tests spare a sore spot', () => {
  const turned = read({ thrust: 0.12, impactBend: 27 }, D);
  assert.notEqual(whyOf('earlyExtension', turned, { roots: { earlyExtension: 'hipsStuck' } })[0].id, 'hipsStuck');
  for (const [sore, words] of [['back', /touch your toes|squat|hop/i], ['knee', /squat|hop|step toward/i], ['hip', /hop|step toward|swing your \{trail\} foot out/i]]) for (const fault of FAULTS) {
    const r = read(LOOK[fault.id], fault.view === D ? D : F);
    for (const w of whyOf(fault.id, r, { sore })) assert.ok(!words.test(w.test ?? ''), `${sore} ${fault.id}: ${w.test}`);
    assert.ok(!mustRest(targetOf(fault.id, whyOf(fault.id, r, { sore })[0]?.id, { sore }), { sore }) || mustRest(fault.id, { sore }));
  }
});

test('the goose still shows the fault when the reason is added, in three different moments', () => {
  for (const fault of FAULTS) if (fault.stage !== 'setup') for (const [root] of CAUSES[fault.id]) {
    const moments = chainMoments(fault.id, root);
    assert.equal(new Set(moments).size, 3, `${fault.id} ${root}: ${moments}`);
    assert.equal(moments[2], fault.frame);
    if (['rushed', 'trailArmFold'].includes(fault.id)) continue;
    const view = fault.view === D ? D : F, r = read({ ...ROOTS[root].show, ...LOOK[fault.id] }, view), alone = read(LOOK[fault.id], view);
    // It must not disappear.
    const much = (q) => Math.max(...fault.signs.filter((s) => s.lead && q.metrics[s.id]).map((s) => strayOf(q.metrics[s.id].value, bandOf(s.id, { view })) * s.side));
    assert.ok(much(r) > 0.2 * much(alone), `${fault.id} because ${root}: ${much(r).toFixed(2)} of ${much(alone).toFixed(2)}`);
  }
});

test('the middle one of the skilled golfers we measured is fine by our ranges', () => {
  for (const [id, { skilled, hobby }] of Object.entries(MEASURED)) {
    assert.equal(strayOf(skilled[1], bandOf(id, { view: D })), 0, id);
    for (const g of [skilled, hobby].filter(Boolean)) assert.ok(g[0] <= g[1] && g[1] <= g[2] && g[3] >= 5, id);
  }
  // The reason behind early extension shows in real golfers too: less room behind them, hips closer at the top.
  assert.ok(MEASURED.hipDepth.hobby[1] < MEASURED.hipDepth.skilled[1] && MEASURED.thrustTop.hobby[1] > MEASURED.thrustTop.skilled[1]);
});
