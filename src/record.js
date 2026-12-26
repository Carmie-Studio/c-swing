// What we keep of a swing: numbers and a few pictures. Never the video.

import { METRICS } from './coach/metrics.js';
import { cropFor } from './ui/paint.js';
import { cutShots } from './ui/stage.js';

const round = (points, d) => points.map((p) => ({ x: +p.x.toFixed(d), y: +p.y.toFixed(d), z: +(p.z ?? 0).toFixed(d), v: +(p.v ?? 1).toFixed(2) }));

/**
 * @param read  from readSwing
 * @param live  { clip, frames, fps, index, processor, source: { key, filmed } }
 */
export async function makeRecord(read, live, { club, heightCm }) {
  const { clip, source, frames } = live, size = { width: clip.width, height: clip.height }, box = cropFor(frames, size);
  const { found, poses, ...rest } = read;
  return {
    ...rest,
    id: `${source.key}-${live.index}`,
    at: source.filmed + Math.round(1000 * found.events.impact),
    sample: clip.kind === 'sample',
    view: read.setup.view,
    club,
    heightCm,
    fps: live.fps,
    processor: live.processor ?? null,
    found: { events: found.events, framesInDown: found.framesInDown, clipped: found.clipped, partial: found.partial, notes: found.notes, byHand: Boolean(found.byHand) },
    poses: Object.fromEntries(Object.entries(poses).map(([k, p]) => [k, { t: p.t, image: round(p.image, 1), world: round(p.world, 3) }])),
    hands: frames.map((f) => ({ t: +f.t.toFixed(4), image: { 15: round([f.image[15]], 1)[0], 16: round([f.image[16]], 1)[0] } })),
    size,
    box,
    shots: await cutShots(clip, size, box, poses),
  };
}

/** Lengths were measured with the golfer's height as the ruler. A new height rescales them. */
export function fitHeight(swing, heightCm) {
  const k = heightCm / swing.heightCm;
  if (Math.abs(k - 1) < 1e-6) return swing;
  const metrics = Object.fromEntries(Object.entries(swing.metrics).map(([id, m]) => [id, METRICS[id]?.unit === 'cm' ? { ...m, value: m.value * k } : m]));
  return { ...swing, heightCm, metrics, ruler: { ...swing.ruler, cmPerPx: swing.ruler.cmPerPx * k } };
}
