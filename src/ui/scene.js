// The drawn pictures: a driving range in morning fog, or at night when the phone is in dark
// mode, and a golfer who swings once and stops where it matters. The same code draws the
// first page, the right move next to each thought, and how to film.

import { h, icon, calm } from './dom.js';
import { paintMarks } from './paint.js';
import { simulateSwing, filmSwing, camera } from '../sim/golfer.js';
import { drawGolfer, drawMat, drawRange, DAY, NIGHT } from '../sim/draw.js';
import { readSwing } from '../engine/read.js';
import { marksFor } from '../coach/marks.js';
import { faultById } from '../coach/faults.js';

const dark = matchMedia('(prefers-color-scheme: dark)');
const colors = () => (dark.matches ? NIGHT : DAY);
const SIZE = { width: 960, height: 1200 };

/** Where the golfer stands: height in pixels, middle and feet. The camera sees a square around them. */
const placed = (view, handed, { tall, x, feet }) => {
  const size = tall / 0.68;
  return { size, left: x - size / 2, top: feet - size * 0.855, cam: camera(view, { width: size, height: size, handed }) };
};

const met = {};

/** A drawn golfer, measured by the real engine. The good one is the same every time, so once per angle and hand is enough. */
function golfer(view, handed, habits) {
  const make = () => {
    const swing = simulateSwing({ ...habits, handed }), { frames } = filmSwing(swing, view, { fps: 60, camera: SIZE });
    return { swing, frames, read: readSwing(frames, { heightCm: 178 }) };
  };
  return habits ? make() : (met[view + handed] ??= make());
}

/**
 * @param fault   what the drawing is about: it stops at that moment and draws the lines
 * @param habits  how this golfer swings. Without it the swing is a good one, with green lines
 * @param place   (width, height) => { tall, x, feet } of the golfer in the picture
 * @param boards  true for yardage boards in the distance
 * @param auto    true to play once as soon as it is on the page, in less than five seconds. A tap plays it again
 * @returns {{ canvas, button, close }}
 */
export function swingScene({ fault, view = 'face_on', handed = 'right', club = 'iron', habits, place, boards = false, auto = false, label, words = (text) => text }) {
  const { swing, frames, read } = golfer(view, handed, habits), hold = read.poses[faultById(fault).frame]?.t ?? swing.events.top;
  const canvas = h('canvas.scene', { role: 'img', 'aria-label': label });
  const button = !auto && h('button.round.play', { type: 'button', 'aria-label': 'Watch the right move', onclick: () => start() }, icon('play'));
  if (auto) canvas.addEventListener('click', () => start());
  const pace = auto ? 1 : 0.8, rest = auto ? 1.5 : 2.2;
  let t = hold, share = 1, running = false, gone = false, marks = null, made = 0;

  function draw() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2.5);
    if (!W || !H) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const ctx = canvas.getContext('2d'), C = colors(), spot = place(W, H), { size, left, top, cam } = placed(view, handed, spot);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRange(ctx, W, H, spot.feet - spot.tall * 0.4, C, spot.tall, { boards });
    ctx.translate(left, top);
    drawMat(ctx, cam, C);
    drawGolfer(ctx, cam, swing.pose(t), swing.ball, { colors: C, background: false, handed, after: Math.max(0, t - swing.events.impact) });
    if (!share) return;
    if (made !== size) {
      // Measured by the real engine on a bigger picture, then scaled to this one.
      const raw = marksFor(fault, read, { club, frames }), k = size / SIZE.height, aside = (SIZE.width - SIZE.height) / 2;
      const fit = (p) => p && { x: (p.x - aside) * k, y: p.y * k };
      marks = {
        fine: !habits,
        shapes: raw.shapes.map((s) => ({ ...s, from: fit(s.from), to: fit(s.to), at: fit(s.at), r: s.r * k, points: s.points?.map(fit) })),
        tag: habits && raw.tag ? { at: fit(raw.tag.at), text: words(raw.tag.text), clear: raw.tag.clear?.map((x) => (x - aside) * k) } : null,
      };
      made = size;
    }
    paintMarks(ctx, marks, { k: 1, box: { x: -left, y: -top, w: W, h: H }, share });
  }

  async function start() {
    if (running) return;
    running = true;
    let before = performance.now(), held = 0;
    t = 0.25; share = 0;
    while (!gone && t < swing.events.finish + 0.35) {
      const now = await new Promise((r) => requestAnimationFrame(r)), dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      if (t >= hold && held < rest) { held += dt; t = hold; share = Math.min(1, held / 0.3); }
      else { share = Math.max(0, share - dt * 5); t += dt * pace; if (t > hold && !held) t = hold; }
      draw();
    }
    // Rest on the picture that explains it.
    if (!gone) { t = hold; share = 1; draw(); }
    running = false;
  }

  const watch = new ResizeObserver(draw);
  watch.observe(canvas);
  dark.addEventListener('change', draw);
  document.fonts?.ready.then(() => { draw(); if (auto && !calm()) start(); });
  return { canvas, button, close() { gone = true; watch.disconnect(); dark.removeEventListener('change', draw); } };
}

/** A quiet range with a ball on the mat, for pages that have nothing to show yet. */
export function emptyScene() {
  const canvas = h('canvas.scene', { 'aria-hidden': 'true' });
  const draw = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2.5);
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d'), C = colors(), tall = H * 1.1, feet = H * 0.86, { left, top, cam } = placed('face_on', 'right', { tall, x: W / 2, feet });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRange(ctx, W, H, feet - tall * 0.4, C, tall, { boards: true });
    ctx.translate(left, top);
    drawMat(ctx, cam, C);
    const b = cam.project({ x: 0, y: 0.02, z: 0.6 }), r = tall * 0.02;
    ctx.fillStyle = C.shadow; ctx.beginPath(); ctx.ellipse(b.x - r * 1.4, b.y + r * 0.7, r * 2.2, r * 0.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = C.ball; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
  };
  new ResizeObserver(draw).observe(canvas);
  document.fonts?.ready.then(draw);
  return canvas;
}

/** What the phone screen should look like, for both camera spots. */
export function guidePicture(view, handed = 'right') {
  const canvas = h('canvas.guide', { width: 540, height: 720, role: 'img', 'aria-label': view === 'face_on' ? 'Phone screen with a golfer seen from the front, whole body in view' : 'Phone screen with a golfer seen from the side, looking along the hands toward the target' });
  const swing = simulateSwing({ handed }), { left, top, cam } = placed(view, handed, { tall: 470, x: view === 'face_on' ? 270 : handed === 'left' ? 320 : 220, feet: 610 });
  document.fonts?.ready.then(() => {
    const ctx = canvas.getContext('2d'), C = colors(), pose = swing.pose(0.2);
    drawRange(ctx, 540, 720, 610 - 470 * 0.4, C, 470, { boards: false });
    ctx.translate(left, top);
    drawMat(ctx, cam, C);
    drawGolfer(ctx, cam, pose, swing.ball, { colors: C, background: false, handed });
    // The hands show how high the phone goes, and from the side also where it points.
    const hands = cam.project(pose.hands), x = view === 'face_on' ? cam.width / 2 : hands.x;
    ctx.strokeStyle = 'rgba(255, 255, 255, .95)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 11]);
    ctx.beginPath();
    ctx.moveTo(x, 34 - top); ctx.lineTo(x, 686 - top);
    ctx.moveTo(34 - left, hands.y); ctx.lineTo(506 - left, hands.y);
    ctx.stroke();
  });
  return canvas;
}
