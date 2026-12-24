// Turns body points into golf numbers.
//
// Everything here is measured from ONE phone camera. That is good at some things
// (how far the hips drift, how much the back angle changes) and poor at others (how
// far the shoulders turn when you film from the front). Every number therefore carries
// a `sure` value from 0 to 1, and the coaching rules respect it. Numbers a single
// camera cannot give honestly, such as hip rotation at impact, are left out.

import { LM, sides } from './landmarks.js';
import {
  DEG, clamp, mid, dist2, dist3, jointAngle, leanFromVertical, angleDiff,
  estimateAt, median, medianPoint, mean,
} from './geometry.js';

/** A downswing that takes longer than this on screen, in seconds, was filmed in slow motion. */
export const SLOW_MOTION = 0.45;

const ALL = Array.from({ length: 33 }, (_, i) => i);
const LEGS = ['Hip', 'Knee', 'Ankle', 'Heel', 'Foot'].map((part) => [LM['left' + part], LM['right' + part]]);
const FEET = LEGS.slice(2).flat();

export const hipsOf = (p) => mid(p[LM.leftHip], p[LM.rightHip]);
export const shouldersOf = (p) => mid(p[LM.leftShoulder], p[LM.rightShoulder]);
export const headOf = (p) => mid(p[LM.leftEar], p[LM.rightEar]);
export const handsOf = (p) => mid(p[LM.leftWrist], p[LM.rightWrist]);

/**
 * For a few pictures in a row the body model can take the left leg for the right one. Every
 * move is measured against the feet, so at impact that looks like a slide of half a stance.
 * Seen from the front, planted feet cannot trade places: when they seem to, the legs get
 * their names back. After the swing the trail foot may really step past the lead foot.
 */
function untangle(frames, until) {
  const across = (f) => f.image[LM.rightAnkle].x - f.image[LM.leftAnkle].x, usual = median(frames.map(across));
  return frames.map((f) => {
    if (f.t >= until || across(f) / usual > -0.3) return f;
    const image = [...f.image];
    for (const [l, r] of LEGS) [image[l], image[r]] = [image[r], image[l]];
    return { ...f, image };
  });
}

/**
 * All 33 points at one moment, using neighbouring frames to calm the noise.
 *
 * Everything is measured against the feet, and planted feet hardly move. So a picture in
 * which a foot is far from its middle place of `planted` seconds to either side was read
 * badly and is left out. When most of them were, the middle place itself has to do.
 */
function poseAt(frames, t, sigma, planted = 3 * sigma) {
  const nearest = [...frames].sort((p, q) => Math.abs(p.t - t) - Math.abs(q.t - t));
  let use = frames.filter((f) => Math.abs(f.t - t) <= 3 * sigma);
  if (use.length < 2) use = nearest.slice(0, 2).sort((p, q) => p.t - q.t);
  const at = (set, i, from = use) => {
    const ts = from.map((f) => f.t), w = from.map((f) => (f[set][i].v ?? 1) + 0.05);
    const get = (k) => estimateAt(ts, from.map((f) => f[set][i][k] ?? 0), t, sigma, w);
    return { x: get('x'), y: get('y'), z: get('z'), v: mean(from.map((f) => f[set][i].v ?? 1)) };
  };
  const pose = { t, image: ALL.map((i) => at('image', i)), world: ALL.map((i) => at('world', i)) };

  const stretch = nearest.filter((f, i) => i < 5 || Math.abs(f.t - t) <= planted);
  const far = 0.12 * dist2(hipsOf(pose.image), shouldersOf(pose.image)); // about 6 cm
  for (const i of FEET) {
    const place = medianPoint(stretch.map((f) => f.image[i])), good = use.filter((f) => dist2(f.image[i], place) < far);
    pose.image[i] = good.length > 1 && good.length > use.length / 2 ? at('image', i, good) : place;
  }
  return pose;
}

/** All 33 points averaged over a stretch where the golfer is still. */
function poseOver(frames, from, to) {
  const use = frames.filter((f) => f.t >= from - 1e-6 && f.t <= to + 1e-6);
  if (!use.length) return poseAt(frames, (from + to) / 2, Math.max(0.02, (to - from) / 2));
  return {
    t: (from + to) / 2,
    image: ALL.map((i) => medianPoint(use.map((f) => f.image[i]))),
    world: ALL.map((i) => medianPoint(use.map((f) => f.world[i]))),
  };
}

/**
 * Pixels to centimetres, using the golfer's own height as the ruler.
 * Leg plus trunk length is close to 77.9 percent of body height (Winter 2009).
 */
function rulerFrom(address, heightCm) {
  const ids = ['Shoulder', 'Hip', 'Knee', 'Ankle', 'Ear'].flatMap((part) => [LM['left' + part], LM['right' + part]]);
  const I = ids.map((i) => address.image[i]), W = ids.map((i) => address.world[i]);
  const ci = { x: mean(I.map((p) => p.x)), y: mean(I.map((p) => p.y)) };
  const cw = { x: mean(W.map((p) => p.x)), y: mean(W.map((p) => p.y)) };
  let num = 0, den = 0;
  for (let k = 0; k < ids.length; k++) {
    const wx = W[k].x - cw.x, wy = W[k].y - cw.y;
    num += (I[k].x - ci.x) * wx + (I[k].y - ci.y) * wy;
    den += wx * wx + wy * wy;
  }
  const pxPerMetre = num / den, w = address.world;
  const leg = (s) => dist3(w[LM[s + 'Hip']], w[LM[s + 'Knee']]) + dist3(w[LM[s + 'Knee']], w[LM[s + 'Ankle']]);
  const modelHeight = ((leg('left') + leg('right')) / 2 + dist3(hipsOf(w), shouldersOf(w))) / 0.779;
  const cmPerPx = (heightCm / modelHeight) / pxPerMetre;
  return { cmPerPx, heightPx: heightCm / cmPerPx };
}

/**
 * How far the picture itself has moved since address, in pixels. A hand held phone
 * drifts, planted feet do not. After the top only the lead foot is still planted.
 *
 * Filmed from the side, the trail leg hides the lead foot and the body model only guesses
 * where it is, up to 30 cm wrong at impact. Then the trail foot counts, and only its toe
 * for the height, because its heel is on the way up by then.
 */
export function driftOf(poses, which, { view, handed }) {
  const S = sides(handed), a = poses.address.image, b = poses[which].image;
  const [lead, trail] = [S.lead, S.trail].map((side) => [side('Ankle'), side('Heel'), side('Foot')]);
  const moved = (points, k) => mean(points.map((i) => b[i][k] - a[i][k]));
  const seen = (points) => mean(points.map((i) => b[i].v ?? 1));
  if (view === 'down_the_line' && which === 'impact' && seen(trail) - seen(lead) > 0.1) {
    return { x: moved(trail, 'x'), y: moved([S.trail('Foot')], 'y') };
  }
  if (view === 'down_the_line' && which === 'back' && seen(trail) - seen(lead) > 0.1) return { x: moved(trail, 'x'), y: moved(trail, 'y') };
  const planted = ['top', 'back'].includes(which) ? [...lead, ...trail] : lead;
  return { x: moved(planted, 'x'), y: moved(planted, 'y') };
}

/** Direction of a left to right body line, seen from above, in degrees. */
const yawOf = (world, left, right) => Math.atan2(world[left].z - world[right].z, world[left].x - world[right].x) * DEG;

/** How far a joint is from straight, in degrees. `space` is 'image' or 'world'. */
const bendOf = (pose, space, a, b, c) => 180 - jointAngle(pose[space][a], pose[space][b], pose[space][c], space === 'world');

/**
 * @param frames    detailed frames
 * @param found     result of findEvents
 * @param setup     { view, handed, offAngle, fromBehind } from readView
 * @param heightCm  the golfer's height
 */
export function measure(frames, found, setup, heightCm = 175) {
  const { events, quiet } = found;
  const back = events.top - events.start, down = events.impact - events.top, planted = 0.5 * down;
  const endOfClip = frames[frames.length - 1].t;
  const face = setup.view === 'face_on';
  if (face) frames = untangle(frames, events.impact + down);

  const poses = {
    address: poseOver(frames, quiet.from, quiet.to),
    top: poseAt(frames, events.top, 0.05 * back, planted),
    impact: poseAt(frames, events.impact, 0.07 * down, planted),
  };
  const tBack = crossing(found, 0.04);
  if (tBack !== null) poses.back = poseAt(frames, tBack, 0.04 * back, planted);
  if (face) poses.down = poseAt(frames, events.top + 0.4 * down, 0.06 * down, planted);
  if (events.finish !== null) poses.finish = poseOver(frames, events.finish, Math.min(endOfClip, events.finish + 0.8 * down));

  const A = poses.address, ruler = rulerFrom(A, heightCm);
  const cm = (px) => px * ruler.cmPerPx;

  // How far the shoulder or hip line rotates going back, seen from above. Positive for a
  // right handed golfer's backswing.
  const spin = (part) => -angleDiff(yawOf(poses.top.world, LM['left' + part], LM['right' + part]), yawOf(A.world, LM['left' + part], LM['right' + part]));
  // From behind, a golfer who faces right is right handed. Filmed from the target side it
  // is the other way round, and the backswing gives that away.
  if (!face && !setup.told && spin('Shoulder') * (setup.handed === 'left' ? -1 : 1) < -25) {
    setup.handed = setup.handed === 'left' ? 'right' : 'left';
    setup.fromTarget = true;
  }
  const hand = setup.handed === 'left' ? -1 : 1, S = sides(setup.handed);

  // Where the golfer faces: 0 is toward the phone, 90 is to the right of the picture.
  // Nobody films from the exact spot, so moves are put back into the golfer's own directions.
  const facingX = Math.sin(setup.yaw / DEG), facingZ = Math.cos(setup.yaw / DEG);
  // Which way in the picture is the target (face on) or the ball (down the line)?
  const toTarget = hand * (setup.fromBehind ? -1 : 1);
  const toBall = !face && Math.abs(facingX) > 0.4 ? Math.sign(facingX) : hand;

  const moved = (part, which) => {
    const d = driftOf(poses, which, setup), a = part(A.image), b = part(poses[which].image);
    return { x: cm(b.x - a.x - d.x), y: cm(b.y - a.y - d.y) };
  };
  const armSeen = (which, side) => {
    const v = Math.min(...['Shoulder', 'Elbow', 'Wrist'].map((part) => poses[which].image[side(part)].v ?? 1));
    return clamp((v - 0.2) / 0.55, 0.15, 1);
  };

  // Trust falls when the camera is off its spot, the clip has few frames, or the start is cut.
  const angle = clamp(1.1 - setup.offAngle / 45, 0.25, 1);
  const speed = clamp((found.framesInDown - 2) / 6, 0.25, 1);
  const whole = found.clipped ? 0.45 : 1;
  // Single knees, hips and shoulders suffer more than their middle when the phone stands off its line.
  const single = clamp(1.5 - setup.offAngle / 16, 0.15, 1);

  const out = {};
  const put = (id, value, sure) => { if (Number.isFinite(value)) out[id] = { value, sure: clamp(sure, 0, 1) }; };

  // Tempo works from any angle and in slow motion. At 30 frames a second one frame
  // either way turns a true 3 to 1 into anything from 2.5 to 3.6, so trust it less.
  // A slow motion clip from an iPhone starts at normal speed and slows down on the way, maybe
  // in the middle of the backswing. The ratio is then too low, and nothing in the clip says so.
  put('tempo', back / down, (found.clipped ? 0.2 : 1) * (down > SLOW_MOTION ? 0.6 : 1) * clamp((found.framesInDown - 4) / 11, 0.2, 1));

  // The body model draws even a straight arm slightly bent, so count from address.
  const elbow = (which) => bendOf(poses[which], 'world', S.lead('Shoulder'), S.lead('Elbow'), S.lead('Wrist'));
  put('leadArmTop', elbow('top') - Math.max(0, elbow('address') - 5), (face ? 0.6 : 0.5) * armSeen('top', S.lead));

  // Turn is rough from behind. From the front it reads almost the same for everybody, so we skip it.
  if (!face) {
    put('shoulderTurn', hand * spin('Shoulder'), 0.41 * angle);
    put('hipTurn', hand * spin('Hip'), 0.41 * angle);
  }

  if (face) {
    const lean = (which) => -toTarget * leanFromVertical(hipsOf(poses[which].image), shouldersOf(poses[which].image));
    const feet = dist2(A.image[LM.leftAnkle], A.image[LM.rightAnkle]);
    put('stance', feet / dist2(A.image[LM.leftShoulder], A.image[LM.rightShoulder]), 0.9 * angle);
    // Lean at the top counts from address. A tilted phone, or one that stands a bit to the
    // side, adds the same error to both, so the difference is far more honest than the angle.
    put('leanChange', lean('top') - lean('address'), 0.9 * angle);

    // Lean at address has no such help. Forward bend looks like side lean when the phone is
    // to the side, so take that out, and skip it when the feet show that the phone was tilted.
    const slant = (part) => { const [l, r] = [A.image[LM['left' + part]], A.image[LM['right' + part]]].sort((p, q) => p.x - q.x); return Math.atan2(r.y - l.y, r.x - l.x) * DEG; };
    setup.phoneTilt = setup.offAngle < 15 ? (slant('Ankle') + slant('Heel')) / 2 : 0;
    if (setup.offAngle < 15 && Math.abs(setup.phoneTilt) < 5) {
      const hip = hipsOf(A.world), sho = shouldersOf(A.world);
      const forward = ((sho.x - hip.x) * facingX - (sho.z - hip.z) * facingZ) / (hip.y - sho.y);
      const slope = Math.tan(leanFromVertical(hipsOf(A.image), shouldersOf(A.image)) / DEG);
      put('addressTilt', -toTarget * Math.atan((slope - forward * facingX) / facingZ) * DEG, 0.5);
    }

    // From the side, a sideways move looks shorter than it is.
    const wide = Math.max(0.7, Math.abs(facingZ));
    const hipTop = moved(hipsOf, 'top'), hipHit = moved(hipsOf, 'impact');
    const headTop = moved(headOf, 'top'), headHit = moved(headOf, 'impact');
    put('sway', -toTarget * hipTop.x / wide, 0.95 * angle * whole);
    put('headDrift', -toTarget * headTop.x / wide, 0.9 * angle * whole);
    put('headLift', -headTop.y, 0.6 * whole);
    put('shift', toTarget * hipHit.x / wide, 0.9 * angle * speed * whole);
    put('headBehind', -toTarget * headHit.x / wide, 0.85 * angle * speed * whole);

    // What the legs, the arms and the upper body did, in the golfer's own directions.
    const point = (side, part) => (p) => p[side(part)], aside = (part, which) => (toTarget * moved(part, which).x) / wide;
    put('trailKneeOut', -aside(point(S.trail, 'Knee'), 'top'), 0.8 * single * angle * whole);
    put('leadKneeIn', -aside(point(S.lead, 'Knee'), 'top'), 0.8 * single * angle * whole);
    put('leadKneeOut', aside(point(S.lead, 'Knee'), 'impact'), 0.75 * single * angle * speed * whole);
    put('hitLean', lean('impact') - clamp(lean('address'), 0, 6), 0.8 * single * angle * speed);
    put('trailArmTop', bendOf(poses.top, 'world', S.trail('Shoulder'), S.trail('Elbow'), S.trail('Wrist')), 0.5 * armSeen('top', S.trail));
    const T = poses.top.image, sho = T[S.lead('Shoulder')], wri = T[S.lead('Wrist')];
    put('armTop', Math.atan2(sho.y - wri.y, Math.abs(wri.x - sho.x)) * DEG, 0.65 * angle * armSeen('top', S.lead));
    put('hipStart', hipStart(frames, found, setup, toTarget, cm), 0.6 * angle * clamp((found.framesInDown - 5) / 10, 0.1, 1) * whole);

    // Just after impact the arms cross the picture, so the flat angle is the honest one.
    const tThrough = throughTime(found);
    if (tThrough !== null) {
      poses.through = poseAt(frames, tThrough, 0.07 * down, planted);
      put('throughArm', bendOf(poses.through, 'image', S.lead('Shoulder'), S.lead('Elbow'), S.lead('Wrist')), 0.65 * angle * speed * armSeen('through', S.lead));
    }
    if (poses.finish) {
      const f = poses.finish.image, width = Math.abs(A.image[S.lead('Ankle')].x - A.image[S.trail('Ankle')].x) || 1;
      put('finishOver', toTarget * (f[S.lead('Ankle')].x - hipsOf(f).x) / width, 0.75 * angle);
      put('finishLean', lean('finish'), 0.7 * single * angle);
      // Below 0 the shoulders have traded places: the chest has turned past the target.
      const across = (q) => q[LM.leftShoulder].x - q[LM.rightShoulder].x;
      put('finishTurn', across(f) / (across(A.image) || 1), 0.65 * single * angle);
    }
  } else {
    const lean = (which) => toBall * leanFromVertical(hipsOf(poses[which].image), shouldersOf(poses[which].image));
    const knee = (side) => bendOf(A, 'image', side('Hip'), side('Knee'), side('Ankle'));
    const sh = shouldersOf(A.image), ha = handsOf(A.image);
    put('bend', lean('address'), 0.95 * angle);
    put('knee', (knee(S.lead) + knee(S.trail)) / 2, 0.85 * angle);
    put('armHang', Math.atan2(toBall * (ha.x - sh.x), ha.y - sh.y) * DEG, 0.75 * angle);

    const hipHit = moved(hipsOf, 'impact'), headHit = moved(headOf, 'impact'), headTop = moved(headOf, 'top');
    put('headLift', -headTop.y, 0.6 * whole);
    // Off the line, the hip shift toward the target looks like a move toward or away from the
    // ball. From here we cannot see that shift, so take out what good players have: about 10 cm.
    const line = Math.max(0.7, Math.abs(facingX)), shifted = hand * toBall * facingZ * 10 * (heightCm / 178);
    put('thrust', (toBall * hipHit.x - shifted) / line, 0.9 * angle * speed * whole);
    put('bendLoss', lean('address') - lean('impact'), 0.85 * angle * speed);
    put('headRise', -headHit.y, 0.8 * speed * whole);
    put('handsOut', cm(handsOut(found, toBall) * found.track.size), 0.65 * angle * speed);

    // The trail side is the near one, so its hip, knee and foot are seen well.
    const out = (part, which) => (toBall * moved(part, which).x) / line, trail = (part) => (p) => p[S.trail(part)];
    const bow = (which) => bendOf(poses[which], 'image', S.trail('Hip'), S.trail('Knee'), S.trail('Ankle'));
    put('hipDepth', -out(trail('Hip'), 'top'), 0.8 * single * angle * whole);
    put('thrustTop', out(hipsOf, 'top'), 0.85 * single * angle * whole);
    put('headIn', out(headOf, 'top'), 0.8 * single * angle * whole);
    put('bendTop', lean('address') - lean('top'), 0.85 * angle);
    put('trailKneeTop', bow('address') - bow('top'), 0.8 * single * angle);
    put('heelUp', moved(trail('Foot'), 'impact').y - moved(trail('Heel'), 'impact').y, 0.6 * speed * whole);
    // Where the weight sits over the foot, and small moves of the hands in and out, only hold when the phone stands on the line.
    // Off the line, the way the hands go along it and the half stance between body and near foot look like in and out. Both are known, so they are taken out.
    const along = hand * toBall * facingZ, half = 50 * dist3(A.world[LM.leftAnkle], A.world[LM.rightAnkle]);
    if (setup.offAngle < 12) put('balance', overFeet(A.image, S.trail, toBall, (along * half) / ruler.cmPerPx), 0.7 * angle);
    if (poses.back && setup.offAngle < 15) put('handsIn', out(handsOf, 'back') + (along * 42 * (heightCm / 178)) / line, 0.7 * angle * whole);
    const t = poses.top.image, wing = jointAngle(t[S.trail('Elbow')], t[S.trail('Shoulder')], t[S.trail('Hip')]);
    put('elbowFly', wing, 0.6 * angle * armSeen('top', S.trail));

    const hands = handsOf(poses.top.image), chest = shouldersOf(poses.top.image);
    put('handsPlane', Math.atan2(chest.y - hands.y, toBall * (chest.x - hands.x)) * DEG, 0.6 * angle);
  }

  return { metrics: out, poses, ruler, toTarget, toBall };
}

/** The moment on the way back when the hands pass this height over the hips, in body sizes. */
function crossing({ track, events }, level) {
  for (let i = 1; i < track.t.length; i++) {
    const [a, b] = [track.h[i - 1], track.h[i]];
    if (track.t[i] <= events.start || track.t[i] >= events.top || a >= level || b < level) continue;
    return track.t[i - 1] + ((level - a) / (b - a)) * (track.t[i] - track.t[i - 1]);
  }
  return null;
}

/**
 * When the hips start toward the target, as a share of the downswing: below 0 is before the hands
 * have turned round, 0.5 is halfway down. Counted from the first 20 percent of their way.
 */
function hipStart(frames, { events }, setup, toTarget, cm) {
  const down = events.impact - events.top, S = sides(setup.handed), planted = (f) => mean([S.lead('Heel'), S.lead('Foot'), S.lead('Ankle')].map((i) => f.image[i].x));
  const use = frames.filter((f) => f.t > events.top - 1.2 * down && f.t <= events.impact + 1e-6), at = use.map((f) => toTarget * cm(hipsOf(f.image).x - planted(f)));
  if (use.length < 8) return NaN;
  const calm = at.map((_, i) => mean(at.slice(Math.max(0, i - 2), i + 3))), low = Math.min(...calm), from = calm.indexOf(low), way = calm[calm.length - 1] - low;
  if (way < 4) return NaN; // hips that hardly move have no beginning
  const begins = use.findIndex((_, i) => i >= from && calm[i] > low + 0.2 * way);
  return (use[begins].t - events.top) / down;
}

/** Where the weight of the body is over the foot: 0 is the heel, 1 the toes. `aside` is what a phone off the line adds, in pixels. Shares of the body: Winter. */
function overFeet(p, foot, toBall, aside = 0) {
  const x = (a, b, k) => mid(a, b).x * k, part = (name) => mid(p[LM['left' + name]], p[LM['right' + name]]), hip = part('Hip'), sho = part('Shoulder'), knee = part('Knee');
  const weight = headOf(p).x * 0.081 + x(hip, sho, 0.497) + part('Elbow').x * 0.056 + handsOf(p).x * 0.044 + x(hip, knee, 0.2) + x(knee, part('Ankle'), 0.122);
  const heel = p[foot('Heel')].x, long = toBall * (p[foot('Foot')].x - heel);
  return long > 0 ? (toBall * (weight - heel) - aside) / long : NaN;
}

/** Moment after impact when the hands reach the belly on the target side. */
function throughTime({ track, events }) {
  const reach = track.t.findIndex((t, i) => t > events.impact && track.h[i] > 0.14);
  return reach < 0 ? null : track.t[reach];
}

/**
 * Over the top, seen from the hands only: at the same height, how much further from
 * the body are the hands coming down than they were going up? In body sizes.
 */
function handsOut({ track, events }, toBall) {
  const gaps = [];
  for (const level of [0.1, 0.16, 0.22, 0.28]) {
    let up = NaN, dn = NaN;
    for (let i = 1; i < track.t.length; i++) {
      const [h0, h1] = [track.h[i - 1], track.h[i]];
      if ((h0 - level) * (h1 - level) > 0 || h0 === h1) continue;
      const k = (level - h0) / (h1 - h0);
      const t = track.t[i - 1] + k * (track.t[i] - track.t[i - 1]);
      const x = track.x[i - 1] + k * (track.x[i] - track.x[i - 1]);
      if (t > events.start && t < events.top) up = x;
      if (t > events.top && t < events.impact && Number.isNaN(dn)) dn = x;
    }
    if (Number.isFinite(up) && Number.isFinite(dn)) gaps.push(toBall * (dn - up));
  }
  return gaps.length ? median(gaps) : NaN;
}
