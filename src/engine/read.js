// The whole engine in one call: body points in, golf numbers out. No browser needed.

import { findEvents, eventsByHand } from './phases.js';
import { readView } from './view.js';
import { measure } from './measure.js';
import { checkRead } from './quality.js';
import { sampleAt } from './geometry.js';

/**
 * @param {Array} frames   detailed frames { t, image, world }
 * @param {object} options heightCm, plus optional corrections from the golfer:
 *                         moments { address, top, impact, finish } in seconds, view, handed
 * @returns { found, setup, metrics, poses, ruler, toTarget, toBall, quality }
 */
export function readSwing(frames, { heightCm = 175, moments, view, handed } = {}) {
  let found = moments ? eventsByHand(frames, moments) : findEvents(frames, { sideways: view !== 'down_the_line' });
  const still = frames.filter((f) => f.t >= found.quiet.from - 1e-6 && f.t <= found.quiet.to + 1e-6);
  const { track } = found;
  const third = found.events.start + 0.6 * (found.events.top - found.events.start);
  const setup = readView(still.length ? still : frames.slice(0, 3), Math.sign(sampleAt(track.t, track.x, third) - found.rest.x));
  if (view && view !== setup.view) Object.assign(setup, { view, offAngle: 20, certainty: 1 });
  if (handed) Object.assign(setup, { handed, told: true });

  // Down the line the ball flies away from the camera, so impact is found differently.
  if (!moments && setup.view === 'down_the_line' && view !== 'down_the_line') found = findEvents(frames, { sideways: false });
  const read = { found, setup, ...measure(frames, found, setup, heightCm) };
  return { ...read, quality: checkRead(read) };
}
