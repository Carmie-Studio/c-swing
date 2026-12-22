// A drawn golfer with known faults, so anyone can try the app without a video.
// It goes through the same engine and the same coaching rules as a real clip.

import { simulateSwing, filmSwing, camera } from './sim/golfer.js';
import { drawGolfer } from './sim/draw.js';

const SIZE = { width: 960, height: 1200 };
const HABITS = {
  face_on: { sway: 0.118, topTilt: 6, topElbow: 96, throughElbow: 56, finishShift: 0.17 },
  down_the_line: { thrust: 0.095, impactBend: 22, bend: 38, topBend: 36, overTheTop: 0.12 },
};

/** @returns {{ clip, frames, fps, view }} the same shapes a tracked video gives */
export function openSample(view = 'face_on', habits = HABITS[view]) {
  const swing = simulateSwing(habits), cam = camera(view, SIZE), fps = 60;
  const { frames } = filmSwing(swing, view, { fps, noisePx: 1.5, noiseM: 0.006, camera: SIZE });
  const clip = {
    kind: 'sample', ...SIZE, duration: swing.duration, fps,
    async seek() {},
    async draw(ctx, t, w) {
      drawGolfer(ctx, cam, swing.pose(t), swing.ball, { scale: w / SIZE.width, after: Math.max(0, t - swing.events.impact) });
    },
    close() {},
  };
  return { clip, frames, fps, view, swing, cam };
}
