// What to draw on the golfer's own picture, as plain data. The interface does the
// drawing. Roles: `bad` is what we saw, `goal` is where it should be, `ref` is a guide.

import { LM, sides } from '../engine/landmarks.js';
import { hipsOf, shouldersOf, headOf, handsOf, driftOf } from '../engine/measure.js';
import { dist2, mid, leanFromVertical } from '../engine/geometry.js';
import { faultById } from './faults.js';
import { METRICS, show, size, bandOf } from './metrics.js';

const RAD = Math.PI / 180;
const at = (x, y) => ({ x, y });
const line = (role, from, to) => ({ kind: 'line', role, from, to });
const arrow = (role, from, to) => ({ kind: 'arrow', role, from, to });
const ring = (role, centre, r) => ({ kind: 'ring', role, at: centre, r });
const path = (role, points) => ({ kind: 'path', role, points });

/**
 * @param id      fault id
 * @param read    from readSwing
 * @param frames  the tracked frames, needed only for hand paths
 * @param metric  the number that raised the fault, so picture and text show the same one
 * @returns {{ frame: string, shapes: object[], tag: {at, text}|null }}
 */
export function marksFor(id, read, { club = 'iron', units = 'metric', frames = [], metric: by } = {}) {
  const fault = faultById(id), { poses, ruler, setup, metrics, toTarget, toBall } = read;
  const frame = poses[fault.frame] ? fault.frame : fault.frame === 'through' ? 'impact' : 'top';
  const S = sides(setup.handed), view = setup.view;
  const A = poses.address.image, P = poses[frame].image;
  const px = (cm) => cm / ruler.cmPerPx;
  const drift = frame === 'address' ? at(0, 0) : driftOf(poses, frame, setup.handed);
  const then = (p) => at(p.x + drift.x, p.y + drift.y); // an address point, where it would be in this frame
  const hip = hipsOf(P), sho = shouldersOf(P), head = headOf(P);
  const trunk = dist2(hipsOf(A), shouldersOf(A)), headR = 0.24 * trunk;
  const top = head.y - headR * 1.4, foot = Math.max(P[LM.leftHeel].y, P[LM.rightHeel].y);
  const band = (metric) => bandOf(metric, { view, club });
  // Short on purpose: the words are next to the picture.
  const say = (metric) => (!metrics[metric] ? '' : METRICS[metric].unit === 'share' ? show(metric, metrics[metric].value) : size(metric, Math.abs(metrics[metric].value), units));
  const upright = (role, x, from = sho.y, to = foot) => line(role, at(x, from), at(x, to));

  // A trunk line from the hips, leaning `deg` away from vertical toward `side`.
  const lean = (role, deg, side, from = hip, long = 1.75) => line(role, from, at(from.x + side * Math.sin(deg * RAD) * trunk * long, from.y - Math.cos(deg * RAD) * trunk * long));
  const along = (role, from, to, long = 1.75) => line(role, from, at(from.x + (to.x - from.x) * long, from.y + (to.y - from.y) * long));
  const arm = (role) => path(role, [P[S.lead('Shoulder')], P[S.lead('Elbow')], P[S.lead('Wrist')]]);
  const straightArm = (role) => {
    const s = P[S.lead('Shoulder')], w = P[S.lead('Wrist')], long = dist2(s, P[S.lead('Elbow')]) + dist2(P[S.lead('Elbow')], w), now = dist2(s, w) || 1;
    return line(role, s, at(s.x + ((w.x - s.x) * long) / now, s.y + ((w.y - s.y) * long) / now));
  };
  const headMove = () => {
    const was = then(headOf(A));
    return { shapes: [ring('goal', was, headR), ring('bad', head, headR), ...(dist2(was, head) > headR * 0.5 ? [arrow('bad', was, head)] : [])], tag: at(head.x, head.y - headR * 1.5) };
  };
  const slide = (metric, x) => {
    const was = then(hipsOf(A));
    return { shapes: [upright('goal', x ?? was.x), upright('bad', hip.x), arrow('bad', at(x ?? was.x, hip.y), hip)], tag: at(hip.x, hip.y), metric };
  };

  const draw = {
    wideStance: () => feet(),
    narrowStance: () => feet(),
    setupTilt: () => ({ shapes: [lean('goal', (club === 'driver' ? 5 : 3) - (metrics.addressTilt?.value ?? 0) - toTarget * leanFromVertical(hip, sho), -toTarget), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'addressTilt' }),
    tooUpright: () => trunkBend(),
    tooBent: () => trunkBend(),
    kneesDeep: () => leg(),
    kneesLocked: () => leg(),
    reach: () => hang(),
    crowded: () => hang(),
    sway: () => slide('sway'),
    riseBack: () => height('headLift'),
    dipBack: () => height('headLift'),
    headDrift: () => ({ ...headMove(), metric: 'headDrift' }),
    // The goal is the lean the golfer started with, moved to where the hips are now.
    reverseTilt: () => { if (by === 'sway') return slide('sway'); if (by === 'headDrift') return { ...headMove(), metric: by }; const h0 = hipsOf(A), s0 = shouldersOf(A); return { shapes: [along('goal', hip, at(hip.x + s0.x - h0.x, hip.y + s0.y - h0.y)), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'leanChange' }; },
    shortTurn: () => ({ shapes: [line('bad', P[S.lead('Shoulder')], P[S.trail('Shoulder')]), line('ref', P[S.lead('Hip')], P[S.trail('Hip')])], tag: at(sho.x, sho.y), metric: 'shoulderTurn' }),
    armFold: () => ({ shapes: [straightArm('goal'), arm('bad')], tag: P[S.lead('Elbow')], metric: 'leadArmTop' }),
    overTheTop: () => handPaths(),
    earlyExtension: () => {
      // Drawn at the back of the hips, the line coaches use.
      const seat = -toBall * px(13), was = then(hipsOf(A));
      return { shapes: [upright('goal', was.x + seat, sho.y), upright('bad', hip.x + seat, sho.y), arrow('bad', at(was.x + seat, hip.y), at(hip.x + seat, hip.y))], tag: at(hip.x + seat, hip.y), metric: 'thrust' };
    },
    posture: () => (by === 'headRise' ? height(by) : { shapes: [lean('goal', metrics.bend?.value ?? 30, toBall), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'bendLoss' }),
    hangBack: () => (by === 'headBehind' ? { ...headMove(), metric: by } : slide('shift', then(hipsOf(A)).x + toTarget * px(9))),
    lunge: () => (by === 'shift' ? slide('shift', then(hipsOf(A)).x + toTarget * px(12)) : { ...headMove(), metric: 'headBehind' }),
    throughArm: () => ({ shapes: [straightArm('goal'), arm('bad')], tag: P[S.lead('Elbow')], metric: 'throughArm' }),
    finish: () => ({ shapes: [upright('goal', P[S.lead('Ankle')].x, sho.y), upright('bad', hip.x, sho.y)], tag: at(hip.x, hip.y), metric: 'finishOver' }),
  };

  function feet() {
    const l = P[LM.leftAnkle], r = P[LM.rightAnkle], y = foot + headR * 0.35, centre = mid(l, r).x;
    const half = (dist2(P[LM.leftShoulder], P[LM.rightShoulder]) * (club === 'driver' ? 1.6 : 1.4)) / 2;
    return { shapes: [line('goal', at(centre - half, y + headR * 0.45), at(centre + half, y + headR * 0.45)), line('bad', at(l.x, y), at(r.x, y))], tag: at(centre, y), metric: 'stance' };
  }
  function trunkBend() {
    const { ok } = band('bend');
    return { shapes: [lean('goal', (ok[0] + ok[1]) / 2, toBall), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'bend' };
  }
  function leg() {
    return { shapes: [path('bad', [P[S.trail('Hip')], P[S.trail('Knee')], P[S.trail('Ankle')]])], tag: P[S.trail('Knee')], metric: 'knee' };
  }
  function hang() {
    const hands = handsOf(P);
    return { shapes: [line('goal', sho, at(sho.x, hands.y)), line('bad', sho, hands)], tag: hands, metric: 'armHang' };
  }
  function height(metric) {
    const was = then(headOf(A)), w = headR * 2.6;
    return { shapes: [line('goal', at(head.x - w, was.y), at(head.x + w, was.y)), line('bad', at(head.x - w, head.y), at(head.x + w, head.y)), arrow('bad', at(head.x + w * 0.7, was.y), at(head.x + w * 0.7, head.y))], tag: at(head.x + w, head.y), metric };
  }
  function handPaths() {
    const { start, top: t1, impact } = read.found.events;
    const trail = (from, to) => frames.filter((f) => f.t >= from && f.t <= to).map((f) => handsOf(f.image));
    const up = trail(start, t1), down = trail(t1, impact);
    return { shapes: [path('goal', up), path('bad', down)].filter((s) => s.points.length > 1), tag: down[down.length >> 1] ?? handsOf(P), metric: 'handsOut' };
  }

  const out = draw[id]?.() ?? { shapes: [], tag: null };
  return { frame, shapes: out.shapes, tag: out.tag && out.metric ? { at: out.tag, text: say(out.metric), clear: across(out.shapes, out.tag, headR) } : null };
}

/** Left and right edge of what is drawn at the height of the label, so it can sit beside it. */
function across(shapes, tag, slack) {
  const xs = [tag.x];
  const seg = (a, b) => {
    const lo = Math.min(a.y, b.y) - slack, hi = Math.max(a.y, b.y) + slack;
    if (tag.y < lo || tag.y > hi) return;
    if (Math.abs(b.y - a.y) < slack) xs.push(a.x, b.x);
    else xs.push(a.x + (b.x - a.x) * Math.min(1, Math.max(0, (tag.y - a.y) / (b.y - a.y))));
  };
  for (const s of shapes) {
    if (s.kind === 'ring') { if (Math.abs(tag.y - s.at.y) < s.r + slack) xs.push(s.at.x - s.r, s.at.x + s.r); }
    else if (s.kind === 'path') s.points.slice(1).forEach((p, i) => seg(s.points[i], p));
    else seg(s.from, s.to);
  }
  return [Math.min(...xs), Math.max(...xs)];
}
