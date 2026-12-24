// A drawn golfer with known faults, so anyone can try the app without a video.
// It goes through the same engine and the same coaching rules as a real clip.

import { simulateSwing, filmSwing, camera } from './sim/golfer.js';
import { DAY, drawCourse, drawSwing, dress, pointsOf } from './sim/draw.js';
import { settings } from './store.js';

const SIZE = { width: 960, height: 1200 };
const HABITS = {
  face_on: { sway: 0.118, topTilt: 6, topElbow: 96, throughElbow: 56, finishShift: 0.17 },
  down_the_line: { thrust: 0.095, impactBend: 22, bend: 38, topBend: 36, overTheTop: 0.12 },
};

/**
 * @returns {{ clip, frames, fps, measured, dress }} the same shapes a tracked video gives. The
 *   numbers come from `measured`, the golfer inside the goose. `frames` and `dress(read)` have the
 *   points of the goose, so that the lines lie on what you see.
 */
export function openSample(view = 'face_on', habits = HABITS[view]) {
  const swing = simulateSwing(habits), cam = camera(view, { ...SIZE, handed: habits.handed }), fps = 60, seen = pointsOf(swing, cam);
  const { frames: measured } = filmSwing(swing, view, { fps, noisePx: 1.5, noiseM: 0.006, camera: SIZE });
  const feet = cam.project({ x: 0, y: 0, z: 0.1 }).y, tall = (feet - cam.project({ x: 0, y: 1.78, z: 0 }).y) / 1.08;
  const clip = {
    kind: 'sample', ...SIZE, duration: swing.duration, fps,
    async seek() {},
    async draw(ctx, t, w) {
      ctx.save();
      ctx.scale(w / SIZE.width, w / SIZE.width);
      drawCourse(ctx, SIZE.width, SIZE.height, { tall, feet }, DAY, { cloud: [0.24, 0.98] });
      drawSwing(ctx, cam, swing, t, { coach: settings.profile.coach });
      ctx.restore();
    },
    close() {},
  };
  return { clip, fps, view, swing, cam, measured, frames: measured.map((f) => ({ ...f, image: seen(f.t) })), dress: (read) => dress(read, swing, cam) };
}
