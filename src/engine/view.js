// Works out where the camera stood and which way the golfer plays, so nobody has to
// fill in a form about it.

import { LM } from './landmarks.js';
import { DEG, mid, dist2, median, mean } from './geometry.js';

/** Direction the golfer faces, in degrees. 0 faces the camera, 90 faces picture right. */
function facing(frame) {
  const w = frame.world;
  const s = { x: w[LM.leftShoulder].x - w[LM.rightShoulder].x, z: w[LM.leftShoulder].z - w[LM.rightShoulder].z };
  const h = { x: w[LM.leftHip].x - w[LM.rightHip].x, z: w[LM.leftHip].z - w[LM.rightHip].z };
  return Math.atan2(s.z + h.z, s.x + h.x) * DEG;
}

/**
 * `atAddress` are frames where the golfer stands still over the ball.
 * `takeaway` is the hands moving left (-1) or right (+1) in the picture going back.
 */
export function readView(atAddress, takeaway) {
  const yaws = atAddress.map(facing);
  const x = mean(yaws.map((a) => Math.cos(a / DEG))), z = mean(yaws.map((a) => Math.sin(a / DEG)));
  const yaw = Math.atan2(z, x) * DEG;

  // Second opinion from the flat picture: shoulders look wide from the front and
  // narrow from behind the hands.
  const width = median(atAddress.map((f) => {
    const p = f.image, hip = mid(p[LM.leftHip], p[LM.rightHip]), sho = mid(p[LM.leftShoulder], p[LM.rightShoulder]);
    return Math.abs(p[LM.leftShoulder].x - p[LM.rightShoulder].x) / dist2(hip, sho);
  }));
  // Feet are the clearest sign of which way someone faces from the side.
  const toes = median(atAddress.map((f) => {
    const p = f.image, leg = dist2(p[LM.leftHip], p[LM.leftAnkle]) || 1;
    return ((p[LM.leftFoot].x - p[LM.leftHeel].x) + (p[LM.rightFoot].x - p[LM.rightHeel].x)) / (2 * leg);
  }));

  const away = Math.abs(yaw); // 0 front, 90 side, 180 seen from the back
  const front = 0.5 * (away < 90 ? 1 - away / 90 : 0) + 0.5 * Math.min(1, Math.max(0, (width - 0.25) / 0.45));
  const view = front >= 0.5 ? 'face_on' : 'down_the_line';

  // How far the camera is from the ideal spot, in degrees.
  const off = view === 'face_on' ? Math.min(away, 180) : Math.abs(away - 90);

  let handed;
  if (view === 'face_on') handed = takeaway < 0 ? 'right' : 'left';
  else handed = (Math.abs(toes) > 0.03 ? toes : z) > 0 ? 'right' : 'left';

  return {
    view,
    handed,
    yaw,
    offAngle: off,
    certainty: Math.min(1, Math.abs(front - 0.5) * 2.5),
    fromBehind: view === 'face_on' && away > 120,
  };
}
