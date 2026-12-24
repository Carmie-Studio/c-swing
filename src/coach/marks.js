// What to draw on the golfer's own picture, as plain data. The interface does the
// drawing. Roles: `bad` is what we saw, `goal` is where it should be, `ref` is a guide.

import { LM, sides } from '../engine/landmarks.js';
import { hipsOf, shouldersOf, headOf, handsOf, driftOf } from '../engine/measure.js';
import { dist2, mid, leanFromVertical } from '../engine/geometry.js';
import { faultById } from './faults.js';
import { show, size, bandOf, worded } from './metrics.js';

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
  const { legs = 1, seat = 13 } = read.figure ?? {}; // the drawn goose has shorter legs and more behind its hips, in cm
  const drift = frame === 'address' ? at(0, 0) : driftOf(poses, frame, setup);
  const then = (p) => at(p.x + drift.x, p.y + drift.y); // an address point, where it would be in this frame
  const hip = hipsOf(P), sho = shouldersOf(P), head = headOf(P);
  const trunk = dist2(hipsOf(A), shouldersOf(A)), headR = 0.24 * trunk;
  const top = head.y - headR * 1.4, foot = Math.max(P[LM.leftHeel].y, P[LM.rightHeel].y);
  const band = (metric) => bandOf(metric, { view, club });
  // Short on purpose: the words are next to the picture.
  const say = (metric) => (!metrics[metric] ? '' : worded(metric) ? show(metric, metrics[metric].value) : size(metric, Math.abs(metrics[metric].value), units));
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
    weightToes: () => stand(),
    weightHeels: () => stand(),
    // The goal is where the hands started, at the height they have now.
    handsInside: () => handsGo(),
    handsOutside: () => handsGo(),
    trailKneeOut: () => knee(S.trail, 'trailKneeOut'),
    leadKneeIn: () => knee(S.lead, 'leadKneeIn'),
    legSlide: () => (by === 'shift' ? slide('shift') : knee(S.lead, 'leadKneeOut')),
    tipIn: () => ({ ...headMove(), metric: 'headIn' }),
    legLocks: () => bentLeg(),
    legSits: () => bentLeg(),
    hipsStuck: () => hipLine('hipDepth', toBall * -px(7)),
    hipsInTop: () => hipLine('thrustTop', 0),
    postureTop: () => ({ shapes: [lean('goal', metrics.bend?.value ?? 30, toBall), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'bendTop' }),
    flyingElbow: () => ({ shapes: [line('ref', P[S.trail('Shoulder')], P[S.trail('Hip')]), line('bad', P[S.trail('Shoulder')], P[S.trail('Elbow')])], tag: P[S.trail('Elbow')], metric: 'elbowFly' }),
    trailArmFold: () => ({ shapes: [path('bad', [P[S.trail('Shoulder')], P[S.trail('Elbow')], P[S.trail('Wrist')]])], tag: P[S.trail('Elbow')], metric: 'trailArmTop' }),
    armsRunOn: () => { const s = P[S.lead('Shoulder')], w = P[S.lead('Wrist')], way = Math.sign(w.x - s.x) || 1, long = dist2(s, w); return { shapes: [line('goal', s, at(s.x + way * Math.cos(45 * RAD) * long, s.y - Math.sin(45 * RAD) * long)), line('bad', s, w)], tag: w, metric: 'armTop' }; },
    armsFirst: () => ({ ...slide('hipStart', then(hipsOf(A)).x + toTarget * px(4) * legs), metric: 'hipStart' }),
    heelJump: () => { const heel = P[S.trail('Heel')], was = then(A[S.trail('Heel')]); return { shapes: [line('goal', at(was.x - headR, was.y), at(was.x + headR, was.y)), arrow('bad', at(heel.x, was.y), heel), ring('bad', heel, headR * 0.45)], tag: heel, metric: 'heelUp' }; },
    tipBack: () => chestLean(),
    onTop: () => chestLean(),
    shortFinish: () => ({ shapes: [line('bad', P[S.lead('Shoulder')], P[S.trail('Shoulder')])], tag: at(sho.x, sho.y), metric: 'finishTurn' }),
    leanFinish: () => ({ shapes: [upright('goal', hip.x, top), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'finishLean' }),
    armFold: () => ({ shapes: [straightArm('goal'), arm('bad')], tag: P[S.lead('Elbow')], metric: 'leadArmTop' }),
    overTheTop: () => handPaths(),
    earlyExtension: () => {
      // Drawn at the back of the hips, the line coaches use.
      const back = -toBall * px(seat), was = then(hipsOf(A));
      return { shapes: [upright('goal', was.x + back, sho.y), upright('bad', hip.x + back, sho.y), arrow('bad', at(was.x + back, hip.y), at(hip.x + back, hip.y))], tag: at(hip.x + back, hip.y), metric: 'thrust' };
    },
    posture: () => (by === 'headRise' ? height(by) : { shapes: [lean('goal', metrics.bend?.value ?? 30, toBall), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'bendLoss' }),
    hangBack: () => (by === 'headBehind' ? { ...headMove(), metric: by } : slide('shift', then(hipsOf(A)).x + toTarget * px(9) * legs)),
    lunge: () => (by === 'shift' ? slide('shift', then(hipsOf(A)).x + toTarget * px(12) * legs) : { ...headMove(), metric: 'headBehind' }),
    throughArm: () => ({ shapes: [straightArm('goal'), arm('bad')], tag: P[S.lead('Elbow')], metric: 'throughArm' }),
    finish: () => ({ shapes: [upright('goal', P[S.lead('Ankle')].x, sho.y), upright('bad', hip.x, sho.y)], tag: at(hip.x, hip.y), metric: 'finishOver' }),
  };

  function stand() {
    const y = foot, x = (sho.x + hip.x) / 2, toe = P[S.trail('Foot')], heel = P[S.trail('Heel')], middle = mid(toe, heel).x;
    return { shapes: [upright('goal', middle, hip.y), line('bad', at(x, hip.y), at(heel.x + (toe.x - heel.x) * (metrics.balance?.value ?? 0.5), y))], tag: at(x, hip.y), metric: 'balance' };
  }
  function handsGo() {
    const hands = handsOf(P), was = then(handsOf(A));
    return { shapes: [upright('goal', was.x, hands.y - headR * 2, hands.y + headR * 2), arrow('bad', at(was.x, hands.y), hands)], tag: hands, metric: 'handsIn' };
  }
  function knee(side, metric) {
    const k = P[side('Knee')], a = P[side('Ankle')];
    return { shapes: [upright('goal', a.x, k.y - headR, a.y), path('bad', [P[side('Hip')], k, a])], tag: k, metric };
  }
  function bentLeg() {
    const [h, k, a] = ['Hip', 'Knee', 'Ankle'].map((part) => P[S.trail(part)]);
    return { shapes: [path('bad', [h, k, a])], tag: k, metric: 'trailKneeTop' };
  }
  /** Where the back of the hips is and where a good turn would have it. */
  function hipLine(metric, goal) {
    const side = metric === 'hipDepth' ? (p) => p[S.trail('Hip')] : hipsOf, back = -toBall * px(seat), was = then(side(A)), now = side(P);
    return { shapes: [upright('goal', was.x + back + goal, sho.y), upright('bad', now.x + back, sho.y), arrow('bad', at(was.x + back + goal, now.y), at(now.x + back, now.y))], tag: at(now.x + back, now.y), metric };
  }
  function chestLean() {
    if (by === 'headBehind') return { ...headMove(), metric: by };
    const now = toTarget * leanFromVertical(hip, sho) * -1, start = now - (metrics.hitLean?.value ?? 0);
    return { shapes: [lean('goal', start + 9, -toTarget), along('bad', hip, sho)], tag: at(sho.x, top), metric: 'hitLean' };
  }
  function feet() {
    const l = P[LM.leftAnkle], r = P[LM.rightAnkle], y = foot + headR * 0.35, centre = mid(l, r).x;
    const half = (dist2(P[LM.leftShoulder], P[LM.rightShoulder]) * legs * (club === 'driver' ? 1.6 : 1.4)) / 2;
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
