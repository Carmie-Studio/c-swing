// The answer key: a simulated golfer whose swing we know exactly. We dial in a fault,
// film it with a virtual phone, add the kind of noise a pose model has, and check that
// the engine reads back what we put in.

import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateSwing, filmSwing } from '../src/sim/golfer.js';
import { readSwing } from '../src/engine/read.js';
import { findEvents, findSwings, pickSwing, handTrack, swingWindow, SwingNotFound } from '../src/engine/phases.js';
import { sampleTimes } from '../src/track.js';

const NOISE = { noisePx: 3, noiseM: 0.012 };

function read(options, view, { fps = 60, noise = NOISE, camera, events } = {}) {
  const swing = simulateSwing(options);
  const film = filmSwing(swing, view, { fps, ...noise, camera });
  return { swing, film, ...readSwing(film.frames, { heightCm: swing.params.height * 100, events }) };
}
const value = (r, id) => r.metrics[id].value;
const near = (got, want, tolerance, what) => assert.ok(Math.abs(got - want) <= tolerance, `${what}: got ${got.toFixed(2)}, wanted ${want} give or take ${tolerance}`);

test('finds start, top, impact and finish at any frame rate, both views, both hands', () => {
  for (const handed of ['right', 'left']) for (const view of ['face_on', 'down_the_line']) for (const fps of [30, 60, 120, 240]) {
    const { swing, found } = read({ handed }, view, { fps });
    const where = `${handed} ${view} ${fps} fps`;
    near(found.events.start, swing.events.start, 0.07, `${where} start`);
    near(found.events.top, swing.events.top, 0.04, `${where} top`);
    near(found.events.impact, swing.events.impact, 0.015, `${where} impact`);
    near(found.events.finish, swing.events.finish, 0.12, `${where} finish`);
  }
});

test('works out the camera view and which hand the golfer plays', () => {
  for (const handed of ['right', 'left']) for (const view of ['face_on', 'down_the_line']) {
    const { setup } = read({ handed }, view, { fps: 30 });
    assert.equal(setup.view, view);
    assert.equal(setup.handed, handed);
    assert.ok(setup.offAngle < 12);
  }
});

test('says how far the camera is from the ideal spot', () => {
  const { setup } = read({}, 'face_on', { camera: { yaw: 25 } });
  assert.equal(setup.view, 'face_on');
  near(setup.offAngle, 25, 8, 'angle');
});

test('slow motion clips give the same tempo', () => {
  const swing = simulateSwing();
  const film = filmSwing(swing, 'face_on', { fps: 240, ...NOISE });
  const slowed = film.frames.map((f) => ({ ...f, t: f.t * 8 })); // 240 fps played back at 30
  const normal = readSwing(film.frames).metrics.tempo.value;
  near(readSwing(slowed).metrics.tempo.value, normal, 0.15, 'tempo');
});

test('measures side to side faults in centimetres from the front', () => {
  const good = read({}, 'face_on'), bad = read({ sway: 0.10, topTilt: -6, shift: 0.0, impactTilt: 22 }, 'face_on');
  near(value(good, 'sway'), 0, 2, 'sway of a good swing');
  near(value(bad, 'sway'), 10, 2.5, 'sway');
  near(value(good, 'leanChange'), 3 - 4, 2, 'lean of a good swing');
  near(value(bad, 'leanChange'), -6 - 4, 2.5, 'reverse tilt');
  assert.ok(value(good, 'shift') - value(bad, 'shift') > 5, 'hanging back shows');
  assert.ok(value(bad, 'headBehind') > value(good, 'headBehind') + 8, 'head stays back');
});

test('measures posture faults from down the line', () => {
  const good = read({}, 'down_the_line'), bad = read({ thrust: 0.09, impactBend: 20, overTheTop: 0.15 }, 'down_the_line');
  near(value(good, 'bend'), 36, 3, 'bend at address');
  near(value(good, 'knee'), 24, 4, 'knee flex');
  near(value(good, 'thrust'), -1, 2, 'hips of a good swing');
  near(value(bad, 'thrust'), 9, 2, 'hips toward the ball');
  assert.ok(value(bad, 'bendLoss') > value(good, 'bendLoss') + 8, 'standing up shows');
  assert.ok(value(bad, 'handsOut') > value(good, 'handsOut') + 10, 'over the top shows');
  near(value(good, 'shoulderTurn'), 92, 10, 'shoulder turn');
  near(value(read({ shoulderTurn: 60, hipTurn: 25 }, 'down_the_line'), 'shoulderTurn'), 60, 10, 'short turn');
});

test('left handers get the same numbers as right handers', () => {
  for (const view of ['face_on', 'down_the_line']) {
    const fault = { sway: 0.07, topTilt: -3, thrust: 0.06, impactBend: 24, throughElbow: 60 };
    const right = read({ ...fault, handed: 'right' }, view, { noise: {} }), left = read({ ...fault, handed: 'left' }, view, { noise: {} });
    assert.deepEqual(Object.keys(left.metrics).sort(), Object.keys(right.metrics).sort());
    for (const id of Object.keys(right.metrics)) near(value(left, id), value(right, id), 0.6, `${view} ${id}`);
  }
});

test('size in the picture does not change the numbers', () => {
  const close = read({ sway: 0.08 }, 'face_on', { camera: { width: 1080, height: 1920 } });
  const far = read({ sway: 0.08 }, 'face_on', { camera: { width: 1080, height: 1920, distance: 6 } });
  near(value(close, 'sway'), value(far, 'sway'), 1.5, 'sway');
});

test('picks the real shot when there is a practice swing first', () => {
  const gentle = filmSwing(simulateSwing({ back: 1.1, down: 0.42, through: 0.9 }), 'face_on', { fps: 60, ...NOISE }).frames;
  const real = filmSwing(simulateSwing(), 'face_on', { fps: 60, ...NOISE, seed: 9 }).frames;
  // In between, the golfer lowers the club and settles over the ball for a while.
  const last = gentle[gentle.length - 1], blend = (a, b, k) => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k, z: p.z, v: p.v }));
  const settle = Array.from({ length: 150 }, (_, i) => {
    const k = Math.min(1, (i + 1) / 80);
    return { t: last.t + (i + 1) / 60, image: blend(last.image, real[0].image, k), world: blend(last.world, real[0].world, k) };
  });
  const offset = settle[settle.length - 1].t + 1 / 60;
  const clip = [...gentle, ...settle, ...real.map((f) => ({ ...f, t: f.t + offset }))];
  const rough = handTrack(clip.filter((_, i) => i % 4 === 0), { raw: true });
  const swings = findSwings(rough);
  assert.equal(swings.length, 2);
  const win = swingWindow(rough, pickSwing(swings));
  const { events } = findEvents(clip.filter((f) => f.t >= win.from && f.t <= win.to));
  near(events.impact, offset + simulateSwing().events.impact, 0.03, 'impact of the second swing');
});

test('a clip without a swing is refused, not guessed', () => {
  const standing = filmSwing(simulateSwing(), 'face_on', { fps: 30, ...NOISE, to: 0.6 }).frames;
  assert.throws(() => findEvents(standing), (e) => e instanceof SwingNotFound && e.reason === 'no_swing');
  assert.throws(() => findEvents(standing.slice(0, 5)), (e) => e.reason === 'too_short');
});

test('a clip that starts mid swing is stopped before any coaching', () => {
  const swing = simulateSwing();
  const { frames } = filmSwing(swing, 'face_on', { fps: 60, ...NOISE, from: swing.events.start + 0.55 });
  const { quality } = readSwing(frames);
  assert.ok(quality.stop.includes('starts_late'), JSON.stringify(quality));
});

test('a tidy clip raises no complaints and an odd angle does', () => {
  assert.deepEqual(read({}, 'face_on').quality, { stop: [], warn: [] });
  assert.ok(read({}, 'face_on', { camera: { yaw: 30 } }).quality.warn.includes('off_angle'));
});

test('looks closest where the club is fastest and never asks for a frame twice', () => {
  const win = { from: 1, to: 4, fast: { from: 2, to: 2.6 } };
  const times = sampleTimes(win, 120);
  assert.equal(new Set(times).size, times.length);
  const inside = times.filter((t) => t >= 2 && t < 2.6).length / 0.6, outside = times.filter((t) => t < 2).length;
  assert.ok(inside > outside * 1.2);
});

test('moments marked by hand give nearly the same numbers as the search', () => {
  for (const view of ['face_on', 'down_the_line']) {
    const swing = simulateSwing({ sway: 0.08, thrust: 0.05 });
    const { frames } = filmSwing(swing, view, { fps: 60, noisePx: 2, noiseM: 0.01 });
    const found = readSwing(frames);
    const { start, top, impact, finish } = found.found.events;
    const byHand = readSwing(frames, { moments: { address: start - 0.15, top, impact, finish } });
    assert.ok(Math.abs(byHand.metrics.tempo.value - found.metrics.tempo.value) < 0.35);
    for (const id of ['sway', 'leanChange', 'thrust', 'bend']) {
      if (found.metrics[id]) assert.ok(Math.abs(byHand.metrics[id].value - found.metrics[id].value) < 1.5, id);
    }
  }
  const { frames } = filmSwing(simulateSwing(), 'face_on');
  assert.throws(() => readSwing(frames, { moments: { address: 2, top: 1, impact: 1.5 } }), SwingNotFound);
});

test('a phone that stands a bit to the side does not invent faults', () => {
  for (const handed of ['right', 'left']) for (const yaw of [-20, -10, 0, 10, 20]) {
    const from = (view, options) => readSwing(filmSwing(simulateSwing({ handed, ...options }), view, { fps: 60, camera: { yaw } }).frames);
    const front = from('face_on', { sway: 0.05 }), behind = from('down_the_line', { thrust: 0.03, shift: 0.1 });
    assert.equal(front.setup.handed, handed);
    assert.equal(behind.setup.handed, handed);
    assert.ok(Math.abs(front.metrics.leanChange.value - (3 - 4)) < 2, `lean ${yaw}: ${front.metrics.leanChange.value}`);
    assert.ok(Math.abs(front.metrics.sway.value - 5) < 1.5, `sway ${yaw}: ${front.metrics.sway.value}`);
    if (front.metrics.addressTilt) assert.ok(Math.abs(front.metrics.addressTilt.value - 4) < 2.5, `address ${yaw}: ${front.metrics.addressTilt.value}`);
    assert.ok(Math.abs(behind.metrics.thrust.value - 3) < 1.5, `thrust ${yaw}: ${behind.metrics.thrust.value}`);
  }
});

test('filmed from the target side, the playing hand is still right', () => {
  for (const handed of ['right', 'left']) {
    const swing = simulateSwing({ handed, thrust: 0.03, shift: 0.1 });
    const r = readSwing(filmSwing(swing, 'down_the_line', { fps: 60, camera: { yaw: 180 } }).frames);
    assert.equal(r.setup.view, 'down_the_line');
    assert.equal(r.setup.handed, handed);
    assert.ok(r.quality.warn.includes('from_target'));
    assert.ok(Math.abs(r.metrics.thrust.value - 3) < 1.5 && r.metrics.shoulderTurn.value > 60);
  }
});

test('slow motion that starts half way through the backswing is not called a fault', () => {
  const swing = simulateSwing(), E = swing.events, film = filmSwing(swing, 'face_on', { fps: 240, noisePx: 2, noiseM: 0.01 }).frames;
  for (const from of [0.9, 1.1, 1.3]) {
    // Normal speed until `from`, then eight times slower, as an iPhone does it.
    const frames = film.filter((f, i) => f.t >= from || i % 8 === 0).map((f) => ({ ...f, t: f.t < from ? f.t : from + (f.t - from) * 8 }));
    const r = readSwing(frames);
    assert.deepEqual(r.quality.stop, [], `from ${from}: tempo ${r.metrics.tempo.value.toFixed(1)}`);
    assert.ok(r.metrics.tempo.sure < 0.66 && Math.abs(r.metrics.leanChange.value + 1) < 2);
    assert.ok(E.top > 1.3);
  }
});

test('a clip that starts when the club is already on its way is refused', () => {
  const { frames } = filmSwing(simulateSwing(), 'face_on', { fps: 60, noisePx: 2, noiseM: 0.01 });
  for (const share of [0.6, 0.7, 0.8]) assert.ok(readSwing(frames.filter((f) => f.t > 0.7 + share * 0.8)).quality.stop.includes('starts_late'), `${share}`);
});

test('a number no body can do means we misread the clip, not that the golfer is odd', () => {
  const read = (options) => readSwing(filmSwing(simulateSwing(options), 'face_on', { fps: 60, noisePx: 2, noiseM: 0.01 }).frames).quality.stop;
  assert.deepEqual(read({ sway: 0.18 }), [], 'a big slide is a fault');
  assert.deepEqual(read({ sway: 0.4 }), ['misread'], 'forty centimeters is a mistake of ours');
  const aside = filmSwing(simulateSwing({ sway: 0.3 }), 'face_on', { fps: 60, noisePx: 2, noiseM: 0.01, camera: { yaw: 47 } }).frames;
  assert.equal(readSwing(aside).quality.stop[0], 'bad_angle', 'the phone in the wrong spot is the better reason');
});
