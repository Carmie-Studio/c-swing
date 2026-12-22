// Draws the simulated golfer and the driving range, painter style: far parts first.
// One light: a low morning sun from the target side, so every shape is brighter there
// and the shadow is long. At night the light comes from the floodlight on the same side.

import { LM } from '../engine/landmarks.js';

export const DAY = {
  skyTop: '#b9d3d8', sky: '#dde8e3', low: '#f4ecdc', sun: '255, 233, 196', hills: '#c2d3ca', wood: '#a3bdad', trees: '#7d9f8a',
  far: '#a9c5a3', turf: '#5f9969', stripe: '255, 255, 255', fog: '237, 241, 236',
  mat: '#2f7650', matLine: '#3a845c', edge: '#205a3c', board: '#fbfdfa', post: '#8c9389', number: '#12261e',
  shadow: 'rgba(14, 48, 32, .3)',
  skin: ['#a56c49', '#c98f68', '#dfab88'], shirt: ['#c9c6b8', '#efece1', '#fffdf7'], trouser: ['#1f3049', '#2f4666', '#47608a'],
  shoe: ['#c4c6c0', '#f1f1ec', '#ffffff'], sole: '#2a2f33', cap: ['#124a2f', '#1f6b45', '#3a8f63'], hair: '#3b2a1f',
  belt: '#23201d', buckle: '#d9d6c8', glove: ['#cfd2cc', '#f7f7f3', '#ffffff'], shaft: '#7e888c', grip: '#1c2124', head: '#4c565b', ball: '#ffffff',
};
export const NIGHT = {
  ...DAY,
  skyTop: '#0b1714', sky: '#142b23', low: '#23453a', sun: '222, 240, 214', hills: '#1b352c', wood: '#15291f', trees: '#0f2019',
  far: '#2c5943', turf: '#1f4a34', stripe: '214, 240, 219', fog: '16, 32, 26', star: '#dbeae1',
  mat: '#1f5a3e', matLine: '#28694a', edge: '#123826', board: '#e4ece5', post: '#66706a',
  shadow: 'rgba(2, 10, 7, .5)',
  shirt: ['#a9aba0', '#dcdcd1', '#f6f5ec'], trouser: ['#24374f', '#38526f', '#577499'], skin: ['#8f5f42', '#b98360', '#d9a582'], shaft: '#b3bcbf', head: '#8d979c',
};

// ---------------------------------------------------------------- shapes

/** Convex outline around a set of circles: gives soft, body like shapes. */
function hull(circles) {
  const pts = [];
  for (const c of circles) for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    pts.push([c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * (c.flat ?? 1) * c.r]);
  }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => {
    const h = [];
    for (const p of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }
    h.pop();
    return h;
  };
  return [...half(pts), ...half(pts.reverse())];
}
const trace = (ctx, points) => { points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };

/** Fills a shape from its shaded side to its sunny side. `tones` is [shade, base, light]. */
function blob(ctx, circles, tones, sun) {
  const shape = hull(circles), xs = shape.map((p) => p[0]), a = Math.min(...xs), b = Math.max(...xs);
  const fill = ctx.createLinearGradient(sun > 0 ? a : b, 0, sun > 0 ? b : a, 0);
  fill.addColorStop(0, tones[0]); fill.addColorStop(0.45, tones[1]); fill.addColorStop(0.8, tones[1]); fill.addColorStop(1, tones[2]);
  ctx.beginPath();
  trace(ctx, shape);
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------------------------------------------------------------- the range

const BOARDS = [[0.2, 100, 1], [0.44, 150, 0.7], [0.9, 200, 0.52]];

/**
 * @param horizon  its height in the picture
 * @param tall     how tall the golfer is in the picture: everything else follows from that
 * @param sun      1 when the light comes from the right of the picture, -1 from the left
 */
export function drawRange(ctx, W, H, horizon, C, tall, { sun = 1, boards = true } = {}) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, C.skyTop); sky.addColorStop(0.62, C.sky); sky.addColorStop(1, C.low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 1);

  if (C.star) {
    ctx.fillStyle = C.star;
    for (let i = 0; i < 40; i++) { // always the same stars
      ctx.globalAlpha = 0.15 + 0.5 * ((i * 0.317) % 1);
      ctx.beginPath(); ctx.arc(((i * 0.61803) % 1) * W, ((i * 0.41421 + 0.13) % 1) * horizon * 0.62, tall * 0.0014 * (1 + (i % 3)), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const sx = sun > 0 ? W * 0.84 : W * 0.16, sy = C.star ? horizon * 0.2 : horizon - tall * 0.2, reach = tall * (C.star ? 1.1 : 1.35);
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, reach);
  glow.addColorStop(0, `rgba(${C.sun}, ${C.star ? 0.34 : 0.95})`); glow.addColorStop(0.18, `rgba(${C.sun}, ${C.star ? 0.13 : 0.6})`); glow.addColorStop(1, `rgba(${C.sun}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, horizon + 1);

  const ridge = (color, base, waves) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 1);
    for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, horizon - tall * (base + waves.reduce((s, [size, long, off]) => s + size * Math.sin((x / tall) * long + off), 0)));
    ctx.lineTo(W, horizon + 1);
    ctx.fill();
  };
  const mist = (y, high, share) => {
    const f = ctx.createLinearGradient(0, y - high, 0, y + high);
    f.addColorStop(0, `rgba(${C.fog}, 0)`); f.addColorStop(0.5, `rgba(${C.fog}, ${share})`); f.addColorStop(1, `rgba(${C.fog}, 0)`);
    ctx.fillStyle = f;
    ctx.fillRect(0, y - high, W, high * 2);
  };
  ridge(C.hills, 0.17, [[0.045, 1.5, 0.4], [0.014, 4.3, 2]]);
  mist(horizon - tall * 0.12, tall * 0.09, 0.7);
  ridge(C.wood, 0.085, [[0.022, 2.6, 2.2], [0.01, 7.7, 0.4]]);
  mist(horizon - tall * 0.05, tall * 0.055, 0.75);

  // Trees: round crowns and a few slim ones, the same wood every time.
  ctx.fillStyle = C.trees;
  ctx.beginPath();
  for (let i = 0, x = -tall * 0.1; x < W + tall * 0.1; i++) {
    const size = tall * (0.034 + 0.026 * ((i * 0.618) % 1)), slim = i % 7 === 3;
    ctx.moveTo(x + size, horizon - size * 0.6);
    ctx.ellipse(x, horizon - size * (slim ? 1.3 : 0.6), size * (slim ? 0.42 : 1), size * (slim ? 1.7 : 0.95), 0, 0, 7);
    x += size * (slim ? 0.8 : 1.25);
  }
  ctx.fill();
  ctx.fillRect(0, horizon - tall * 0.018, W, tall * 0.02);

  const ground = ctx.createLinearGradient(0, horizon, 0, horizon + (H - horizon) * 0.7);
  ground.addColorStop(0, C.far); ground.addColorStop(1, C.turf);
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, W, H - horizon);
  // Mowing stripes run to one point behind the golfer.
  const vx = W * 0.56, deep = H - horizon, wide = tall * 0.62;
  ctx.fillStyle = `rgba(${C.stripe}, ${C.star ? 0.045 : 0.1})`;
  ctx.beginPath();
  for (let n = -14; n < 14; n += 2) {
    const k = deep / (tall * 0.5);
    ctx.moveTo(vx + (n - 0.4) * wide * 0.05, horizon); ctx.lineTo(vx + (n + 0.6) * wide * 0.05, horizon);
    ctx.lineTo(vx + (n + 0.6) * wide * k, H); ctx.lineTo(vx + (n - 0.4) * wide * k, H); ctx.closePath();
  }
  ctx.fill();
  mist(horizon + tall * 0.02, tall * 0.07, C.star ? 0.5 : 0.62);

  // Balls that others have hit.
  ctx.fillStyle = C.ball;
  for (let i = 0; i < 17; i++) {
    const y = ((i * 0.277 + 0.06) % 0.36), x = ((i * 0.618 + 0.09) % 1);
    ctx.globalAlpha = 0.45 + y;
    ctx.beginPath(); ctx.arc(x * W, horizon + tall * (0.05 + y), tall * (0.0035 + 0.013 * y), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (boards) for (const [x, yards, s] of BOARDS) drawBoard(ctx, x * W, horizon + 0.04 * tall * s, tall * s, String(yards), C);
}

function drawBoard(ctx, x, y, tall, text, C) {
  const w = 0.145 * tall, high = 0.082 * tall;
  ctx.fillStyle = C.post;
  for (const d of [-0.34, 0.34]) ctx.fillRect(x + d * w - tall * 0.004, y - high * 0.2, tall * 0.008, high * 0.75);
  ctx.fillStyle = C.board;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - high, w, high, high * 0.16); ctx.fill();
  ctx.fillStyle = C.number;
  ctx.font = `820 ${high * 0.7}px Archivo, system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - high * 0.47);
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}

/** The hitting mat, with its rubber edge and the lines in the carpet. */
export function drawMat(ctx, cam, C) {
  const at = (x, z, y = 0) => cam.project({ x, y, z });
  const quad = (x0, x1, z0, z1, y, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z], i) => { const p = at(x, z, y); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.fill();
  };
  quad(-1.13, 1.13, -0.52, 1.24, -0.035, C.edge);
  quad(-1.1, 1.1, -0.49, 1.2, 0, C.mat);
  ctx.strokeStyle = C.matLine;
  ctx.lineWidth = Math.max(1, Math.abs(at(0.006, 0).x - at(0, 0).x));
  ctx.beginPath();
  for (let x = -1.05; x < 1.08; x += 0.07) { const a = at(x, -0.49), b = at(x, 1.2); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  ctx.stroke();
}

// ---------------------------------------------------------------- the golfer

/** @param cam result of camera(), @param shot result of swing.pose(t) */
export function drawGolfer(ctx, cam, shot, ball, { scale = 1, colors = DAY, background = true, after = 0, handed = 'right' } = {}) {
  const C = colors, W = cam.width, H = cam.height;
  ctx.save();
  ctx.scale(scale, scale);
  // The sun stands on the target side, wherever that is in this picture.
  const sun = Math.sign(cam.project({ x: 1, y: 1, z: 0 }).x - cam.project({ x: -1, y: 1, z: 0 }).x) || 1;
  if (background) {
    const feet = cam.project({ x: 0, y: 0, z: 0.1 }).y, head = cam.project({ x: 0, y: 1.78, z: 0 }).y;
    drawRange(ctx, W, H, feet - (feet - head) * 0.4, C, feet - head, { sun, boards: false });
    drawMat(ctx, cam, C);
  }

  const J = shot.joints, P = J.map((q) => cam.project(q));
  const metre = Math.abs(cam.project({ x: 0, y: 1, z: 0 }).y - cam.project({ x: 0, y: 0, z: 0 }).y);
  const px = (p, metres) => metres * metre * (P[LM.leftHip].depth / p.depth);
  const dot = (p, r) => ({ x: p.x, y: p.y, r: Math.abs(px(p, r)) });
  const between = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, depth: a.depth + (b.depth - a.depth) * k });
  const near = (a, b) => P[a].depth < P[b].depth + 0.14;
  const dim = (t) => [t[0], t[0], t[1]]; // the arm and leg behind are in the shade

  // The long shadow, one shape, so it is never darker where parts overlap.
  const flat = (q, r) => { const p = cam.project({ x: q.x - q.y * 0.82, y: 0, z: q.z + q.y * 0.16 }); return { ...dot(p, r), flat: 0.34 }; };
  ctx.fillStyle = C.shadow;
  ctx.beginPath();
  const cast = (list) => trace(ctx, hull(list.map(([q, r]) => flat(q, r))));
  for (const s of ['left', 'right']) {
    cast([[J[LM[s + 'Hip']], 0.09], [J[LM[s + 'Knee']], 0.07]]);
    cast([[J[LM[s + 'Knee']], 0.07], [J[LM[s + 'Ankle']], 0.06]]);
    cast([[J[LM[s + 'Heel']], 0.05], [J[LM[s + 'Foot']], 0.05]]);
    cast([[J[LM[s + 'Shoulder']], 0.06], [J[LM[s + 'Elbow']], 0.045]]);
    cast([[J[LM[s + 'Elbow']], 0.045], [J[LM[s + 'Wrist']], 0.035]]);
  }
  cast([[J[LM.leftShoulder], 0.07], [J[LM.rightShoulder], 0.07], [J[LM.leftHip], 0.09], [J[LM.rightHip], 0.09]]);
  cast([[J[LM.leftEar], 0.09], [J[LM.rightEar], 0.09]]);
  cast([[shot.hands, 0.014], [shot.clubHead, 0.02]]);
  ctx.fill();

  const parts = [];
  const add = (depth, paint) => parts.push({ depth, paint });
  const limb = (a, b, ra, rb, tones, bias = 0) => add((P[a].depth + P[b].depth) / 2 + bias, () => blob(ctx, [dot(P[a], ra), dot(P[b], rb)], tones, sun));

  for (const [side, other] of [['left', 'right'], ['right', 'left']]) {
    const f = near(LM[side + 'Hip'], LM[other + 'Hip']), g = near(LM[side + 'Shoulder'], LM[other + 'Shoulder']);
    const S = P[LM[side + 'Shoulder']], E = P[LM[side + 'Elbow']], heel = P[LM[side + 'Heel']], toe = P[LM[side + 'Foot']];
    const cloth = f ? C.trouser : dim(C.trouser);
    limb(LM[side + 'Hip'], LM[side + 'Knee'], 0.086, 0.064, cloth);
    limb(LM[side + 'Knee'], LM[side + 'Ankle'], 0.064, 0.048, cloth);
    add((heel.depth + toe.depth) / 2 + 0.01, () => {
      const low = px(toe, 0.02);
      ctx.fillStyle = C.sole; ctx.beginPath(); trace(ctx, hull([{ ...dot(heel, 0.04), y: heel.y + low }, { ...dot(toe, 0.038), y: toe.y + low }])); ctx.fill();
      blob(ctx, [dot(heel, 0.042), dot(toe, 0.036), dot(between(heel, P[LM[side + 'Ankle']], 0.5), 0.036)], f ? C.shoe : dim(C.shoe), sun);
    });
    limb(LM[side + 'Shoulder'], LM[side + 'Elbow'], 0.043, 0.038, g ? C.skin : dim(C.skin), -0.03);
    add((S.depth + E.depth) / 2 - 0.035, () => blob(ctx, [dot(S, 0.066), dot(between(S, E, 0.62), 0.056)], g ? C.shirt : dim(C.shirt), sun));
    limb(LM[side + 'Elbow'], LM[side + 'Wrist'], 0.039, 0.027, g ? C.skin : dim(C.skin), -0.05);
  }

  const mean = (...ids) => ids.reduce((s, i) => s + P[i].depth, 0) / ids.length;
  const [LS, RS, LH, RH] = [LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip].map((i) => P[i]);
  const trunk = mean(LM.leftShoulder, LM.rightShoulder, LM.leftHip, LM.rightHip);
  const hips = between(LH, RH, 0.5), neck = between(LS, RS, 0.5);
  add(trunk, () => {
    const shape = [dot(LS, 0.068), dot(RS, 0.068), dot(LH, 0.096), dot(RH, 0.096)];
    blob(ctx, shape, C.shirt, sun);
    // Trousers from the belt down, cut along the line across the body.
    const up = { x: neck.x - hips.x, y: neck.y - hips.y }, long = Math.hypot(up.x, up.y) || 1, nx = up.x / long, ny = up.y / long;
    const lift = px(hips, 0.105), at = { x: hips.x + nx * lift, y: hips.y + ny * lift };
    const slope = Math.abs(RH.x - LH.x) > px(hips, 0.12) ? Math.max(-0.35, Math.min(0.35, (RH.y - LH.y) / (RH.x - LH.x))) : Math.max(-0.35, Math.min(0.35, -nx / (ny || -1)));
    const far = px(hips, 0.6), line = (x) => at.y + (x - at.x) * slope;
    ctx.save();
    ctx.beginPath(); trace(ctx, hull(shape)); ctx.clip();
    const cloth = ctx.createLinearGradient(hips.x - sun * px(hips, 0.2), 0, hips.x + sun * px(hips, 0.2), 0);
    cloth.addColorStop(0, C.trouser[0]); cloth.addColorStop(0.5, C.trouser[1]); cloth.addColorStop(1, C.trouser[2]);
    ctx.fillStyle = cloth;
    ctx.beginPath(); trace(ctx, [[at.x - far, line(at.x - far)], [at.x + far, line(at.x + far)], [at.x + far, at.y + far], [at.x - far, at.y + far]]); ctx.fill();
    ctx.strokeStyle = C.belt; ctx.lineWidth = px(hips, 0.03);
    ctx.beginPath(); ctx.moveTo(at.x - far, line(at.x - far)); ctx.lineTo(at.x + far, line(at.x + far)); ctx.stroke();
    // The buckle is where the belly points: a quarter turn from the line between the hips, on the side of the toes.
    const across = { x: J[LM.rightHip].x - J[LM.leftHip].x, z: J[LM.rightHip].z - J[LM.leftHip].z }, size = Math.hypot(across.x, across.z) || 1;
    const c = { x: (J[LM.leftHip].x + J[LM.rightHip].x) / 2, y: J[LM.leftHip].y, z: (J[LM.leftHip].z + J[LM.rightHip].z) / 2 };
    const front = cam.project({ x: c.x + (across.z / size) * 0.1, y: c.y, z: c.z - (across.x / size) * 0.1 });
    if (front.depth < hips.depth - 0.03) { ctx.fillStyle = C.buckle; ctx.beginPath(); ctx.roundRect(front.x - px(front, 0.02), line(front.x) - px(front, 0.013), px(front, 0.04), px(front, 0.026), px(front, 0.005)); ctx.fill(); }
    ctx.restore();
  });
  // The neck comes out of the shirt, so it is painted before it.
  add(trunk + 0.001, () => blob(ctx, [dot(neck, 0.056), dot(between(P[LM.leftEar], P[LM.rightEar], 0.5), 0.054)], dim(C.skin), sun));

  const head = between(P[LM.leftEar], P[LM.rightEar], 0.5);
  add(head.depth - 0.06, () => {
    const nose = P[LM.nose], r = px(head, 0.1), dx = (nose.x - head.x) / r, facing = nose.depth < head.depth + 0.03;
    ctx.save();
    ctx.translate(head.x, head.y + r * 0.06);
    // Hair below the cap, then the face in front of it.
    ctx.fillStyle = C.hair;
    ctx.beginPath(); ctx.ellipse(-dx * r * 0.28, -r * 0.02, r * 0.86, r * 0.92, 0, 0, 7); ctx.fill();
    if (facing) {
      const face = ctx.createLinearGradient(-sun * r, 0, sun * r, 0);
      face.addColorStop(0, C.skin[0]); face.addColorStop(0.42, C.skin[1]); face.addColorStop(1, C.skin[2]);
      ctx.fillStyle = face;
      ctx.beginPath(); ctx.ellipse(dx * r * 0.3, r * 0.1, r * (0.78 - 0.1 * Math.min(1, Math.abs(dx))), r * 0.96, 0, 0, 7); ctx.fill();
      // An ear shows as soon as the head turns.
      if (Math.abs(dx) > 0.45) { ctx.fillStyle = C.skin[0]; ctx.beginPath(); ctx.ellipse(-dx * r * 0.22, r * 0.14, r * 0.13, r * 0.2, 0, 0, 7); ctx.fill(); }
      // The brim keeps the eyes in the shade: golfers look down at the ball.
      ctx.save();
      ctx.beginPath(); ctx.ellipse(dx * r * 0.3, r * 0.1, r * 0.78, r * 0.96, 0, 0, 7); ctx.clip();
      ctx.fillStyle = 'rgba(38, 22, 14, .34)';
      ctx.fillRect(-r * 1.4, -r * 0.7, r * 2.8, r * 0.83);
      ctx.restore();
    }
    const cap = ctx.createLinearGradient(-sun * r, 0, sun * r, 0);
    cap.addColorStop(0, C.cap[0]); cap.addColorStop(0.5, C.cap[1]); cap.addColorStop(1, C.cap[2]);
    ctx.fillStyle = cap;
    ctx.beginPath(); ctx.ellipse(-dx * r * 0.05, -r * 0.26, r * 0.96, r * 0.86, 0, Math.PI, 0); ctx.quadraticCurveTo(-dx * r * 0.05, -r * 0.08, -r * 0.96 - dx * r * 0.05, -r * 0.26); ctx.fill();
    if (facing) {
      // Seen from the front the brim is a wide crescent, from the side a long blade.
      const out = Math.min(1, Math.abs(dx)), bx = dx * r * 0.92;
      ctx.fillStyle = C.cap[0];
      ctx.beginPath(); ctx.ellipse(bx * 0.8, -r * 0.19, r * (0.8 - 0.12 * out), r * (0.2 - 0.09 * out), dx * 0.12, 0, 7); ctx.fill();
      ctx.fillStyle = cap;
      ctx.beginPath(); ctx.ellipse(bx * 0.8, -r * 0.235, r * (0.8 - 0.12 * out), r * (0.17 - 0.08 * out), dx * 0.12, 0, 7); ctx.fill();
    }
    ctx.restore();
  });

  const hands = cam.project(shot.hands), tip = cam.project(shot.clubHead);
  add((hands.depth * 2 + tip.depth) / 3 - 0.08, () => {
    const dx = tip.x - hands.x, dy = tip.y - hands.y, long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long;
    const on = (k) => [hands.x + dx * k, hands.y + dy * k];
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.shaft; ctx.lineWidth = Math.max(1.6, px(hands, 0.011));
    ctx.beginPath(); ctx.moveTo(...on(0.12)); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = C.grip; ctx.lineWidth = Math.max(2.4, px(hands, 0.021));
    ctx.beginPath(); ctx.moveTo(...on(-0.06)); ctx.lineTo(...on(0.17)); ctx.stroke();
    // A blade: heel on the shaft, toe away from the golfer.
    const t = cam.project({ x: shot.clubHead.x, y: shot.clubHead.y + 0.02, z: shot.clubHead.z + 0.075 });
    let ox = t.x - tip.x, oy = t.y - tip.y;
    const least = px(tip, 0.055), got = Math.hypot(ox, oy);
    if (got < least) { ox = -uy * least; oy = ux * least; if (oy > 0 && tip.y > hands.y) { ox = -ox; oy = -oy; } }
    ctx.fillStyle = C.head;
    ctx.beginPath(); trace(ctx, hull([dot(tip, 0.014), { x: tip.x + ox, y: tip.y + oy, r: px(tip, 0.026) }, { x: tip.x + ux * px(tip, 0.014), y: tip.y + uy * px(tip, 0.014), r: px(tip, 0.014) }])); ctx.fill();
  });
  // One glove, on the lead hand. The other hand sits below it.
  const lead = handed === 'left' ? 'right' : 'left', trail = lead === 'left' ? 'right' : 'left';
  const low = between(hands, tip, 0.05), knuckle = (side) => cam.project(J[LM[side + 'Index']]);
  add(hands.depth - 0.1, () => blob(ctx, [dot(hands, 0.036), dot(knuckle(lead), 0.034)], C.glove, sun));
  add(hands.depth - 0.101, () => blob(ctx, [dot(low, 0.033), dot(between(low, knuckle(trail), 0.6), 0.03)], C.skin, sun));

  if (ball) {
    // After impact the ball leaves: straight at the target for the honest golfer.
    const away = { x: ball.x + Math.sign(ball.x || 1) * after * 55, y: ball.y + after * 14, z: ball.z }, b = cam.project(away);
    if (after < 0.5 && b.depth > 0.3) add(after ? b.depth : -1, () => {
      const r = Math.max(2, px(b, 0.024));
      if (!after) { ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.ellipse(b.x - sun * r * 1.1, b.y + r * 0.75, r * 1.9, r * 0.5, 0, 0, 7); ctx.fill(); }
      const shine = ctx.createRadialGradient(b.x + sun * r * 0.35, b.y - r * 0.4, r * 0.1, b.x, b.y, r * 1.1);
      shine.addColorStop(0, '#ffffff'); shine.addColorStop(0.6, C.ball); shine.addColorStop(1, '#c9d2cc');
      ctx.fillStyle = shine; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
    });
  }
  parts.sort((a, b) => b.depth - a.depth).forEach((p) => p.paint());
  ctx.restore();
  return P;
}
