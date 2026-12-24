// A simulated golfer.
//
// Two jobs:
//   1. The "Try a sample swing" button, so nobody needs a video to see the app work.
//   2. The answer key for the tests. We dial in a fault (say 9 cm of sway), film the
//      figure with a virtual camera, and check that the engine measures 9 cm.
//
// Axes in metres: x toward the target, y up, z toward the ball.
// The golfer is right handed and faces +z. Left handers are a mirror image.

import { LM } from '../engine/landmarks.js';
import { RAD, clamp } from '../engine/geometry.js';
import { V, add, sub, mul as scale, dot, cross, len, unit } from './shapes.js';

/** Every knob, with the values of a tidy tour style iron swing. */
export const GOOD_SWING = {
  height: 1.78,
  handed: 'right',
  // timing, seconds
  still: 0.7, back: 0.8, down: 0.265, through: 0.6, hold: 0.8,
  // address
  stance: 1.35,        // ankle distance divided by shoulder joint distance
  bend: 36,            // forward bend of the trunk, degrees from vertical
  knee: 24,            // knee flex, degrees
  addressTilt: 4,      // trunk lean away from the target, degrees
  // top of the backswing
  sway: 0.0,           // pelvis drift away from the target, metres
  topTilt: 3,          // trunk lean away from the target. Negative is reverse spine
  shoulderTurn: 92,
  hipTurn: 46,
  topElbow: 10,        // lead elbow bend, degrees
  topBend: 34,         // forward bend at the top
  trailKneeLoss: 6,    // how much the trail knee straightens, degrees
  topReach: 1,         // 1 is a full backswing, 0.6 is short
  // downswing and impact
  overTheTop: 0,       // metres the hands are thrown toward the ball in transition
  shift: 0.075,        // pelvis shift toward the target at impact, metres
  thrust: -0.01,       // pelvis move toward the ball at impact, metres
  impactBend: 34,      // forward bend at impact
  impactTilt: 13,      // trunk lean away from the target at impact
  hipOpen: 42, chestOpen: 28,
  impactElbow: 8,
  // through and finish
  throughElbow: 18,    // lead elbow bend with the arms at waist height after impact
  finishShift: 0.19,   // pelvis over the lead foot at the finish, metres
  finishTilt: 4,
  wobble: 0,           // loss of balance while holding the finish, metres
  // where faults begin
  toes: 0,             // body over the toes (plus) or the heels (minus) at address, metres
  reach: 0,            // hands further from the body (plus) or closer (minus) at address
  thrustTop: 0,        // pelvis already moved toward the ball at the top, metres
  tipIn: 0,            // whole upper body tips toward the ball by the top, metres
  trailKneeOut: 0,     // trail knee outside its foot at the top, metres
  leadKneeIn: 0,       // lead knee diving in at the top
  leadKneeOut: 0,      // lead knee past its foot at impact
  kneeStraight: 0,     // 1 is a trail leg that locks at the top
  kneeSit: 0,          // 1 is a trail leg that sits down at the top
  hipLate: 0,          // 1 is hips that wait for the arms
  handsBehind: 0,      // hands that do not get ahead of the ball, metres
  handsIn: 0,          // hands taken inside early (plus) or pushed outside (minus)
  elbowFly: 0,         // 1 is a trail elbow that points behind the golfer at the top
  armsHigh: 0,         // 1 is a backswing that runs on after the body has stopped
  heelUp: 0,           // extra height of the trail heel at impact, metres
  finishTurn: 96,      // chest turned to the target at the finish, degrees
};

/** Smooth curve through key values that never overshoots (Fritsch Carlson). */
function curve(ts, vs) {
  const n = ts.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]));
  m[0] = 0; m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i];
      const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (t) => {
    if (t <= ts[0]) return vs[0];
    if (t >= ts[n - 1]) return vs[n - 1];
    let i = 0;
    while (t > ts[i + 1]) i++;
    const h = ts[i + 1] - ts[i], k = (t - ts[i]) / h, k2 = k * k, k3 = k2 * k;
    return vs[i] * (2 * k3 - 3 * k2 + 1) + h * m[i] * (k3 - 2 * k2 + k)
      + vs[i + 1] * (-2 * k3 + 3 * k2) + h * m[i + 1] * (k3 - k2);
  };
}

/** Two bone limb: where the elbow or knee goes, bending toward `pole`. */
function joint(root, tip, a, b, pole) {
  const d = sub(tip, root);
  const L = clamp(len(d), Math.abs(a - b) + 1e-4, a + b - 1e-5);
  const dir = unit(d);
  const along = (a * a - b * b + L * L) / (2 * L);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const side = unit(sub(pole, scale(dir, dot(pole, dir))));
  return add(add(root, dir, along), side, out);
}

const reach = (a, b, flexDeg) => Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(flexDeg * RAD));

export function simulateSwing(options = {}) {
  const p = { ...GOOD_SWING, ...options };
  const H = p.height;
  const B = {
    thigh: 0.245 * H, shank: 0.246 * H, ankle: 0.039 * H, trunk: 0.288 * H,
    upperArm: 0.172 * H, forearm: 0.157 * H,
    shoulder: 0.102 * H, hip: 0.056 * H, // half widths, joint centre to joint centre
  };

  // Key moments
  const t0 = p.still, tTop = t0 + p.back, tHit = tTop + p.down, tFin = tHit + p.through;
  const end = tFin + p.hold;
  const tk = [0, t0, t0 + 0.34 * p.back, t0 + 0.64 * p.back, tTop, tTop + 0.55 * p.down, tHit, tHit + 0.13, tHit + 0.3, tFin, end];
  const key = (...v) => curve(tk, v);
  const r = p.topReach;

  const legLen = reach(B.thigh, B.shank, p.knee);
  const halfStance = p.stance * B.shoulder;
  const hipBack = -(0.3 * B.trunk * Math.sin(p.bend * RAD) + 0.02 * H);
  const drop = Math.hypot(halfStance - B.hip, hipBack);
  const hipY = B.ankle + Math.sqrt(Math.max(0.01, legLen * legLen - drop * drop));

  const px = key(0, 0, -p.sway * 0.45, -p.sway * 0.85, -p.sway, p.shift * 0.55 * (1 - p.hipLate) - p.sway * 0.8 * p.hipLate, p.shift, p.shift + 0.02, p.finishShift * 0.8, p.finishShift, p.finishShift);
  const pz = key(0, 0, p.thrustTop * 0.3, 0.002 + p.thrustTop * 0.7, p.thrustTop, p.thrust * 0.45, p.thrust, p.thrust * 1.05, p.thrust * 0.8 + 0.01, 0.03, 0.03);
  const rise = Math.max(0, p.thrust) * 0.5;
  const top = 0.05 * p.kneeStraight - 0.085 * p.kneeSit, py = key(0, 0, -0.002 + top * 0.3, -0.014 + top * 0.8, -0.022 + top, -0.02 + top * 0.5, 0.006 + rise, 0.02 + rise, 0.035 + rise, 0.045, 0.045);
  const hipYaw = key(0, 0, -p.hipTurn * 0.25, -p.hipTurn * 0.72, -p.hipTurn, -p.hipTurn * 0.1, p.hipOpen, p.hipOpen + 14, 74, 84, 84);
  const chestYaw = key(0, 0, -p.shoulderTurn * 0.34, -p.shoulderTurn * 0.76, -p.shoulderTurn, -p.shoulderTurn * 0.5, p.chestOpen, p.chestOpen + 26, p.finishTurn * 0.85, p.finishTurn, p.finishTurn);
  const bend = key(p.bend, p.bend, p.bend, (p.bend + p.topBend) / 2, p.topBend, (p.topBend + p.impactBend) / 2, p.impactBend, p.impactBend * 0.85, 14, 2, 2);
  const tilt = key(p.addressTilt, p.addressTilt, p.addressTilt, (p.addressTilt + p.topTilt) / 2, p.topTilt, (p.topTilt + p.impactTilt) / 2, p.impactTilt, p.impactTilt + 3, p.finishTilt + 4, p.finishTilt, p.finishTilt);
  const leadElbow = key(6, 6, 5, 6, p.topElbow, (p.topElbow + p.impactElbow) / 2, p.impactElbow, p.throughElbow, 70, 112, 112);
  // A folding lead arm sticks its elbow out toward the target (the chicken wing).
  const wing = key(0, 0, 0, 0, 0, 0, 0.3, 1, 0.5, 0, 0), winged = clamp((p.throughElbow - 25) / 25, 0, 1);
  const headYaw = key(0, 0, -4, -10, -16, -10, -4, 6, 50, 84, 84);
  const trailLift = key(0, 0, 0, 0, 0, 0.006 + p.heelUp * 0.5, 0.028 + p.heelUp, 0.055, 0.1, 0.14, 0.14);
  const tip = key(0, 0, p.tipIn * 0.3, p.tipIn * 0.7, p.tipIn, p.tipIn, p.tipIn * 0.6, 0, 0, 0, 0), kneeOut = key(0, 0, p.trailKneeOut * 0.3, p.trailKneeOut * 0.8, p.trailKneeOut, p.trailKneeOut * 0.4, 0, 0, 0, 0, 0), fly = key(0, 0, 0, 0.6, 1, 0.5, 0, 0, 0, 0, 0);
  const kneeIn = key(0, 0, 0, 0.004, 0.006, 0.03, 0.06, 0.09, 0.15, 0.2, 0.2);

  // Direction from the lead shoulder to the hands
  const ott = p.overTheTop;
  const topDir = unit(V(-0.56 + 0.34 * p.armsHigh, -0.2 + 0.78 * r + 0.34 * p.armsHigh, -0.56 * r));
  const dirs = [
    unit(V(-0.31, -0.93, 0.16 + p.reach)), unit(V(-0.31, -0.93, 0.16 + p.reach)), unit(V(-0.72, -0.68, 0.02 - p.handsIn * 3)), unit(V(-0.97, -0.04, -0.16)),
    topDir, unit(V(-0.96, -0.1, -0.14 + ott * 2.1)), unit(V(-0.2 - p.handsBehind * 1.7, -0.95, 0.24)),
    unit(V(0.62, -0.72, 0.3)), unit(V(0.45, 0.1, 0.2)), unit(V(0.1, 0.5, -0.36)), unit(V(0.1, 0.5, -0.36)),
  ];
  const hx = key(...dirs.map((d) => d.x)), hy = key(...dirs.map((d) => d.y)), hz = key(...dirs.map((d) => d.z));

  // Direction of the club shaft from the hands, for drawing only
  const club = [
    V(-0.02, -0.82, 0.57), V(-0.02, -0.82, 0.57), V(-0.97, -0.2, 0.05), V(-0.25, 0.93, -0.28),
    unit(V(0.93, -0.12 + (1 - r) * 0.9, -0.1)), V(-0.62, 0.74, -0.3), V(0.06, -0.82, 0.57),
    V(0.9, -0.15, 0.4), V(0.2, 0.95, -0.2), V(-0.86, -0.34, -0.38), V(-0.86, -0.34, -0.38),
  ].map(unit);
  const cx = key(...club.map((d) => d.x)), cy = key(...club.map((d) => d.y)), cz = key(...club.map((d) => d.z));

  function pose(t) {
    const shake = t > tFin - 0.1 && p.wobble ? p.wobble * Math.sin((t - tFin + 0.1) * 7) : 0;
    const P = V(px(t) + shake, hipY + py(t), hipBack + p.toes + pz(t));
    const spine = unit(V(-Math.tan(tilt(t) * RAD), 1, Math.tan(bend(t) * RAD)));
    const S = add(add(P, spine, B.trunk), V(0, 0, 1), tip(t));
    const turned = (axis, yaw) => {
      const across = unit(sub(V(1, 0, 0), scale(axis, axis.x)));
      const front = cross(across, axis); // points out of the chest
      const a = yaw * RAD;
      return { across: add(scale(across, Math.cos(a)), front, -Math.sin(a)), front: add(scale(front, Math.cos(a)), across, Math.sin(a)) };
    };
    const pelvisAxis = unit(V(-Math.tan(tilt(t) * 0.4 * RAD), 1, Math.tan(bend(t) * 0.35 * RAD)));
    const hips = turned(pelvisAxis, hipYaw(t)), chest = turned(spine, chestYaw(t));

    const lHip = add(P, hips.across, B.hip), rHip = add(P, hips.across, -B.hip);
    const lSho = add(S, chest.across, B.shoulder), rSho = add(S, chest.across, -B.shoulder);

    // Feet stay put, the trail heel comes up after impact
    const lAnk = V(halfStance, B.ankle, 0);
    const lift = trailLift(t);
    const rAnk = V(-halfStance + lift * 0.55, B.ankle + lift, lift * 0.6);
    const lKnee = joint(lHip, lAnk, B.thigh, B.shank, V(0.12 - 4 * p.leadKneeIn * fly(t) + 6 * p.leadKneeOut * (t > tTop ? 1 - fly(t) : 0) * (t < tHit + 0.3 ? 1 : 0), 0, 1));
    const rKnee = joint(rHip, rAnk, B.thigh, B.shank, V(-0.12 + kneeIn(t) * 6 - kneeOut(t) * 14, 0, 1));

    const hands = add(lSho, unit(V(hx(t), hy(t), hz(t))), reach(B.upperArm, B.forearm, leadElbow(t)));
    const w = winged * wing(t), tucked = t > tHit ? V(0.5, -0.6, -0.5) : V(0.15, -0.7, 0.35);
    const out = add(scale(tucked, 1 - w), V(0.6, 0.75, 0.15), w);
    const lElb = joint(lSho, hands, B.upperArm, B.forearm, out);
    const rElb = joint(rSho, hands, B.upperArm, B.forearm, V(-0.25, -0.95 + 1.5 * p.elbowFly * fly(t), -0.1 - 1.4 * p.elbowFly * fly(t)));

    const head = add(S, unit(V(spine.x * 0.6, spine.y, spine.z * 0.92)), 0.125 * H);
    const face = turned(unit(V(0, 1, Math.tan(bend(t) * 0.75 * RAD))), headYaw(t));
    const at = (f, a, u) => add(add(add(head, face.front, f * H), face.across, a * H), V(0, 1, 0), u * H);

    const J = new Array(33);
    J[LM.nose] = at(0.06, 0, 0);
    J[LM.leftEye] = J[LM.leftEyeInner] = at(0.05, 0.017, 0.02); J[LM.leftEyeOuter] = at(0.045, 0.026, 0.02);
    J[LM.rightEye] = J[LM.rightEyeInner] = at(0.05, -0.017, 0.02); J[LM.rightEyeOuter] = at(0.045, -0.026, 0.02);
    J[LM.leftEar] = at(0, 0.042, 0.005); J[LM.rightEar] = at(0, -0.042, 0.005);
    J[LM.mouthLeft] = at(0.05, 0.014, -0.022); J[LM.mouthRight] = at(0.05, -0.014, -0.022);
    J[LM.leftShoulder] = lSho; J[LM.rightShoulder] = rSho;
    J[LM.leftElbow] = lElb; J[LM.rightElbow] = rElb;
    J[LM.leftWrist] = hands; J[LM.rightWrist] = add(hands, V(0, -0.02, 0.005));
    const shaft = unit(V(cx(t), cy(t), cz(t)));
    for (const i of [LM.leftPinky, LM.leftIndex, LM.leftThumb]) J[i] = add(hands, shaft, 0.045 * H);
    for (const i of [LM.rightPinky, LM.rightIndex, LM.rightThumb]) J[i] = add(hands, shaft, 0.065 * H);
    J[LM.leftHip] = lHip; J[LM.rightHip] = rHip;
    J[LM.leftKnee] = lKnee; J[LM.rightKnee] = rKnee;
    J[LM.leftAnkle] = lAnk; J[LM.rightAnkle] = rAnk;
    J[LM.leftHeel] = V(halfStance - 0.01, 0.02, -0.05); J[LM.leftFoot] = V(halfStance + 0.05, 0.02, 0.15);
    J[LM.rightHeel] = V(-halfStance + 0.01 + lift * 0.4, 0.02 + lift * 1.15, -0.05 + lift * 0.5); J[LM.rightFoot] = V(-halfStance - 0.03, 0.02, 0.15);

    const clubHead = add(hands, shaft, 0.52 * H);
    if (p.handed !== 'left') return { joints: J, clubHead, hands };
    const flip = (q) => V(-q.x, q.y, q.z);
    const M = new Array(33);
    for (const [name, i] of Object.entries(LM)) {
      const other = name.startsWith('left') ? 'right' + name.slice(4)
        : name.startsWith('right') ? 'left' + name.slice(5)
          : name === 'mouthLeft' ? 'mouthRight' : name === 'mouthRight' ? 'mouthLeft' : name;
      M[LM[other]] = flip(J[i]);
    }
    return { joints: M, clubHead: flip(clubHead), hands: flip(hands) };
  }

  return {
    params: p,
    duration: end,
    events: { start: t0, top: tTop, impact: tHit, finish: tFin },
    pose,
    ball: V((p.handed === 'left' ? -1 : 1) * 0.02 * H, 0.02, hipBack + 0.47 * H),
  };
}

/** A phone on a tripod. `view` is 'face_on' or 'down_the_line'. */
export function camera(view, { width = 720, height = 1280, distance = 4.2, tall = 1.0, handed = 'right', yaw = 0 } = {}) {
  const s = handed === 'left' ? -1 : 1;
  const a = yaw * RAD;
  // Unit vector pointing from the golfer to the camera
  const base = view === 'face_on' ? V(0, 0, 1) : V(-s, 0, 0);
  const dir = V(base.x * Math.cos(a) + base.z * Math.sin(a), 0, base.z * Math.cos(a) - base.x * Math.sin(a));
  const target = view === 'face_on' ? V(0, 0.92, 0.1) : V(0, 0.92, 0.22);
  const eye = add(V(target.x, tall, target.z), dir, distance);
  const fwd = unit(sub(target, eye));
  const right = unit(cross(fwd, V(0, 1, 0)));
  const up = cross(right, fwd);
  const f = (0.78 * height / 2.05) * distance; // golfer fills about three quarters of the frame
  const project = (q) => {
    const d = sub(q, eye), z = dot(d, fwd);
    return { x: width / 2 + (f * dot(d, right)) / z, y: height / 2 - (f * dot(d, up)) / z, z: (z - distance) * (f / distance), depth: z };
  };
  const toCameraAxes = (q) => ({ x: dot(q, right), y: -dot(q, up), z: dot(q, fwd) });
  return { width, height, project, toCameraAxes, eye, right, up, fwd, f, distance };
}

/** Repeatable noise so tests never flicker. */
export function noiseSource(seed = 1) {
  let s = seed >>> 0 || 1;
  const uniform = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
}

/**
 * What the pose model would return for this swing: a list of
 * { t, image: 33 points in pixels, world: 33 points in metres }.
 */
export function filmSwing(swing, view, { fps = 60, noisePx = 0, noiseM = 0, seed = 7, camera: cameraOptions = {}, from = 0, to = swing.duration } = {}) {
  const cam = camera(view, { handed: swing.params.handed, ...cameraOptions });
  const g = noiseSource(seed);
  // From the side the far foot is behind the other leg, and a real body model sees it badly.
  const depth = (side) => cam.project(swing.pose(from).joints[LM[side + 'Ankle']]).depth;
  const far = depth('left') > depth('right') ? 'left' : 'right';
  const hidden = view === 'down_the_line' ? ['Ankle', 'Heel', 'Foot'].map((part) => LM[far + part]) : [];
  const frames = [];
  const count = Math.floor((to - from) * fps + 1e-6);
  for (let i = 0; i <= count; i++) {
    const t = from + i / fps;
    const { joints } = swing.pose(t);
    const hip = scale(add(joints[LM.leftHip], joints[LM.rightHip]), 0.5);
    frames.push({
      t: i / fps,
      image: joints.map((q, i) => { const s = cam.project(q); return { x: s.x + g() * noisePx, y: s.y + g() * noisePx, z: s.z, v: hidden.includes(i) ? 0.7 : 0.98 }; }),
      world: joints.map((q) => { const s = cam.toCameraAxes(sub(q, hip)); return { x: s.x + g() * noiseM, y: s.y + g() * noiseM, z: s.z + g() * noiseM * 1.8, v: 0.98 }; }),
    });
  }
  return { frames, width: cam.width, height: cam.height, fps };
}
