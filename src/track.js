// Video in, body points out. Looks at the clip twice: a quick pass to find the swing,
// then a careful pass over just that part.

import { handTrack, findSwings, pickSwing, swingWindow, findEvents, SwingNotFound } from './engine/phases.js';
import { openTracker } from './pose.js';
import { ClipError } from './video.js';

const LONG_SIDE = 960;

/** Times to look at: dense where the club moves fast, relaxed elsewhere. */
export function sampleTimes(win, fps, budget = { slow: 90, fast: 80 }) {
  const frame = 1 / fps;
  const spread = (from, to, most) => {
    const step = Math.max(frame, (to - from) / most);
    const out = [];
    for (let t = from; t < to - 1e-9; t += step) out.push(t);
    return out;
  };
  // Aim for the middle of each frame so rounding never picks its neighbour.
  const centre = (t) => (Math.floor(t * fps + 1e-6) + 0.5) * frame;
  const all = [
    ...spread(win.from, win.fast.from, budget.slow / 2),
    ...spread(win.fast.from, win.fast.to, budget.fast),
    ...spread(win.fast.to, win.to, budget.slow / 2),
  ].map(centre);
  return [...new Set(all.map((t) => t.toFixed(6)))].map(Number);
}

/**
 * @param clip        from openVideo
 * @param onProgress  ({ stage, share, frame, canvas }) while working
 * @param signal      AbortSignal, to stop early
 * @param swing       which swing to use when the clip holds several (0 is the first)
 * @param moments     { address, top, impact, finish } marked by the golfer: skips the search
 */
export async function trackClip(clip, options = {}) {
  try {
    return await track(clip, options);
  } catch (err) {
    // A graphics driver can give up half way. Start again on the processor, once.
    const ours = err instanceof SwingNotFound || err instanceof ClipError || err.name === 'AbortError' || err.message === 'model_download';
    if (ours || options.processor === 'CPU') throw err;
    return track(clip, { ...options, processor: 'CPU' });
  }
}

function windowAround({ address, top, impact, finish }, duration) {
  const down = impact - top, end = finish > impact ? finish : impact + 2 * down;
  return {
    from: Math.max(0, address - 0.6 * down),
    to: Math.min(duration, end + down),
    fast: { from: Math.max(0, top - 0.6 * down), to: Math.min(duration, impact + 1.2 * down) },
  };
}

async function track(clip, { onProgress = () => {}, signal, swing, moments, processor }) {
  const k = Math.min(1, LONG_SIDE / Math.max(clip.width, clip.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(clip.width * k);
  canvas.height = Math.round(clip.height * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: false, alpha: false });
  const fps = Math.min(clip.fps ?? 30, 480);

  onProgress({ stage: 'load', share: 0 });
  const tracker = await openTracker({ processor, onProgress: (share) => onProgress({ stage: 'load', share }) });
  const look = async (times, stage) => {
    const out = [];
    for (let i = 0; i < times.length; i++) {
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      await clip.draw(ctx, times[i], canvas.width, canvas.height);
      const body = tracker.find(canvas, clip.width, clip.height);
      if (body) out.push({ t: times[i], ...body });
      onProgress({ stage, share: (i + 1) / times.length, frame: body, canvas });
      if (i % 4 === 3) await new Promise((r) => setTimeout(r)); // let the page breathe
    }
    return out;
  };

  try {
    if (moments) {
      const frames = await look(sampleTimes(windowAround(moments, clip.duration), fps), 'measure');
      if (frames.length < 6) throw new SwingNotFound('no_golfer');
      return { frames, fps, swings: [moments.impact], swing: 0, processor: tracker.processor };
    }
    const every = Math.max(1 / Math.min(fps, 15), clip.duration / 900);
    const quick = [];
    for (let t = every / 2; t < clip.duration; t += every) quick.push(t);
    const rough = await look(quick, 'find');
    if (rough.length < Math.max(6, quick.length * 0.25)) throw new SwingNotFound('no_golfer');
    const track = handTrack(rough, { raw: true });
    const swings = findSwings(track);
    if (!swings.length) throw Object.assign(new SwingNotFound('no_swing'), { rough });

    // Best guess first. If the careful look disagrees, try the next one.
    const best = pickSwing(swings);
    const order = swing !== undefined && swings[swing] ? [swings[swing]] : [best, ...swings.filter((s) => s !== best).reverse()].slice(0, 3);
    for (const [i, one] of order.entries()) {
      const frames = await look(sampleTimes(swingWindow(track, one), fps), 'measure');
      try {
        findEvents(frames);
        return { frames, fps, swings: swings.map((s) => s.tLow), swing: swings.indexOf(one), processor: tracker.processor };
      } catch (err) {
        if (!(err instanceof SwingNotFound) || i === order.length - 1) throw Object.assign(err, { rough });
      }
    }
    throw new SwingNotFound('no_swing');
  } finally {
    tracker.close();
  }
}
