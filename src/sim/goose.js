// The coach in every drawing is a goose: a white one or a Canada goose, the kind that owns
// every golf course. It only looks like a goose. Inside it has the 14 joints of a person (neck,
// waist, and on both sides shoulder, elbow, wrist, hip, knee and ankle) and turns each of them
// by the same angle as the golfer in golfer.js. A test compares them through whole swings.
// On top of that come joints that only the drawing has: three in the long neck, fingers around
// the grip, toes, tail, eyelids and eyes that follow the ball.
//
// Everything is built from solid shapes (solid.js), so any view and any pose works.

import { LM } from '../engine/landmarks.js';
import { V, add, sub, mul, dot, cross, len, unit, lerp, turn, mix, smooth, lens } from './shapes.js';
import { modeller, paintSolid } from './solid.js';

const SIDES = ['left', 'right'], UP = V(0, 1, 0), CIRCLE = Math.PI * 2;

/** Two geese in the same clothes. Every color is [light, shade, edge between two parts]. */
export const COACHES = {
  white: {
    name: 'White goose',
    head: ['#ffffff', '#d3e4f5', '#aecbe4'], neck: ['#ffffff', '#d3e4f5', '#aecbe4'], body: ['#ffffff', '#d3e4f5', '#aecbe4'], wing: ['#ffffff', '#d3e4f5', '#a4c4e0'], plume: ['#f3f9ff', '#c5daee', '#a4c4e0'],
    tail: ['#ffffff', '#d3e4f5', '#a4c4e0'], beak: ['#ffa928', '#ee8a12', '#c96f08'], leg: ['#ffa928', '#ee8a12', '#c96f08'], glove: ['#ffffff', '#dbe7f1', '#8fb0cc'], lid: ['#dbe9f6', '#c5daee', '#10231c'],
    cap: ['#23507f', '#173a60', '#0f2a48'], brim: ['#1c4471', '#12304f', '#0f2a48'], letter: '#ffffff',
  },
  canada: {
    name: 'Canada goose',
    head: ['#2b3033', '#1a1e20', '#0c0f10'], neck: ['#2b3033', '#1a1e20', '#0c0f10'], cheek: ['#ffffff', '#dfe3e2', '#c4cac8'], body: ['#a88a6b', '#8a6d50', '#6f563d'], wing: ['#a88a6b', '#8a6d50', '#6f563d'], plume: ['#8f7255', '#745a41', '#5d4631'],
    rump: ['#f7f1e6', '#ddd3c2', '#c9bda8'], tail: ['#2b3033', '#1a1e20', '#4c5458'], beak: ['#4d545c', '#363c43', '#22272c'], leg: ['#4a515a', '#353b43', '#22272c'], glove: ['#ffffff', '#dbe7f1', '#8fb0cc'], lid: ['#3b4246', '#2b3033', '#0c0f10'],
    cap: ['#ffffff', '#d9e4ee', '#a9bccb'], brim: ['#23507f', '#173a60', '#0f2a48'], letter: '#23507f',
  },
};
const VEST = ['#23507f', '#173a60', '#0f2a48'], RIB = ['#1c4471', '#12304f', '#0f2a48'], STRIPE = ['#ffffff', '#cfdfee', '#0f2a48'];
const INK = '#10231c', STEEL = ['#cfd6dc', '#97a3ad', '#5f6b75'], GRIP = ['#2c3338', '#171c1f', '#0b0e10'];

// ---------------------------------------------------------------- the skeleton

/** How long the legs are next to a person's. A goose stands low. */
export const LEG = 0.64;
/** From the root of the neck to the head, when the goose stands over the ball. */
const NECK = V(0, 0.385, 0.1);

const low = new Set(SIDES.flatMap((s) => ['Hip', 'Knee', 'Ankle', 'Heel', 'Foot'].map((part) => LM[s + part])));
const middle = (joints, a, b) => lerp(joints[LM[a]], joints[LM[b]], 0.5);

/**
 * The goose at any time of a swing from simulateSwing.
 *
 * Every bone keeps the direction it has in the golfer, so every joint has the golfer's angle, and
 * the feet stay planted. The head moves exactly as far as the golfer's head does: it is still in a
 * good swing and it is not in a bad one. The club is as long as it has to be to reach the ground.
 *
 * @returns {(t: number) => object} joints (33 points in metres, named like those of the body model),
 *          head, face (where it looks), hands, shaft, clubHead, ball and after (seconds since impact)
 */
export function gooseOf(swing) {
  const { impact, top } = swing.events, lead = swing.params.handed === 'left' ? 'right' : 'left', rest = swing.pose(0).joints;
  const homeEars = middle(rest, 'leftEar', 'rightEar'), homeHips = middle(rest, 'leftHip', 'rightHip');
  const homeNeck = add(add(middle(rest, 'leftShoulder', 'rightShoulder'), homeHips, LEG - 1), NECK);

  function stand(t) {
    const { joints: J, hands, clubHead } = swing.pose(t), hips = middle(J, 'leftHip', 'rightHip'), drop = mul(hips, LEG - 1), chest = add(middle(J, 'leftShoulder', 'rightShoulder'), drop);
    const ears = middle(J, 'leftEar', 'rightEar'), face = unit(sub(J[LM.nose], ears));
    let head = add(add(ears, homeEars, -1), homeNeck);
    const neck = sub(head, chest), long = len(neck); // a neck gives, but it is not made of rubber
    if (long > 0.56 || long < 0.27) head = add(chest, unit(neck), Math.min(0.56, Math.max(0.27, long)));
    const joints = J.map((q, i) => (low.has(i) ? mul(q, LEG) : i <= LM.mouthRight ? add(head, sub(q, ears), 1.2) : add(q, drop)));
    return { joints, head, face, hands: add(hands, drop), shaft: unit(sub(clubHead, hands)), lead };
  }
  const reach = (g) => (g.hands.y - 0.035) / Math.max(0.2, -g.shaft.y), hit = stand(impact), long = [reach(stand(0)), reach(hit)];
  const tee = add(add(hit.hands, hit.shaft, long[1]), V(0.035 * Math.sign(swing.ball.x), 0, 0.01));

  return (t) => {
    const g = stand(t), after = Math.max(0, t - impact);
    g.clubHead = add(g.hands, g.shaft, mix(...long, Math.min(1, Math.max(0, (t - top) / (impact - top)))));
    g.ball = V(tee.x + Math.sign(swing.ball.x) * after * 26, 0.022 + after * 9.5, tee.z);
    g.after = after;
    // The tail follows the hips a moment late, and between swings the goose blinks.
    const way = (at) => { const J = swing.pose(at).joints, v = sub(J[LM.leftHip], J[LM.rightHip]); return Math.atan2(v.z, v.x); }, late = way(t) - way(t - 0.09), wink = (t + 0.35) % 2.6;
    g.lag = Math.max(-0.5, Math.min(0.5, -Math.atan2(Math.sin(late), Math.cos(late)) * 0.8));
    g.blink = t < top && wink < 0.16 ? Math.sin((wink / 0.16) * Math.PI) : 0;
    return g;
  };
}

// ---------------------------------------------------------------- the drawing

/** Half width and half depth of the body along the spine: 0 is the hips, 1 the shoulders. */
const BODY = [[-0.36, 0.035, 0.04, -0.05], [-0.3, 0.1, 0.105, -0.045], [-0.2, 0.152, 0.152, -0.035], [-0.08, 0.176, 0.172, -0.02], [0.08, 0.175, 0.17, 0], [0.28, 0.162, 0.155, 0.012], [0.5, 0.166, 0.152, 0.02], [0.72, 0.182, 0.146, 0.016], [0.88, 0.182, 0.128, 0.002], [0.98, 0.154, 0.11, -0.004], [1.06, 0.114, 0.096, -0.002], [1.12, 0.09, 0.086, 0]];
/** The same on a soft curve, at any height. */
function profile(h) {
  let i = 1;
  while (i < BODY.length - 1 && BODY[i][0] < h) i++;
  const a = BODY[i - 1], b = BODY[i], before = BODY[Math.max(0, i - 2)], next = BODY[Math.min(BODY.length - 1, i + 1)];
  const d = b[0] - a[0], k = Math.min(1, Math.max(0, (h - a[0]) / d)), slope = (p, q, j) => (q[j] - p[j]) / (q[0] - p[0]);
  return [1, 2, 3].map((j) => a[j] * (2 * k ** 3 - 3 * k ** 2 + 1) + d * slope(before, b, j) * (k ** 3 - 2 * k ** 2 + k) + b[j] * (3 * k ** 2 - 2 * k ** 3) + d * slope(a, next, j) * (k ** 3 - k ** 2));
}
const square = (v, n) => unit(sub(v, mul(n, dot(v, n)))); // what is left of v at a right angle to n

const M = modeller(); // one for all, emptied before every picture

/** The solid goose, as triangles. @param to where the camera is, seen from the goose */
export function modelOf(g, to, coach = 'white') {
  const C = COACHES[coach] ?? COACHES.white, at = (name) => g.joints[LM[name]];
  M.clear();
  const pelvis = middle(g.joints, 'leftHip', 'rightHip'), chest = middle(g.joints, 'leftShoulder', 'rightShoulder'), spine = unit(sub(chest, pelvis)), back = len(sub(chest, pelvis));
  const hips = square(sub(at('leftHip'), at('rightHip')), spine), shoulders = square(sub(at('leftShoulder'), at('rightShoulder')), spine), twist = Math.atan2(dot(cross(hips, shoulders), spine), dot(hips, shoulders));

  /** The body at height h: the lower part goes with the hips, the upper part with the shoulders, the waist twists in between. */
  const slice = (h, wider = 0) => {
    const [a, b, belly] = profile(h), side = turn(hips, spine, twist * smooth(0, 0.92, h)), front = cross(side, spine);
    return { c: add(add(pelvis, spine, back * h), front, belly), x: mul(side, a + wider), y: mul(front, b + wider), side, front };
  };
  const on = (s, a) => add(add(s.c, s.x, Math.cos(a)), s.y, Math.sin(a));

  // ---- body and vest
  M.loft(Array.from({ length: 21 }, (_, i) => slice(mix(-0.36, 1.12, i / 20))), C.body, { segments: 32, wide: 40 });
  const collar = (a) => 1.035 - 0.17 * Math.exp(-((Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)) / 0.42) ** 2)); // a V at the front
  const rows = [0.1, 0.135, 0.17, 0.2, 0.3, 0.42, 0.485, 0.53, 0.595, 0.7, 0.8, 0.88, 0.94, 1], n = 44;
  const knit = rows.map((h, i) => Array.from({ length: n }, (_, j) => { const a = (j / n) * CIRCLE, top = collar(a), k = h <= 0.7 ? h : mix(0.7, top, (h - 0.7) / 0.3); return on(slice(k, i === 0 ? 0.004 : 0.011), a); }));
  M.skin(knit, rows.map((h) => slice(Math.min(h, 0.95)).c), (i) => (i < 3 ? RIB : i === 5 || i === 7 ? STRIPE : i === 12 ? RIB : VEST), { wide: 45 });
  // The rolled edge of the collar and of the two arm holes.
const rope = (points, r, paint) => {
    const m = points.length, c = mul(points.reduce((all, p) => add(all, p), V(0, 0, 0)), 1 / m);
    const rings = points.map((p, i) => { const way = unit(sub(points[(i + 1) % m], points[(i + m - 1) % m])), x = square(sub(p, c), way), y = cross(way, x); return Array.from({ length: 7 }, (_, j) => add(add(p, x, Math.cos((j / 7) * CIRCLE) * r), y, Math.sin((j / 7) * CIRCLE) * r)); });
    M.skin([...rings, rings[0]], [...points, points[0]], paint, { wide: 0 });
  };
  rope(Array.from({ length: 36 }, (_, j) => { const a = (j / 36) * CIRCLE; return on(slice(collar(a), 0.011), a); }), 0.0115, RIB);

  // ---- a small C on the chest shows how far the shoulders have turned
  const badge = slice(0.75, 0.0125), a = Math.PI / 2 + 0.55, near = on(slice(0.75, 0.0125), a + 0.05), east = unit(sub(on(badge, a - 0.05), near));
  letter(on(badge, a), east, unit(cross(cross(east, spine), east)), 0.021, 0.0065, '#ffffff');

  // ---- legs: feathered thigh, bare shin, webbed foot with toes that bend
  const thighColor = C.body;
  for (const s of SIDES) {
    const [hip, knee, ankle, heel, toe] = ['Hip', 'Knee', 'Ankle', 'Heel', 'Foot'].map((part) => at(s + part)), way = unit(sub(knee, hip)), long = len(sub(knee, hip)), out = mul(hips, s === 'left' ? 1 : -1), front = square(cross(hips, UP), way), wide = square(out, way);
    M.tube([lerp(hip, pelvis, 0.15), add(lerp(hip, knee, 0.33), wide, 0.014), add(lerp(hip, knee, 0.62), wide, 0.008), lerp(hip, knee, 0.86)], [0.106, 0.118, 0.096, 0.058], thighColor, { segments: 22, steps: 4, wide: 40 });
    // A ring of feathers over the knee.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * CIRCLE, r = add(mul(wide, Math.cos(a)), front, Math.sin(a)), from = add(lerp(hip, knee, 0.62), r, 0.06), tip = add(add(hip, way, long * (0.98 + 0.05 * (i % 2))), r, 0.056);
      M.tube([from, lerp(from, tip, 0.6), tip], [0.026, 0.026, 0.006], thighColor, { flat: { way: r, by: 0.45 }, segments: 8, steps: 2, wide: 35 });
    }
    const toes = unit(sub(toe, heel)), root = add(add(ankle, toes, 0.014), UP, -0.018);
    M.tube([lerp(hip, knee, 0.8), knee, lerp(knee, ankle, 0.22), lerp(knee, ankle, 0.75), ankle, root], [0.028, 0.035, 0.0265, 0.0235, 0.0295, 0.024], C.leg, { segments: 12, steps: 3, wide: 40 });
    M.round(add(knee, front, 0.013), 0.0265, C.leg, { segments: 12, rows: 8, wide: 0 });
    // Heel up means that the toes stay on the grass: the foot bends in the middle.
    const across = unit(cross(UP, toes)), flat = unit(V(toes.x, 0, toes.z)), rise = Math.max(0, heel.y - toe.y), ball = add(V(ankle.x, 0, ankle.z), flat, rise > 0.02 ? 0.075 : 0.03), low = 0.011;
    const spot = (angle, r) => add(V(ball.x, low, ball.z), add(mul(flat, Math.cos(angle)), across, Math.sin(angle) * 1.05), r);
    const web = [];
    for (const [a, r] of [[-1.9, 0.034], [-1.05, 0.06], [-0.66, 0.155], [-0.56, 0.168], [-0.47, 0.158], [-0.28, 0.126], [-0.1, 0.176], [0, 0.19], [0.1, 0.176], [0.28, 0.126], [0.47, 0.158], [0.56, 0.168], [0.66, 0.155], [1.05, 0.06], [1.9, 0.034], [Math.PI, 0.036]]) web.push(spot(a, r));
    M.board(V(ball.x, low, ball.z), web, UP, 0.014, C.leg, { wide: 35 });
    for (const a of [-0.56, 0, 0.56]) M.tube([add(root, UP, -0.004), add(spot(a, 0.05), UP, 0.017), add(spot(a, 0.11), UP, 0.009), add(spot(a, a ? 0.156 : 0.176), UP, 0.004)], [0.021, 0.0185, 0.0125, 0.0095], C.leg, { segments: 8, steps: 2, wide: 0 });
    M.tube([ankle, root, add(V(ball.x, low, ball.z), UP, 0.02)], [0.025, 0.024, 0.02], C.leg, { segments: 12, wide: 0 });
  }

  // ---- tail: two fans that follow the hips a moment late
  const behind = mul(cross(hips, spine), -1), swayed = turn(behind, spine, -(g.lag ?? 0)), tailRoot = add(add(pelvis, behind, 0.105), spine, -0.02), lift = unit(add(mul(swayed, 0.8), UP, 0.62));
  if (C.rump) M.ball(add(add(pelvis, behind, 0.065), spine, -0.075), mul(hips, 0.118), mul(spine, 0.098), mul(behind, 0.108), C.rump, { segments: 24, rows: 14, wide: 0 });
  for (const [count, spread, long, size, tilt] of [[5, 0.3, 0.19, 0.033, 0.16], [4, 0.27, 0.15, 0.031, -0.14]]) for (let i = 0; i < count; i++) {
    const k = i - (count - 1) / 2, dir = unit(add(add(mul(lift, Math.cos(k * spread)), hips, Math.sin(k * spread)), cross(lift, hips), tilt * -1)), from = add(tailRoot, hips, k * 0.022);
    M.tube([from, add(from, dir, long * 0.45), add(from, dir, long * 0.85), add(from, dir, long)], [0.024, size, size * 0.86, 0.012], C.tail, { flat: { way: unit(cross(dir, hips)), by: 0.45 }, segments: 10, steps: 2, wide: 38 });
  }

  // ---- wings that work like arms
  const toe = unit(mul(square(sub(g.hands, at(`${g.lead}Shoulder`)), g.shaft), -1));
  const spotOn = (d) => add(g.hands, g.shaft, d);
  for (const s of SIDES) {
    const [shoulder, elbow, wrist] = ['Shoulder', 'Elbow', 'Wrist'].map((part) => at(s + part)), first = s === g.lead, d = first ? -0.022 : 0.052, fore0 = unit(sub(wrist, elbow));
    const p = square(add(mul(fore0, -1), unit(sub(chest, wrist)), 0.35), g.shaft), palm = add(spotOn(d), p, 0.027), end = add(palm, unit(sub(elbow, palm)), 0.03);
    const upper = unit(sub(elbow, shoulder)), fore = unit(sub(end, elbow)), inward = unit(sub(chest, shoulder));
    M.tube([add(shoulder, inward, 0.02), add(shoulder, upper, 0.035), lerp(shoulder, elbow, 0.55), elbow, lerp(elbow, end, 0.5), end], [0.066, 0.0745, 0.063, 0.054, 0.046, 0.032], C.wing, { segments: 18, steps: 4, wide: 48 });
    // The vest runs over the shoulder and ends in a ribbed arm hole that follows the arm.
    const axis = unit(add(inward, upper, -0.5)), hole = lerp(shoulder, chest, 0.15);
    M.tube([lerp(shoulder, chest, 0.6), lerp(shoulder, chest, 0.3), add(hole, axis, 0.012)], [0.052, 0.062, 0.067], VEST, { segments: 18, steps: 3, wide: 0 });
    rope(Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * CIRCLE, u = square(spine, axis), v = cross(axis, u); return add(add(hole, u, Math.cos(t) * 0.0705), v, Math.sin(t) * 0.0705); }), 0.0095, RIB);
    // Feathers hang from the back of the arm: long ones on the forearm, short ones above the elbow.
    const bent = smooth(0.12, 0.8, Math.acos(Math.min(1, Math.max(-1, dot(fore, upper))))), hang = unit(add(mul(UP, bent - 1.15), unit(sub(upper, fore)), bent)), side = square(hang, fore), thin = unit(cross(fore, side));
    for (let i = 0; i < 7; i++) {
      const k = i / 6, from = add(lerp(elbow, end, mix(-0.1, 0.86, k)), side, 0.012), long = mix(0.125, 0.068, k ** 1.3), tip = add(add(from, side, long), fore, mix(-0.075, -0.045, k));
      M.tube([from, add(lerp(from, tip, 0.45), side, 0.008), lerp(from, tip, 0.85), tip], [0.03, 0.0285, 0.0205, 0.006], C.plume, { flat: { way: thin, by: 0.42 }, segments: 10, steps: 2, wide: 38 });
    }
    const sideUp = square(hang, upper), thinUp = unit(cross(upper, sideUp));
    for (let i = 0; i < 3; i++) {
      const from = add(lerp(shoulder, elbow, 0.5 + i * 0.17), sideUp, 0.02), tip = add(add(from, sideUp, 0.05 + i * 0.012), upper, 0.05);
      M.tube([from, lerp(from, tip, 0.6), tip], [0.028, 0.024, 0.006], C.plume, { flat: { way: thinUp, by: 0.42 }, segments: 8, steps: 2, wide: 38 });
    }
    // A hand: palm, three fingers around the grip, a thumb along it. The lead hand wears the glove.
    const skin = first ? C.glove : C.wing, r = cross(g.shaft, p), sign = (first ? 1 : -1) * (g.lead === 'left' ? 1 : -1);
    M.tube([end, add(end, sub(palm, end), 0.6), add(palm, g.shaft, 0.012)], [0.0315, 0.034, 0.029], skin, { segments: 16, wide: 42 });
    M.ball(add(palm, g.shaft, 0.004), mul(g.shaft, 0.04), mul(p, 0.025), mul(r, 0.03), skin, { segments: 16, rows: 10, wide: 42 });
    for (let k = 0; k < 3; k++) {
      const c = spotOn(d + (k - 1) * 0.0245 + 0.004), R = 0.027 - k * 0.0012, bow = (deg) => { const a = (deg * Math.PI) / 180; return add(add(c, p, Math.cos(a) * R), r, Math.sin(a) * R * sign); };
      M.tube([bow(28), bow(80), bow(135), bow(190), bow(238)], [0.0125, 0.0142, 0.0142, 0.0136, 0.0105], skin, { segments: 8, steps: 3, wide: 34 });
    }
    const thumb = (d2, deg, R) => { const a = (deg * Math.PI) / 180; return add(add(spotOn(d + d2), p, Math.cos(a) * R), r, Math.sin(a) * R * sign); };
    M.tube([thumb(-0.012, -12, 0.036), thumb(0.02, -46, 0.029), thumb(0.052, -62, 0.0255)], [0.0135, 0.0135, 0.011], skin, { segments: 8, steps: 3, wide: 34 });
    if (first) { // the strap of the glove
      const ax = unit(sub(palm, end)), u = square(p, ax), v = cross(ax, u);
      M.loft([0, 0.016].map((k) => ({ c: add(add(end, ax, -0.006), ax, k), x: mul(u, 0.0365), y: mul(v, 0.0365) })), [VEST[0], VEST[1], VEST[2]], { segments: 18, wide: 0 });
    }
  }

  // ---- the club: ribbed grip, ferrule, steel shaft, an iron with score lines
  const line = (from, till, ra, rb, paint, count = 1) => M.loft(Array.from({ length: count + 1 }, (_, i) => { const k = i / count, x = square(toe, g.shaft); return { c: spotOn(mix(from, till, k)), x: mul(x, mix(ra, rb, k)), y: mul(cross(g.shaft, x), mix(ra, rb, k)) }; }), paint, { segments: 10, wide: 28 });
  const club = len(sub(g.clubHead, g.hands)), face = unit(cross(g.shaft, toe));
  line(-0.078, 0.175, 0.0175, 0.0125, (i) => (i % 2 ? GRIP : ['#414a50', '#2c3338', '#0b0e10']), 15);
  M.round(spotOn(-0.078), 0.0175, GRIP, { segments: 10, rows: 6, wide: 28 });
  line(0.175, club - 0.055, 0.0082, 0.007, STEEL);
  line(club - 0.06, club - 0.03, 0.0095, 0.011, [VEST[0], VEST[1], VEST[2]]);
  line(club - 0.03, club - 0.004, 0.0105, 0.0125, STEEL);
  const blade = (along, aside) => add(add(g.clubHead, g.shaft, along), toe, aside), plate = [[-0.018, -0.011], [0.012, -0.02], [0.03, -0.012], [0.036, 0.015], [0.034, 0.055], [0.024, 0.084], [-0.002, 0.096], [-0.026, 0.09], [-0.03, 0.074], [-0.014, 0.03], [-0.012, 0.01]].map(([a, b]) => blade(a, b));
  M.board(blade(0.008, 0.04), plate, face, 0.017, STEEL, { wide: 34 });
  for (const f of [-1, 1]) for (const k of [0, 1, 2, 3]) { const a = add(blade(0.024 - k * 0.0105, 0.012 + k * 0.004), face, f * 0.0085), b = add(blade(0.022 - k * 0.0112, 0.066 + k * 0.001), face, f * 0.0085); M.tube([a, b], [0.0016, 0.0016], ['#6f7c87', '#5f6b75'], { segments: 6, steps: 1 }); }

  neckAndHead(g, C, chest, spine, to);
  return M.mesh;
}

/** An open ring: the letter C. */
function letter(c, right, up, r, thick, color) {
  const points = Array.from({ length: 11 }, (_, i) => { const a = 0.72 + (i / 10) * (CIRCLE - 1.44); return add(add(c, right, Math.cos(a) * r * 0.88), up, Math.sin(a) * r); });
  M.tube(points, points.map(() => thick), [color], { segments: 8, steps: 3, flat: { way: unit(cross(right, up)), by: 0.35 } });
}

// The white band of a Canada goose, from behind the eye down to the chin: forward, up, aside, half its width.
const STRAP = [[-0.12, 0.3, 0.94, 0.12], [-0.12, 0.06, 0.97, 0.26], [-0.08, -0.25, 0.92, 0.36], [0, -0.6, 0.76, 0.42], [0.12, -0.9, 0.42, 0.42], [0.16, -1, 0, 0.42]];

function neckAndHead(g, C, chest, spine, to) {
  const yaw = unit(V(g.face.x, 0, g.face.z)), aside = unit(cross(UP, yaw)), pitch = Math.asin(Math.min(1, Math.max(-1, -g.face.y))), level = unit(V(to.x, 0, to.z)), facing = smooth(0.2, 0.95, dot(yaw, level));
  // Straight from the front we would only see the top of the cap. The goose lifts its face a little there, its eyes stay on the ball.
  const p = mix(pitch * 1.25, pitch * 0.42, facing), F = add(mul(yaw, Math.cos(p)), UP, -Math.sin(p)), T = add(mul(UP, Math.cos(p)), yaw, Math.sin(p)), R = 0.103;
  const spot = (f, s, u) => add(add(add(g.head, F, f * R), aside, s * R), T, u * R);

  const base = add(chest, spine, 0.045), nape = add(spot(-0.18, 0, -0.35), T, -0.03);
  const bow = add(lerp(base, nape, 0.4), add(mul(spine, 0.022), yaw, -0.008)), throat = add(lerp(base, nape, 0.74), yaw, -0.012);
  M.tube([add(base, spine, -0.07), base, bow, throat, nape, spot(0, 0, 0)], [0.106, 0.098, 0.074, 0.063, 0.067, 0.074], C.neck, { segments: 24, steps: 5, wide: 40 });
  M.ball(spot(0.02, 0, 0), mul(aside, R * 0.93), mul(T, R * 0.98), mul(F, R * 1.1), C.head, { segments: 28, rows: 18, wide: 40 });
  M.ball(spot(0.42, 0, -0.3), mul(aside, R * 0.66), mul(T, R * 0.6), mul(F, R * 0.72), C.cheek ?? C.head, { segments: 22, rows: 12, wide: 0 });
  const onSkull = (v, up = 1.03) => add(add(add(spot(0.02, 0, 0), aside, dot(v, aside) * R * 0.93 * up), T, dot(v, T) * R * 0.98 * up), F, dot(v, F) * R * 1.1 * up);
  if (C.cheek) for (const s of [-1, 1]) {
    const rows = Array.from({ length: 21 }, (_, r) => {
      const i = r / 20, k = i * (STRAP.length - 1), n = Math.min(STRAP.length - 2, Math.floor(k)), [f, up, a, half] = [0, 1, 2, 3].map((c) => mix(STRAP[n][c], STRAP[n + 1][c], k - n)), tip = i < 0.14 ? Math.sqrt(1 - (1 - i / 0.14) ** 2) : 1, v = unit(add(add(mul(F, f), aside, s * a), T, up));
      return Array.from({ length: 9 }, (_, j) => onSkull(unit(add(v, F, (j / 4 - 1) * half * tip)), 1.025));
    });
    M.skin(rows, rows.map(() => g.head), C.cheek, { closed: false, wide: 0 });
  }

  // ---- beak: two halves, a smile between them, nostrils
  const bill = (list, sink, paint) => M.loft(list.map(([f, half, high, drop]) => ({ c: spot(f, 0, -0.27 - sink - drop), x: mul(aside, half * R), y: mul(T, high * R) })), paint, { segments: 20, wide: 34 });
  bill([[0.62, 0, 0, 0.1], [0.64, 0.36, 0.2, 0.1], [1, 0.47, 0.17, 0.12], [1.5, 0.4, 0.12, 0.17], [1.95, 0.3, 0.075, 0.23], [2.12, 0.16, 0.04, 0.25], [2.16, 0, 0, 0.25]], 0.15, [C.beak[1], C.beak[2], C.beak[2]]);
  bill([[0.6, 0, 0, -0.02], [0.62, 0.44, 0.44, -0.02], [0.8, 0.49, 0.42, 0], [1.1, 0.48, 0.32, 0.05], [1.5, 0.42, 0.21, 0.12], [1.95, 0.33, 0.12, 0.19], [2.2, 0.24, 0.08, 0.22], [2.32, 0.1, 0.04, 0.24], [2.34, 0, 0, 0.24]], 0, C.beak);
  for (const s of [-1, 1]) M.ball(spot(1.2, s * 0.26, -0.06), mul(F, 0.012), mul(aside, 0.004), mul(add(T, F, -0.3), 0.0045), [C.beak[2]], { segments: 8, rows: 5 });

  // ---- eyes on both sides of the face, with a lid. They look at the ball, and now and then they blink
  const watch = unit(sub(g.look ?? g.ball, g.head)), shut = Math.max(0.36, g.blink ?? 0);
  for (const s of [-1, 1]) {
    const v = unit(add(add(mul(F, 0.8), aside, s * mix(0.74, 0.7, facing)), T, 0.0)), c = onSkull(v, 0.97), up = square(T, v), wide = cross(up, v), egg = (k, d, [w, h, z], paint, shift = V(0, 0, 0), rest = {}) => M.ball(add(add(c, v, d), shift), mul(wide, w * k), mul(up, h * k), mul(v, z), paint, { segments: 16, rows: 8, wide: 0, ...rest });
    egg(1, 0, [0.03, 0.038, 0.013], ['#ffffff', null, '#8fb0cc'], undefined, { wide: 26 });
    const gaze = square(watch, v), g2 = add(mul(gaze, 0.0105), wide, -s * dot(wide, mul(aside, s)) * 0.004);
    egg(1, 0.0045, [0.0205, 0.0275, 0.0115], ['#17304a'], g2);
    egg(1, 0.0085, [0.0115, 0.0155, 0.009], ['#0b1620'], g2);
    egg(1, 0.0125, [0.0052, 0.006, 0.0056], ['#ffffff'], add(add(g2, up, 0.0085), mul(cross(up, to), -0.004)));
    // The lid is a shell over the upper part of the eye.
    const rows = Array.from({ length: 7 }, (_, i) => { const e = mix(Math.PI / 2, Math.PI / 2 - Math.PI * shut, i / 6); return Array.from({ length: 15 }, (_, j) => { const a = mix(-Math.PI / 2, Math.PI / 2, j / 14); return add(add(add(c, wide, Math.sin(a) * Math.cos(e) * 0.0325), up, Math.sin(e) * 0.0405 + 0.0015), v, Math.cos(a) * Math.cos(e) * 0.0192); }); });
    M.skin(rows, rows.map(() => add(c, v, -0.02)), C.lid, { closed: false, wide: 0 });
    M.tube(rows[6].filter((_, j) => j % 2 === 0), rows[6].filter((_, j) => j % 2 === 0).map(() => 0.0032), [INK], { segments: 6, steps: 2 });
  }

  // ---- cap: panels with seams, a button, a letter and a curved brim
  const rim = add(spot(-0.02, 0, 0.42), F, 0), dome = (e, a, k = 1) => add(add(add(rim, F, Math.cos(a) * Math.cos(e) * 0.12 * k), aside, Math.sin(a) * Math.cos(e) * 0.1075 * k), T, Math.sin(e) * 0.092 * k + 0.028 * Math.cos(e) * Math.cos(a));
  const crown = Array.from({ length: 10 }, (_, i) => Array.from({ length: 32 }, (_, j) => dome(mix(-0.1, Math.PI / 2, i / 9), (j / 32) * CIRCLE)));
  M.skin(crown, crown.map((_, i) => add(rim, T, i * 0.004)), C.cap, { wide: 40 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * CIRCLE + CIRCLE / 12, seam = Array.from({ length: 6 }, (_, i) => dome(mix(0, 1.5, i / 5), a, 1.004)); M.tube(seam, seam.map(() => 0.0016), [C.cap[1]], { segments: 5, steps: 3 }); }
  M.ball(dome(Math.PI / 2, 0, 1.02), mul(aside, 0.0125), mul(F, 0.0125), mul(T, 0.007), C.brim, { segments: 12, rows: 6, wide: 25 });
  const brow = dome(0.62, 0, 1.012), north = unit(sub(dome(0.66, 0), dome(0.56, 0)));
  letter(brow, cross(north, unit(cross(aside, north))).x === 0 ? aside : mul(aside, dot(cross(aside, north), F) > 0 ? 1 : -1), north, 0.0235, 0.0068, C.letter);
  const shade = Array.from({ length: 17 }, (_, i) => { const s = (i / 8 - 1) * 0.995, w = Math.sqrt(1 - s * s), inner = 0.12 * w * 0.9, outer = inner + 0.1 * w ** 0.7; return { c: add(add(add(rim, aside, s * 0.106), F, (inner + outer) / 2), T, 0.013 * w - 0.012 * s * s), x: mul(add(F, T, -0.2), (outer - inner) / 2), y: mul(T, 0.0065 * Math.max(0.25, w)) }; });
  M.loft(shade, C.brim, { segments: 14, wide: 36 });
}

/** @param cam result of camera(), @param g the goose at one moment, from gooseOf(swing)(t) */
export function drawGoose(ctx, cam, g, coach = 'white') {
  const { see, u, to } = lens(cam), spots = [...g.joints, g.clubHead, add(g.head, UP, 0.12), g.head].map(see), xs = spots.map((p) => p.x), ys = spots.map((p) => p.y), room = u * 0.34;
  paintSolid(ctx, cam, modelOf(g, to, coach), { x0: Math.min(...xs) - room, y0: Math.min(...ys) - room, x1: Math.max(...xs) + room, y1: Math.max(...ys) + room });
}
