// The golfer's own picture: the finding drawn on it, key moments to tap, a line to drag along
// and slow motion that stops where the problem is.

import { h, icon, calm } from './dom.js';
import { aim, paintBody, paintMarks } from './paint.js';

const MOMENTS = { address: 'Address', back: 'Back', top: 'Top', down: 'Down', impact: 'Impact', through: 'After', finish: 'Finish' };
const EXTRA = ['back', 'down', 'through']; // only some findings need them
const BY_HAND = ['address', 'top', 'impact', 'finish'];

/**
 * @param clip     an open clip, or null for a saved swing
 * @param shots    { address: Blob, ... } key pictures, used when there is no clip
 * @param frames   tracked frames for the body lines
 * @param box      visible part of the picture, from cropFor
 * @param size     { width, height } of the whole picture
 * @param moments  { address: { t, points }, ... } known key moments
 * @param extra    moments to offer besides the usual ones: back, down, through
 * @param onmark   given when the golfer points the moments out: called with (moment, time)
 */
export function createStage({ clip, shots = {}, frames = [], box, size, moments, extra = [], onmark }) {
  let at = null, key = null, marks = null, playing = false, stopped = false, lines = Boolean(onmark);
  const names = onmark ? BY_HAND : Object.keys(MOMENTS).filter((k) => moments[k] && (clip || shots[k]) && (!EXTRA.includes(k) || extra.includes(k)));
  const pictures = {};

  const canvas = h('canvas', { role: 'img', 'aria-label': 'Your swing' });
  const playButton = clip && !onmark && h('button.play', { type: 'button', 'aria-label': 'Play slowly', onclick: () => (playing ? stop() : play()) }, icon('play'));
  const tabs = names.map((k) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { stop(); go(k); } }, MOMENTS[k]));
  const first = clip ? Math.max(0, frames[0]?.t ?? 0) : 0, last = clip ? Math.min(clip.duration, frames[frames.length - 1]?.t ?? clip.duration) : 1;
  const step = clip ? 1 / Math.min(clip.fps ?? 30, 240) : 1;
  const slider = clip && h('input.slider', { type: 'range', min: String(first), max: String(last), step: String(step), 'aria-label': 'Move through the swing', oninput: () => scrub(Number(slider.value)) });
  const nudge = onmark && h('p.nudge', { hidden: true }), shot = h('div.shot', canvas);
  const el = h('div.stage', shot, slider,
    h('div.controls', playButton, h('div.moments', { role: 'group', 'aria-label': 'Key moments' }, tabs)), nudge);

  function scrub(t) {
    stop();
    at = Math.min(last, Math.max(first, t));
    slider.value = String(at);
    if (!onmark) light(names.find((k) => moments[k] && Math.abs(at - moments[k].t) < step * 0.6) ?? null);
    note();
    tell();
    paint();
  }

  // The picture itself can be dragged too, sideways, the way people try first.
  let grab = null;
  if (clip) {
    canvas.classList.add('drag');
    canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, t: at ?? first }; });
    canvas.addEventListener('pointermove', (e) => {
      if (!grab || Math.abs(e.clientX - grab.x) < 6) return;
      canvas.setPointerCapture(e.pointerId);
      scrub(grab.t + ((e.clientX - grab.x) / canvas.clientWidth) * (last - first) * 0.8);
    });
    for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { grab = null; });
  }

  // Only while marking by hand: offers to set the chosen moment to what is on screen.
  function note() {
    if (!onmark || !clip) return;
    const known = moments[key], away = key && (!known || Math.abs(at - known.t) > step * 0.6);
    nudge.hidden = !away;
    if (away) nudge.replaceChildren(h('button.main', { type: 'button', onclick: () => onmark(key, at) }, `This is ${key === 'address' || key === 'impact' ? '' : 'the '}${MOMENTS[key].toLowerCase()}`));
  }

  // What a screen reader hears: the time in plain numbers, the moment and what is drawn.
  function tell() {
    const here = key && at !== null && moments[key] && Math.abs(at - moments[key].t) < step * 0.6 ? MOMENTS[key].toLowerCase() : '';
    slider?.setAttribute('aria-valuetext', `${((at ?? first) - first).toFixed(2)} seconds${here && `, ${here}`}`);
    canvas.setAttribute('aria-label', `Your swing${here && ` at ${here}`}${here && marked() && marks.tag ? `. Marked: ${marks.tag.text}` : ''}`);
  }

  function light(name) {
    key = name;
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(names[i] === name)));
  }

  function go(name) {
    light(name);
    if (moments[name]) at = moments[name].t;
    if (slider && at !== null) slider.value = String(at);
    note();
    tell();
    return paint();
  }

  const nearest = (t) => frames.reduce((best, f) => (Math.abs(f.t - t) < Math.abs((best?.t ?? Infinity) - t) ? f : best), null);
  const marked = () => marks && key === marks.frame && moments[key] && Math.abs(at - moments[key].t) < step * 0.6;

  // One picture at a time. If more is asked for while the video is seeking, only the
  // newest wish is drawn.
  let busy = null, again = false;
  function paint() {
    if (stopped) return Promise.resolve();
    if (busy) { again = true; return busy; }
    busy = (async () => {
      do { again = false; await draw(); } while (again && !stopped);
    })().catch(() => {}).finally(() => { busy = null; });
    return busy;
  }

  async function draw() {
    const shown = canvas.clientWidth || 360, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const scale = Math.min((shown * dpr) / box.w, 2000 / box.h), k = shown / box.w;
    const w = Math.max(1, Math.round(box.w * scale)), tall = Math.max(1, Math.round(box.h * scale));
    const t = at ?? first, name = key;
    if (clip) await clip.seek(t);
    else pictures[name] ??= shots[name] ? await createImageBitmap(shots[name]) : null;
    if (canvas.width !== w || canvas.height !== tall) { canvas.width = w; canvas.height = tall; }
    const ctx = canvas.getContext('2d', { alpha: false });
    aim(ctx, box, scale);
    if (clip) await clip.draw(ctx, t, size.width, size.height);
    else if (pictures[name]) ctx.drawImage(pictures[name], box.x, box.y, box.w, box.h);
    aim(ctx, box, scale);
    const exact = moments[name] && (!clip || Math.abs(t - moments[name].t) < step * 0.6);
    if (lines) paintBody(ctx, (exact && moments[name].points) || nearest(t)?.image, k);
    if (marked()) paintMarks(ctx, marks, { k, box });
  }

  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  let turn = 0; // counts plays and stops, so an old play never meddles with a new one
  async function play() {
    const mine = ++turn, on = () => playing && !stopped && mine === turn;
    playing = true;
    playButton.replaceChildren(icon('stop'));
    playButton.setAttribute('aria-label', 'Stop');
    const speed = (last - first) / (calm() ? 9 : 5.5);
    let held = !marks || !moments[marks.frame], before = performance.now();
    at = first;
    light(null);
    while (on() && at < last) {
      slider.value = String(at);
      await paint();
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now(), next = at + Math.min(0.12, (now - before) / 1000) * speed;
      before = now;
      if (!held && next >= moments[marks.frame].t) {
        held = true;
        await go(marks.frame);
        for (let i = 0; i < 17 && on(); i++) await pause(100);
        if (on()) light(null);
        before = performance.now();
      }
      at = Math.max(at, next);
    }
    if (!on()) return;
    stop();
    const rest = turn;
    await pause(500);
    if (rest === turn && !stopped && marks) go(marks.frame);
  }
  function stop() {
    turn++;
    if (!playing) return;
    playing = false;
    playButton.replaceChildren(icon('play'));
    playButton.setAttribute('aria-label', 'Play slowly');
  }

  canvas.style.aspectRatio = `${box.w} / ${box.h}`;
  el.style.setProperty('--shape', String(box.w / box.h));
  const resize = new ResizeObserver(() => paint());
  resize.observe(canvas);

  return {
    el,
    /** Shows a finding: jumps to its moment and draws it. */
    show(next) { stop(); marks = next; return go(next && names.includes(next.frame) ? next.frame : names[0]); },
    go,
    /** What sits in the corners of the picture. The page is drawn again more often than the picture. */
    pin(...what) { el.querySelectorAll('.pinned').forEach((e) => e.remove()); for (const e of what) if (e) { e.classList.add('pinned'); shot.append(e); } },
    /** Thin lines over the limbs, so the golfer can see what the app sees. */
    get lines() { return lines; },
    set lines(on) { lines = on; paint(); },
    /** The picture as a file, with the drawing on it. */
    async picture() { await paint(); return new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9)); },
    close() { stopped = true; playing = false; resize.disconnect(); for (const p of Object.values(pictures)) p?.close(); },
  };
}

/** Cuts the key pictures out of the clip, to keep and to compare later. */
export async function cutShots(clip, size, box, moments, tall = 720) {
  const scale = Math.min(1, tall / box.h), canvas = document.createElement('canvas'), shots = {};
  canvas.width = Math.round(box.w * scale);
  canvas.height = Math.round(box.h * scale);
  const ctx = canvas.getContext('2d', { alpha: false });
  for (const [name, m] of Object.entries(moments)) {
    if (!m) continue;
    await clip.seek(m.t);
    aim(ctx, box, scale);
    await clip.draw(ctx, m.t, size.width, size.height);
    shots[name] = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
  }
  return shots;
}

/** A still picture of one saved moment, with or without the finding on it. */
export function still({ shot, box, marks, label, points }) {
  const canvas = h('canvas', { role: 'img', 'aria-label': label });
  canvas.style.aspectRatio = `${box.w} / ${box.h}`;
  const draw = async () => {
    const shown = canvas.clientWidth;
    if (!shown || !shot) return;
    const picture = await createImageBitmap(shot).catch(() => null);
    if (!picture) return;
    const scale = (shown * Math.min(window.devicePixelRatio || 1, 2)) / box.w;
    canvas.width = Math.round(box.w * scale);
    canvas.height = Math.round(box.h * scale);
    const ctx = canvas.getContext('2d', { alpha: false });
    aim(ctx, box, scale);
    ctx.drawImage(picture, box.x, box.y, box.w, box.h);
    picture.close(); // more than a megabyte once decoded, and a list can hold a hundred
    if (points) paintBody(ctx, points, shown / box.w);
    if (marks) paintMarks(ctx, marks, { k: shown / box.w, box });
  };
  new ResizeObserver(draw).observe(canvas);
  return canvas;
}
