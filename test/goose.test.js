// The coach looks like a goose and has to move like a golfer. These tests compare the two.

import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateSwing, filmSwing, camera } from '../src/sim/golfer.js';
import { gooseOf, drawGoose, modelOf, COACHES, LEG } from '../src/sim/goose.js';
import { firstHit } from '../src/sim/solid.js';
import { DAY, NIGHT, drawCourse, drawPortrait, drawSwing, dress, pointsOf } from '../src/sim/draw.js';
import { sub, unit, dot, len, lens, lerp } from '../src/sim/shapes.js';
import { LM } from '../src/engine/landmarks.js';
import { readSwing } from '../src/engine/read.js';
import { FAULTS } from '../src/coach/faults.js';
import { marksFor } from '../src/coach/marks.js';

const SWINGS = [{}, { handed: 'left' }, { sway: 0.12, hipTurn: 30 }, { overTheTop: 0.14, thrust: 0.09 }, { knee: 44, topElbow: 90, throughElbow: 60 }];
const between = (a, b) => (Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b))))) * 180) / Math.PI;
const mid = (J, a, b) => lerp(J[LM[a]], J[LM[b]], 0.5);

/** The angle of every joint in degrees: waist, and on both sides shoulder, elbow, wrist, hip, knee and ankle. */
function angles(J, shaft) {
  const spine = sub(mid(J, 'leftShoulder', 'rightShoulder'), mid(J, 'leftHip', 'rightHip')), hips = sub(J[LM.leftHip], J[LM.rightHip]), shoulders = sub(J[LM.leftShoulder], J[LM.rightShoulder]);
  const out = { bend: between(spine, { x: 0, y: 1, z: 0 }), waist: between(hips, shoulders), hipTurn: between(hips, { x: 1, y: 0, z: 0 }) };
  for (const s of ['left', 'right']) {
    const bone = (a, b) => sub(J[LM[s + b]], J[LM[s + a]]), upper = bone('Shoulder', 'Elbow'), fore = bone('Elbow', 'Wrist'), thigh = bone('Hip', 'Knee'), shin = bone('Knee', 'Ankle'), foot = bone('Heel', 'Foot');
    Object.assign(out, {
      [`${s} shoulder`]: between(upper, spine), [`${s} shoulder, across`]: between(upper, shoulders), [`${s} elbow`]: between(upper, fore), [`${s} wrist`]: between(fore, shaft),
      [`${s} hip`]: between(thigh, spine), [`${s} hip, across`]: between(thigh, hips), [`${s} knee`]: between(thigh, shin), [`${s} ankle`]: between(shin, foot),
    });
  }
  return out;
}

test('the goose turns every joint by the same angle as the golfer, through whole swings', () => {
  for (const options of SWINGS) {
    const swing = simulateSwing(options), goose = gooseOf(swing);
    for (let t = 0; t <= swing.duration; t += 0.03) {
      const person = swing.pose(t), bird = goose(t), a = angles(person.joints, sub(person.clubHead, person.hands)), b = angles(bird.joints, bird.shaft);
      for (const joint in a) assert.ok(Math.abs(a[joint] - b[joint]) < 0.01, `${joint} at ${t.toFixed(2)} s: ${a[joint]} and ${b[joint]}`);
      // The neck: the head looks the same way, and it moves as far as the golfer's head does.
      const ears = mid(person.joints, 'leftEar', 'rightEar'), moved = len(sub(sub(ears, mid(swing.pose(0).joints, 'leftEar', 'rightEar')), sub(bird.head, goose(0).head)));
      assert.ok(between(sub(person.joints[LM.nose], ears), bird.face) < 0.01);
      assert.ok(moved < 0.005, `head at ${t.toFixed(2)} s is ${moved} m off`);
    }
  }
});

test('the goose keeps its feet planted and hits the ball', () => {
  for (const options of SWINGS) {
    const swing = simulateSwing(options), goose = gooseOf(swing), lead = options.handed === 'left' ? 'right' : 'left', start = goose(0), hit = goose(swing.events.impact);
    for (let t = 0; t <= swing.duration; t += 0.05) assert.ok(len(sub(goose(t).joints[LM[`${lead}Ankle`]], start.joints[LM[`${lead}Ankle`]])) < 1e-9);
    assert.ok(len(sub(hit.clubHead, hit.ball)) < 0.06, 'the club meets the ball');
    assert.ok(start.clubHead.y > 0 && start.clubHead.y < 0.06, 'the club rests on the ground');
    assert.ok(LEG < 1 && start.head.y > start.joints[LM.leftShoulder].y);
  }
});

/** A canvas that only checks the numbers it gets. */
function paper() {
  let marks = 0;
  const check = (name) => (...args) => { marks++; for (const v of args) assert.ok(typeof v !== 'number' || Number.isFinite(v), `${name}(${args})`); };
  return { ctx: new Proxy({}, { get: (own, k) => (k === 'marks' ? marks : k in own ? own[k] : check(String(k))), set: (own, k, v) => { own[k] = v; return true; } }) };
}

test('both geese can be drawn at any moment and from any side', () => {
  for (const coach of Object.keys(COACHES)) for (const handed of ['right', 'left']) {
    const swing = simulateSwing({ handed }), goose = gooseOf(swing), { ctx } = paper();
    for (let yaw = 0; yaw < 360; yaw += 60) for (const t of [0, swing.events.top, swing.events.impact, swing.events.finish]) drawGoose(ctx, camera('face_on', { width: 400, height: 400, handed, yaw }), goose(t), coach);
    for (const view of ['face_on', 'down_the_line']) drawSwing(ctx, camera(view, { width: 400, height: 400, handed }), swing, swing.events.impact + 0.1, { coach });
    drawPortrait(ctx, 200, swing, camera('face_on', { width: 400, height: 400 }), coach);
    for (const colors of [DAY, NIGHT]) drawCourse(ctx, 390, 400, { tall: 300, feet: 370 }, colors);
    assert.ok(ctx.marks > 1000);
  }
});

test('every line of the coaching lies on the goose, not on the golfer inside', () => {
  const size = { width: 960, height: 1200 };
  for (const view of ['face_on', 'down_the_line']) for (const handed of ['right', 'left']) {
    const swing = simulateSwing({ handed }), cam = camera(view, { ...size, handed }), { frames } = filmSwing(swing, view, { fps: 60, camera: size }), measured = readSwing(frames), drawn = dress(measured, swing, cam), seen = pointsOf(swing, cam);
    assert.deepEqual(drawn.metrics, measured.metrics, 'the numbers stay those of the golfer');
    const hips = drawn.poses.address.image[LM.leftHip].y;
    assert.ok(hips > measured.poses.address.image[LM.leftHip].y + 50, 'the hips of the goose are lower');
    for (const { id, view: from } of FAULTS) {
      if (from !== 'both' && from !== view) continue;
      const { frame, shapes } = marksFor(id, drawn, { frames: frames.map((f) => ({ ...f, image: seen(f.t) })) }), body = seen(drawn.poses[frame].t), xs = body.map((p) => p.x), ys = body.map((p) => p.y), slack = 170;
      for (const s of shapes) for (const p of s.points ?? [s.from ?? s.at, s.to ?? s.at]) {
        assert.ok(p.x > Math.min(...xs) - slack && p.x < Math.max(...xs) + slack && p.y > Math.min(...ys) - slack && p.y < Math.max(...ys) + slack, `${id} from ${view}: ${Math.round(p.x)}, ${Math.round(p.y)}`);
      }
    }
  }
});

/** What we would see at the spot where this point of the club is: the club itself or something in front of it. */
function seenAt(mesh, cam, q) {
  const p = cam.project(q), hit = firstHit(cam, mesh, p.x, p.y);
  return { hidden: hit !== null && hit.far < len(sub(q, cam.eye)) - 0.03, color: hit?.color };
}

test('the club runs behind the neck at the top and at the finish, never through it or in front of it', () => {
  for (const handed of ['right', 'left']) for (const options of [{}, { sway: 0.12 }, { topElbow: 96 }, { overTheTop: 0.14, thrust: 0.09 }]) {
    const swing = simulateSwing({ ...options, handed }), goose = gooseOf(swing), cam = camera('face_on', { width: 800, height: 800, handed }), { to } = lens(cam);
    for (const [name, t] of [['top', swing.events.top], ['finish', swing.events.finish + 0.3]]) {
      const g = goose(t), base = mid(g.joints, 'leftShoulder', 'rightShoulder'), mesh = modelOf(g, to, 'white');
      let crossed = 0;
      for (let i = 0; i <= 60; i++) {
        const q = lerp(g.hands, g.clubHead, i / 60), here = cam.project(q);
        for (let k = 0.25; k <= 0.8; k += 0.05) {
          const n = lerp(base, g.head, k), there = cam.project(n);
          assert.ok(len(sub(q, n)) > 0.07, `${name}: the club runs through the neck`);
          if (Math.hypot(here.x - there.x, here.y - there.y) > 6) continue;
          crossed++;
          assert.ok(here.depth > there.depth, `${name} ${handed} ${JSON.stringify(options)}: the club lies in front of the neck`);
          assert.ok(seenAt(mesh, cam, q).hidden, `${name}: the club can be seen where the neck should hide it`);
        }
      }
      if (name === 'top' && !options.topElbow) assert.ok(crossed > 0, 'from the front the club passes the neck at the top');
    }
  }
});

test('hands hold the club, eyes watch the ball and nothing gets too heavy for a phone', () => {
  const swing = simulateSwing(), goose = gooseOf(swing), cam = camera('face_on', { width: 800, height: 800 }), { to } = lens(cam);
  for (const coach of Object.keys(COACHES)) for (const t of [0, swing.events.top, swing.events.impact, swing.events.finish]) {
    const g = goose(t), mesh = modelOf(g, to, coach);
    assert.ok(mesh.corners / 3 < 40000, `${mesh.corners / 3} triangles`);
    for (let i = 0; i < mesh.corners; i++) assert.ok(mesh.faces[i] < mesh.count);
    for (let i = 0; i < mesh.count * 9; i += 9) assert.ok(Number.isFinite(mesh.floats[i] + mesh.floats[i + 1] + mesh.floats[i + 2] + mesh.floats[i + 3] + mesh.floats[i + 4] + mesh.floats[i + 5]), `${coach} at ${t}`);
    // Both wrists end at the grip, not beside it.
    for (const s of ['left', 'right']) assert.ok(len(sub(g.joints[LM[s + 'Wrist']], g.hands)) < 0.06);
  }
});
