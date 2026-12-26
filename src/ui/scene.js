// The drawn pictures: a golf course, in the evening when the phone is in dark mode, and the
// goose who swings once and stops where it matters. The same code draws the first page, the
// right move next to each thought, and how to film.

import { h, icon, calm } from './dom.js';
import { paintMarks } from './paint.js';
import { simulateSwing, filmSwing, camera } from '../sim/golfer.js';
import { birdOf, drawCourse, drawPortrait, drawSwing, dress, pointsOf, DAY, NIGHT } from '../sim/draw.js';
import { readSwing } from '../engine/read.js';
import { marksFor } from '../coach/marks.js';
import { faultById } from '../coach/faults.js';
import { LOOK, MOMENTS, ROOTS, chainMoments } from '../coach/causes.js';
import { settings } from '../store.js';

const dark = matchMedia('(prefers-color-scheme: dark)');
const colors = () => (dark.matches ? NIGHT : DAY);
const SIZE = { width: 960, height: 1200 };

/** Where the goose stands: how tall a golfer would be there, middle and feet. The camera sees a square around them. */
const placed = (view, handed, { tall, x, feet }) => {
  const size = (tall * 1.08) / 0.68;
  return { size, left: x - size / 2, top: feet - size * 0.855, cam: camera(view, { width: size, height: size, handed }) };
};

const met = {};

/**
 * A drawn swing, measured by the real engine on the golfer inside the goose. The good one is the
 * same every time, so once per angle and hand is enough.
 */
function golfer(view, handed, habits) {
  const make = () => {
    const swing = simulateSwing({ ...habits, handed }), cam = camera(view, { ...SIZE, handed }), seen = pointsOf(swing, cam), { frames } = filmSwing(swing, view, { fps: 60, camera: SIZE });
    return { swing, frames: frames.map((f) => ({ ...f, image: seen(f.t) })), read: dress(readSwing(frames, { heightCm: 178 }), swing, cam) };
  };
  return habits ? make() : (met[view + handed] ??= make());
}

/**
 * @param fault   what the drawing is about: it stops at that moment and draws the lines
 * @param habits  how this goose swings. Without it the swing is a good one, with green lines
 * @param place   (width, height) => { tall, x, feet } of the goose, with cloud and reeds if they should be elsewhere
 * @param auto    true to play once as soon as it is on the page, in less than five seconds. A tap plays it again
 * @returns {{ canvas, button, close }}
 */
export function swingScene({ fault, view = 'face_on', handed = 'right', club = 'iron', units = 'metric', habits, place, auto = false, label, words = (text) => text }) {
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
    drawCourse(ctx, W, H, spot, C, spot);
    ctx.translate(left, top);
    drawSwing(ctx, cam, swing, t, { colors: C, coach: settings.profile.coach });
    if (!share) return;
    if (made !== size) {
      // Measured by the real engine on a bigger picture, then scaled to this one.
      const raw = marksFor(fault, read, { club, units, frames }), k = size / SIZE.height, aside = (SIZE.width - SIZE.height) / 2;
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

/** One step on the way from a cause to a fault: the goose who swings with both, at that moment. */
export function causeScene({ fault, root, step, view, handed = 'right' }) {
  const { swing } = figure({ ...ROOTS[root].show, ...LOOK[fault], handed }), e = swing.events, down = e.impact - e.top, back = e.top - e.start, key = chainMoments(fault, root)?.[step];
  if (!key) return null;
  const t = { address: 0.1, start: e.start + 0.2 * back, back: e.start + 0.36 * back, top: e.top, down: e.top + 0.42 * down, impact: e.impact, through: e.impact + 0.12, finish: e.finish + 0.1 }[key];
  const canvas = h('canvas.still', { width: 300, height: 330, role: 'img', 'aria-label': MOMENTS[key] });
  paintAlways(canvas, () => {
    const ctx = canvas.getContext('2d'), C = colors(), spot = { tall: 236, x: 150 - (view === 'face_on' ? 0 : handed === 'left' ? -14 : 14), feet: 300 }, { left, top, cam } = placed(view, handed, spot);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawCourse(ctx, 300, 330, spot, C, { cloud: [0.2, 1.06], reeds: [] });
    ctx.translate(left, top);
    drawSwing(ctx, cam, swing, t, { colors: C, coach: settings.profile.coach });
  });
  return h('figure', canvas, h('figcaption', MOMENTS[key]));
}
/** Paints now, and again when the phone turns to its night colors, for as long as the picture is on the page. */
function paintAlways(canvas, paint) {
  const again = () => { if (canvas.isConnected) paint(); else dark.removeEventListener('change', again); };
  dark.addEventListener('change', again);
  paint();
}
const figures = new Map();
/** Three pictures share one swing. */
function figure(habits) {
  const key = JSON.stringify(habits);
  if (!figures.has(key)) { if (figures.size > 12) figures.clear(); figures.set(key, { swing: simulateSwing(habits) }); }
  return figures.get(key);
}

/** The goose, ready and waiting, for pages that have nothing to show yet. */
export function emptyScene() {
  const canvas = h('canvas.scene', { 'aria-hidden': 'true' });
  const draw = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2.5);
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d'), C = colors(), spot = { tall: H * 0.86, x: W / 2, feet: H * 0.86 }, { left, top, cam } = placed('face_on', 'right', spot);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawCourse(ctx, W, H, spot, C, { cloud: [0.84, 0.78] });
    ctx.translate(left, top);
    drawSwing(ctx, cam, golfer('face_on', 'right').swing, 0, { colors: C, coach: settings.profile.coach });
  };
  new ResizeObserver(draw).observe(canvas);
  document.fonts?.ready.then(() => paintAlways(canvas, draw));
  return canvas;
}

/** The face of a coach, for choosing one. */
export function coachPicture(coach) {
  const size = 240, canvas = h('canvas', { width: size, height: size, 'aria-hidden': 'true' });
  drawPortrait(canvas.getContext('2d'), size, golfer('face_on', 'right').swing, camera('face_on', { width: 900, height: 900 }), coach, colors());
  return canvas;
}

/** What the phone screen should look like, for both camera spots. */
export function guidePicture(view, handed = 'right') {
  const canvas = h('canvas.guide', { width: 540, height: 720, role: 'img', 'aria-label': view === 'face_on' ? 'Phone screen with the golfer seen from the front, whole body in view' : 'Phone screen with the golfer seen from the side, looking along the hands toward the target' });
  const spot = { tall: 500, x: view === 'face_on' ? 270 : handed === 'left' ? 312 : 228, feet: 606 }, { swing } = golfer(view, handed), { left, top, cam } = placed(view, handed, spot);
  document.fonts?.ready.then(() => {
    const ctx = canvas.getContext('2d'), C = colors();
    drawCourse(ctx, 540, 720, spot, C);
    ctx.translate(left, top);
    drawSwing(ctx, cam, swing, 0.2, { colors: C, coach: settings.profile.coach });
    // The hands show how high the phone goes, and from the side also where it points.
    const hands = cam.project(birdOf(swing)(0.2).hands), x = view === 'face_on' ? cam.width / 2 : hands.x;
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
