// What we keep has to be whole. A damaged backup must never leave a broken page behind.

import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateSwing, filmSwing } from '../src/sim/golfer.js';
import { readSwing } from '../src/engine/read.js';

const shelf = new Map();
globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => shelf.set(k, v) };
shelf.set('c-swing', JSON.stringify({ profile: { heightCm: 'tall', club: 'putter', sore: 'back', checks: { toes: 'no', magic: 'yes' }, coach: 'duck', asked: true }, focus: { fault: 'gone', metric: 'sway' } }));
const { settings, soundSwing, importAll, allSwings, exportAll, dropAll, keep } = await import('../src/store.js');

const read = readSwing(filmSwing(simulateSwing({ sway: 0.1 }), 'face_on', { fps: 60 }).frames);
const swing = JSON.parse(JSON.stringify({
  id: 'a-0', at: 1.79e12, heightCm: 178, view: 'face_on', club: 'iron', sample: false, setup: read.setup, metrics: read.metrics, poses: read.poses, ruler: read.ruler,
  toTarget: read.toTarget, toBall: read.toBall, quality: read.quality, found: { events: read.found.events, notes: [], framesInDown: 15 },
  size: { width: 720, height: 1280 }, box: { x: 0, y: 0, w: 700, h: 900 }, hands: [{ t: 1, image: { 15: { x: 1, y: 2 }, 16: { x: 1, y: 2 } } }], shots: { top: 'data:image/jpeg;base64,/9j/4A==' },
}));
const file = (swings, more = {}) => new Blob([JSON.stringify({ app: 'c-swing', version: 1, swings, ...more })]);

test('damaged settings fall back to the defaults, one by one', () => {
  assert.deepEqual([settings.profile.heightCm, settings.profile.club, settings.profile.sore, settings.profile.coach, settings.profile.asked], [175, 'iron', 'back', 'white', true]);
  assert.deepEqual(settings.profile.checks, { toes: 'no' });
  assert.equal(settings.focus, null);
});

test('a whole swing is accepted, and every hole is noticed', () => {
  assert.ok(soundSwing(swing));
  for (const key of ['id', 'at', 'heightCm', 'view', 'club', 'setup', 'metrics', 'poses', 'ruler', 'toTarget', 'toBall', 'quality', 'found', 'size', 'box', 'hands', 'shots']) {
    const { [key]: _, ...holed } = swing;
    assert.ok(!soundSwing(holed), `without ${key}`);
  }
  assert.ok(!soundSwing({ ...swing, poses: { address: 1, top: 1, impact: 1 } }));
  assert.ok(!soundSwing({ ...swing, metrics: { unheard: { value: 1, sure: 1 } } }));
  assert.ok(!soundSwing({ ...swing, metrics: { sway: { value: null, sure: 1 } } }));
});

test('a backup comes back whole, and a bad one changes nothing', async () => {
  await assert.rejects(importAll(new Blob(['{'])));
  await assert.rejects(importAll(file([swing, { ...swing, id: 'b-0', poses: {} }])));
  await assert.rejects(importAll(file([{ ...swing, shots: { top: 'data:text/html;base64,PGI+' } }])));
  assert.equal((await allSwings()).length, 0);
  assert.equal(await importAll(file([swing], { settings: { focus: { fault: 'sway', metric: 'sway', view: 'face_on', club: 'iron', handed: 'right', since: 1, done: [] } } })), 1);
  assert.equal(await importAll(file([swing])), 0, 'the same swing is not doubled');
  assert.equal(settings.focus.fault, 'sway');
  const [kept] = await allSwings();
  assert.ok(kept.shots.top instanceof Blob && kept.shots.top.type === 'image/jpeg');
});

test('a swing saved by another version stays, without the numbers this one does not know', async () => {
  const older = { ...swing, id: 'older', metrics: { ...swing.metrics, gone: { value: 1, sure: 1 } } };
  assert.equal(await importAll(file([older])), 1);
  const back = (await allSwings()).find((s) => s.id === 'older');
  assert.ok(back && back.metrics.sway && !back.metrics.gone);
});

test('deleting everything takes the chosen reasons along', async () => {
  settings.profile.roots = { earlyExtension: 'hipsStuck' };
  keep();
  await dropAll().catch(() => {});
  assert.deepEqual(settings.profile.roots, {});
  assert.ok(!shelf.get('c-swing').includes('hipsStuck'));
});
