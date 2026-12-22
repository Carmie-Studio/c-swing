// Is this clip good enough to coach from? If not, say why. A wrong tip is worse than
// no tip, so anything in `stop` means: do not coach, ask for a better clip.

import { SLOW_MOTION } from './measure.js';

/**
 * No body does more than this: centimeters for a middle sized golfer, degrees for the angles.
 * A number beyond it means the picture was misread, whatever the camera says about its own work.
 */
const HUMAN = {
  sway: [-28, 28], shift: [-22, 36], thrust: [-32, 28], headDrift: [-38, 38], headLift: [-35, 35], headBehind: [-40, 40], headRise: [-45, 32],
  leanChange: [-35, 45], bend: [0, 80], knee: [-15, 85], stance: [0.35, 3.5],
};

/**
 * @param read  { found, setup, ruler, metrics } from readSwing
 * @returns {{ stop: string[], warn: string[] }} reason ids, worded in the interface
 */
export function checkRead({ found, setup, ruler, metrics }) {
  const { events } = found;
  const down = events.impact - events.top, tempo = (events.top - events.start) / down;
  const stop = [], warn = [];

  // Without a real address there is nothing to compare with. A cut start is only fine while
  // the hands had hardly left it.
  if (found.clipped) (tempo < 1.6 || found.restHeight > 0.08 ? stop : warn).push('starts_late');
  // Slow motion that begins on the way squeezes the backswing, so allow a much lower ratio there.
  else if (tempo < (down > SLOW_MOTION ? 0.3 : 1.1) || tempo > 9) stop.push('not_clean');

  if (found.notes.includes('ends_early')) warn.push('ends_early');
  if (found.partial) warn.push('half_swing');
  if (setup.offAngle > 45) stop.push('bad_angle');
  else if (setup.offAngle > 20) warn.push('off_angle');
  if (Math.abs(setup.phoneTilt ?? 0) > 5) warn.push('tilted');
  if (setup.fromTarget) warn.push('from_target');
  if (ruler.heightPx < 150) warn.push('too_small');
  // About 15 pictures at 60 a second, 7 at 30. Fewer makes the timing rough.
  if (found.framesInDown < 11) warn.push('few_frames');
  // Last, because a phone in the wrong spot explains odd numbers better.
  if (Object.entries(HUMAN).some(([id, [low, high]]) => metrics[id] && (metrics[id].value < low || metrics[id].value > high)) && !stop.length) stop.push('misread');
  return { stop, warn };
}
