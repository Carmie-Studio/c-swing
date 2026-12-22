// While a video is read: the picture with the body lines, how far we are, and the few
// questions, so the wait is not lost.

import { h } from './dom.js';
import { aim, paintBody } from './paint.js';
import { aboutSteps, askClub } from './about.js';

const PART = { load: [0, 0.2, 'Getting the body model. Only this once'], find: [0.2, 0.25, 'Finding your swing'], measure: [0.45, 0.55, 'Measuring your swing'] };

/** @returns {{ el, shape, progress, ready }} ready(show) opens the result, at once or when the golfer is done answering */
export function workingPage({ profile, change, cancel }) {
  const canvas = h('canvas', { hidden: true }), bar = h('i'), said = h('p.said', { role: 'status' }, 'Opening your video');
  const track = h('div.bar', { role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, bar);
  const shot = h('div.shot', canvas), stop = h('button.plain', { type: 'button', onclick: cancel }, 'Cancel');
  const asking = !profile.asked, open = h('button.main', { type: 'button', hidden: true, onclick: () => finish() }, 'Show my swing');
  let answered = !asking, show = null;
  const finish = () => { if (!show) return; const go = show; show = null; go(); };
  const questions = asking ? aboutSteps(profile, change, () => { answered = true; finish(); }) : askClub(profile, change);
  const el = h('div.working', h('div.watch', shot, track, h('div.two', said, stop, open)), questions);

  return {
    el,
    shape(width, height) { shot.style.setProperty('--shape', String(width / height)); },
    /** @param k  size of the small picture compared with the video */
    progress({ stage, share, frame, canvas: picture }, width) {
      const [from, wide, text] = PART[stage], done = Math.round(100 * (from + wide * share));
      bar.style.width = `${done}%`;
      track.setAttribute('aria-valuenow', String(done));
      if (said.textContent !== text) said.textContent = text;
      if (!picture) return;
      canvas.hidden = false;
      if (canvas.width !== picture.width) { canvas.width = picture.width; canvas.height = picture.height; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(picture, 0, 0);
      if (!frame) return;
      aim(ctx, { x: 0, y: 0 }, picture.width / width);
      paintBody(ctx, frame.image, (canvas.clientWidth || 300) / width);
    },
    ready(then) {
      show = then;
      if (answered) return finish();
      bar.style.width = '100%';
      said.textContent = 'Your swing is ready';
      stop.hidden = true; // the swing is safe now, nothing left to cancel
      open.hidden = false;
    },
  };
}
