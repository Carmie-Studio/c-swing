// What each number means and the range we call fine.
//
// The ranges fit THIS ruler: one phone camera and this body model, checked against
// skilled and club swings (docs/how-it-works.md). They are wide on purpose, because
// good golfers differ. Inside `ok` we say nothing. At `far` a number is as bad as our
// scale goes. `wobble` is how much a number moves between two swings that are really
// the same, so progress never celebrates noise.
//
// `plus` and `minus` are the words for a positive and a negative number. `limit` marks
// numbers where only one end of the range matters. `soft` marks numbers that good players
// differ in: alone they never make a first fix.

export const METRICS = {
  // both views
  tempo: { name: 'Tempo', unit: 'ratio', ok: [2, 5], far: [1.1, 7.4], wobble: 0.4, what: 'Backswing time compared with downswing time. Good players sit around 3 to 1, some closer to 4 to 1.' },
  leadArmTop: { name: '{Lead} arm at the top', unit: 'deg', limit: 'top', plus: 'more bent', minus: 'straighter', byView: { face_on: { ok: [-40, 62], far: [-90, 115] }, down_the_line: { ok: [-40, 36], far: [-90, 85] } }, wobble: 12, what: 'How much more your {lead} arm bends at the top than at address.' },
  shoulderTurn: { name: 'Shoulder turn', unit: 'deg', ok: [62, 128], far: [25, 175], wobble: 9, what: 'How far your shoulders turn from address to the top. One phone reads this only roughly.' },
  headLift: { name: 'Head height going back', unit: 'cm', soft: true, plus: 'up', minus: 'down', byView: { face_on: { ok: [-8, 11], far: [-20, 24] }, down_the_line: { ok: [-8, 7], far: [-19, 18] } }, wobble: 2, what: 'How much your head rises or drops by the top.' },

  // face on
  stance: { name: 'Stance width', unit: 'shoulders', byClub: { iron: { ok: [1.12, 1.9], far: [0.74, 2.6] }, driver: { ok: [1.3, 2.2], far: [0.85, 2.85] } }, wobble: 0.12, what: 'Ankle to ankle, compared with the width of your shoulders.' },
  addressTilt: { name: 'Lean at address', unit: 'deg', plus: 'away from the target', minus: 'toward the target', byClub: { iron: { ok: [-4, 13], far: [-14, 26] }, driver: { ok: [-2, 15], far: [-12, 28] } }, wobble: 3, what: 'How far your upper body leans before you swing.' },
  leanChange: { name: 'Lean at the top', unit: 'deg', plus: 'away from the target', minus: 'toward the target', byClub: { iron: { ok: [-8, 16], far: [-18, 30] }, driver: { ok: [-5.5, 18], far: [-15, 32] } }, wobble: 2.5, what: 'How much your upper body leans over from address to the top.' },
  sway: { name: 'Hip slide going back', unit: 'cm', plus: 'away from the target', minus: 'toward the target', byClub: { iron: { ok: [-6, 6.5], far: [-16, 15] }, driver: { ok: [-6, 7.5], far: [-16, 16.5] } }, wobble: 1.8, what: 'How far your hips move sideways by the top.' },
  headDrift: { name: 'Head drift going back', unit: 'cm', soft: true, plus: 'away from the target', minus: 'toward the target', ok: [-4, 15], far: [-14, 28], wobble: 2.5, what: 'How far your head moves sideways by the top.' },
  shift: { name: 'Hip shift at impact', unit: 'cm', plus: 'toward the target', minus: 'away from the target', byClub: { iron: { ok: [3.8, 21], far: [-7, 35] }, driver: { ok: [2.5, 21], far: [-8.5, 35] } }, wobble: 2.5, what: 'How far your hips have moved toward the target when you hit the ball.' },
  headBehind: { name: 'Head at impact', unit: 'cm', soft: true, plus: 'behind where it started', minus: 'ahead of where it started', ok: [-7, 14], far: [-19, 28], wobble: 3, what: 'Where your head is at impact compared with address.' },
  throughArm: { name: '{Lead} arm after impact', unit: 'deg', limit: 'top', plus: 'bent', ok: [0, 40], far: [-20, 82], wobble: 7, what: 'How bent your {lead} arm is just after the ball is gone.' },
  finishOver: { name: 'Weight at the finish', unit: 'share', ok: [-0.45, 0.35], far: [-1, 0.9], wobble: 0.1, what: 'Where your hips are over your feet when you finish.' },

  // down the line
  bend: { name: 'Forward bend at address', unit: 'deg', byClub: { iron: { ok: [24, 43], far: [9, 60] }, driver: { ok: [21, 40], far: [6, 57] } }, wobble: 2, what: 'How far you tip forward from the hips before you swing. 0 is standing straight.' },
  knee: { name: 'Knee bend at address', unit: 'deg', ok: [11, 34], far: [-4, 58], wobble: 3, what: 'How bent your knees are before you swing. 0 is a straight leg.' },
  armHang: { name: 'Arm hang at address', unit: 'deg', plus: 'reaching out', minus: 'tucked in', ok: [-13, 15], far: [-32, 36], wobble: 3, what: 'Whether your hands hang under your shoulders.' },
  hipTurn: { name: 'Hip turn', unit: 'deg', ok: [22, 70], far: [0, 104], wobble: 8, what: 'How far your hips turn from address to the top. One phone reads this only roughly.' },
  thrust: { name: 'Hips toward the ball', unit: 'cm', plus: 'toward the ball', minus: 'back', ok: [-9, 8.5], far: [-25, 17.5], wobble: 1.8, what: 'How far your hips have moved toward the ball at impact.' },
  bendLoss: { name: 'Posture kept to impact', unit: 'deg', plus: 'of bend lost', minus: 'of bend added', ok: [-12, 13], far: [-30, 30], wobble: 3, what: 'How your forward bend changes between address and impact.' },
  headRise: { name: 'Head height at impact', unit: 'cm', soft: true, plus: 'up', minus: 'down', ok: [-17, 4], far: [-34, 15], wobble: 2.5, what: 'How much your head has risen or dropped at impact.' },
  handsOut: { name: 'Hands coming down', unit: 'cm', plus: 'further out', minus: 'closer in', ok: [-15, 13], far: [-40, 32], wobble: 3.5, what: 'Your hand path coming down, compared with going up.' },
  handsPlane: { name: 'Hand height at the top', unit: 'deg', ok: [-90, 90], far: [-180, 180], wobble: 6, what: 'How high your hands are at the top. Low is a flat swing, high is an upright one. Both can work.', info: true },
};

/** The range for one number in this view, with this club, for this body. */
export function bandOf(id, { view, club = 'iron', body = {} } = {}) {
  const m = METRICS[id], own = m.byView?.[view] ?? m.byClub?.[club] ?? m;
  const band = { ok: [...own.ok], far: [...own.far] };
  // A stiff or sore golfer should not be told to make a tour player's turn.
  const stiff = body.checks?.turn === 'no' || body.checks?.hips === 'no' || body.sore === 'back' || body.sore === 'hip' || body.active === 'sit';
  if (stiff && (id === 'shoulderTurn' || id === 'hipTurn')) {
    band.ok[0] -= id === 'shoulderTurn' ? 12 : 8;
    band.eased = true;
  }
  return band;
}

/** 0 inside the range, growing to 1 at the far edge. The sign says which side. */
export function strayOf(value, { ok, far }) {
  if (value > ok[1]) return Math.min(1, (value - ok[1]) / (far[1] - ok[1]));
  if (value < ok[0]) return -Math.min(1, (ok[0] - value) / (ok[0] - far[0]));
  return 0;
}

const fixed = (v, d = 0) => { const s = v.toFixed(d); return Number(s) === 0 ? '0' : s; };

/** The size of a number with its unit, without a direction. */
export function size(id, value, units = 'metric') {
  switch (METRICS[id].unit) {
    case 'cm': return units === 'imperial' ? `${fixed(value / 2.54, 1)} in` : `${fixed(value)} cm`;
    case 'deg': return `${fixed(value)}°`;
    case 'ratio': return `${fixed(value, 1)} to 1`;
    case 'shoulders': return `${fixed(value, 1)} shoulder widths`;
    default: return fixed(value * 100) + '%';
  }
}

/** A number as a golfer would say it: "11 cm away from the target". */
export function show(id, value, { units = 'metric' } = {}) {
  const m = METRICS[id];
  if (id === 'finishOver') return value <= m.ok[1] ? 'On your {lead} foot' : value <= 0.7 ? 'Between your feet' : 'On your {trail} foot';
  if (!m.plus && !m.minus) return size(id, value, units);
  const text = size(id, Math.abs(value), units), way = value >= 0 ? m.plus : m.minus;
  return text.startsWith('0 ') || text === '0°' || !way ? text : `${text} ${way}`;
}

/** The fine range in words, from the side that matters: "up to 7 cm". */
export function fine(id, { ok }, side = 0, units = 'metric') {
  const m = METRICS[id];
  if (id === 'finishOver') return 'on your {lead} foot';
  const at = (v) => (v < 0 && m.minus ? `${size(id, -v, units)} ${m.minus}` : size(id, v, units));
  if (side > 0) return `up to ${at(ok[1])}`;
  if (side < 0) return ok[0] <= 0 && m.minus ? `no more than ${at(ok[0])}` : `at least ${at(ok[0])}${m.minus && m.plus ? ` ${m.plus}` : ''}`;
  if (m.unit === 'ratio') return `${ok[0]} to 1 up to ${ok[1]} to 1`;
  if (m.limit === 'top') return `up to ${at(ok[1])}${m.plus ? ` ${m.plus}` : ''}`;
  // Say the unit once when both ends point the same way: "4 to 21 cm".
  const low = ok[0] >= 0 && !at(ok[0]).endsWith('°') ? at(ok[0]).split(' ')[0] : at(ok[0]);
  return `${low} to ${at(ok[1])}${m.minus && m.plus ? ` ${m.plus}` : ''}`;
}

/** Fills in left and right for this golfer. Lead is the side nearer the target. */
export function sidesIn(text, handed = 'right') {
  const lead = handed === 'left' ? 'right' : 'left', trail = handed === 'left' ? 'left' : 'right';
  const cap = (w) => w[0].toUpperCase() + w.slice(1);
  return text.replaceAll('{lead}', lead).replaceAll('{trail}', trail).replaceAll('{Lead}', cap(lead)).replaceAll('{Trail}', cap(trail));
}
