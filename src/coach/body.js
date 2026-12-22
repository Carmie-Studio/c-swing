// The golfer's body: quick self checks, what to train, and how to bend the technique
// to fit the body instead of the other way round.
//
// Sources and how strong the evidence is: docs/research.md. The checks help pick an
// exercise. They do not diagnose anything and do not predict injury.

/** Six yes or no checks. We only ask the two or three that matter for the current fix. */
export const CHECKS = {
  toes: {
    name: 'Toe touch',
    ask: 'Can you touch your toes with straight knees?',
    how: 'Feet together, knees straight. Bend slowly and reach for your toes. Stop where it feels tight. Do not bounce.',
    area: 'hinge',
    miss: 'Tipping forward from the hips may be hard for you right now. That can round your back or make you stand up through the ball.',
    skipIf: ['back'],
  },
  squat: {
    name: 'Arms up squat',
    ask: 'Can you squat to chair height with a club held straight overhead?',
    how: 'Feet shoulder width apart, a chair behind you, a club held overhead with both hands. Squat slowly until you almost touch the seat. Heels stay down and the club stays above your feet.',
    area: 'ankles',
    miss: 'Did your heels lift? Then stiff ankles may be the reason. Did the club fall forward? Then it may be your upper back.',
    skipIf: ['back', 'knee', 'hip', 'shoulder'],
  },
  balance: {
    name: 'One leg balance',
    ask: 'Can you stand on each leg for 10 seconds?',
    how: 'Barefoot, not in socks, eyes open, next to a wall. Lift one foot and hold for 10 seconds without touching the wall. Then swap.',
    area: 'balance',
    miss: 'If it is your {lead} leg that shakes, moving onto it and finishing there is harder.',
    skipIf: [],
  },
  bridge: {
    name: 'One leg bridge',
    ask: 'Can you hold a one leg bridge for 10 seconds on each side?',
    how: 'Lie on your back, knees bent. Lift your hips, straighten one leg, keep your belt line level. Then swap.',
    area: 'glutes',
    miss: 'Holding your hips steady may be hard for you right now. That can make it harder to stay in place in the swing.',
    skipIf: ['back', 'hip'],
  },
  turn: {
    name: 'Seated turn',
    ask: 'Can you turn your chest halfway to sideways, both ways?',
    how: 'Sit tall on a firm chair, knees together, arms crossed on your chest. Turn as far as is comfortable without moving your knees.',
    area: 'turn',
    miss: 'Your upper back may not turn very far right now. The turn then often comes from somewhere else: a slide, a lift or bent arms.',
    skipIf: ['back'],
  },
  hips: {
    name: 'Standing hip turn',
    ask: 'Can your belt buckle reach 2 and 10 on a clock face?',
    how: 'Stand on one leg next to a wall, other toes resting on the floor. Straight ahead is 12. Turn your hips both ways without moving the standing foot. Then swap legs.',
    area: 'hips',
    miss: 'Your hips may not turn very far right now. Hips that cannot turn often slide instead.',
    skipIf: ['hip', 'knee'],
  },
};

export const LEVELS = ['easy', 'medium', 'strong'];

/** One area, three levels. `avoid` lists sore spots that rule an exercise out. */
export const EXERCISES = {
  hinge: {
    trains: 'Hip hinge',
    easy: { name: 'Wall tap hinge', how: 'Stand a foot length in front of a wall, knees soft. Push your hips back until they tap the wall, back long. Stand tall again.', dose: '2 sets of 8 slow taps' },
    medium: { name: 'Club on back hinge', how: 'Hold a club along your spine, one hand behind your head, the other behind your lower back. It touches head, upper back and tailbone. Push your hips back and tip forward without losing a contact point.', dose: '2 sets of 10', avoid: ['shoulder', 'back'] },
    strong: { name: 'One leg hinge', how: 'Next to a wall, stand on one leg, knee soft. Tip forward while the other leg goes straight back. Hips stay level.', dose: '2 sets of 8 each leg', avoid: ['back', 'hip', 'knee'] },
  },
  glutes: {
    trains: 'Glutes',
    easy: { name: 'Two leg bridge', how: 'Lie on your back, knees bent. Lift your hips until shoulders, hips and knees make a line. Getting to the floor is hard? Stand up slowly from a chair 8 times instead.', dose: '5 holds of 10 seconds' },
    medium: { name: 'One leg bridge', how: 'Lie on your back, knees bent, feet flat. Lift one knee over your hip. Push through the other foot to raise your hips and keep them level.', dose: '2 sets of 8 each leg, 2 second pause at the top', avoid: ['back', 'hip'] },
    strong: { name: 'One leg bridge on a step', how: 'Lie on your back in front of the stairs, one foot on the bottom step, the other knee over your hip. Push through the step to raise your hips without arching your back.', dose: '3 sets of 8 each leg', avoid: ['back', 'hip'] },
  },
  core: {
    trains: 'Core',
    easy: { name: 'Small dead bug', how: 'On your back, knees over hips, arms up. Press your lower back down and slowly tap one heel to the floor. Swap.', dose: '2 sets of 6 each side' },
    medium: { name: 'Bird dog', how: 'On hands and knees, reach one arm forward and the opposite leg back. Back flat. Swap.', dose: '5 holds of 10 seconds each side', avoid: ['shoulder', 'knee', 'elbow'] },
    strong: { name: 'Plank row', how: 'In a push up position with wide feet, lift one hand to your side without letting your hips twist.', dose: '2 sets of 5 each side', avoid: ['shoulder', 'back', 'elbow'] },
  },
  turn: {
    trains: 'Upper back turn',
    easy: { name: 'Seated twist', how: 'Sit tall, arms crossed on your chest, hips still. Turn to one side and hold. Swap.', dose: '5 holds of 5 seconds each side' },
    medium: { name: 'Open book', how: 'Lie on your side, knees bent and stacked. Peel the top arm open until that shoulder nears the floor.', dose: '10 each side', avoid: ['shoulder', 'hip', 'back'] },
    strong: { name: 'Half kneeling turn', how: 'Kneel on one knee, club across your shoulders. Turn your chest toward the front leg while your hips face forward.', dose: '2 sets of 10 each side', avoid: ['knee', 'shoulder', 'back', 'hip'] },
  },
  hips: {
    trains: 'Hip turn',
    easy: { name: 'Seated foot slides', how: 'Sit tall on a firm chair. Keep one knee still and slide that foot out to the side, then back. Only as far as feels easy.', dose: '10 each leg' },
    medium: { name: 'Reverse clamshell', how: 'Lie on your side, knees bent and together. Turn the top foot up toward the ceiling without rolling back.', dose: '12 each side', avoid: ['hip', 'knee'] },
    strong: { name: 'Stork turns', how: 'Next to a wall, stand on one leg with the other foot hooked behind it. Keep your shoulders still and turn your hips in and out.', dose: '10 each leg', avoid: ['knee', 'hip', 'back'] },
  },
  balance: {
    trains: 'Balance',
    easy: { name: 'One leg stand at a wall', how: 'Fingertips on the wall, lift one foot, standing knee soft.', dose: '3 holds of 10 seconds each leg' },
    medium: { name: 'One leg stand, hands free', how: 'Next to a counter, lift one foot and stand tall. Start with your {lead} leg.', dose: '3 holds of up to 30 seconds each leg' },
    strong: { name: 'One leg stand with slow turns', how: 'Next to a counter, stand on your {lead} leg with your arms crossed and slowly turn from side to side.', dose: '2 sets of 8 turns each leg', avoid: ['knee', 'hip', 'back'] },
  },
  ankles: {
    trains: 'Ankles',
    easy: { name: 'Knee to wall', how: 'Foot flat, toes toward the wall, hands on the wall. Bend the knee until it touches the wall, heel down.', dose: '2 holds of 30 seconds each leg', avoid: ['knee'] },
    medium: { name: 'Wall calf stretch', how: 'Hands on a wall, one leg behind you, that knee straight and heel down. Lean your hips toward the wall.', dose: '3 holds of 30 seconds each leg' },
    strong: { name: 'Two leg calf raise', how: 'Fingertips on a wall. Rise as high as you can on both feet, pause, lower slowly.', dose: '2 sets of 10' },
  },
};

/**
 * Small changes that make a move possible for this body today. First match wins.
 * `sore` is a sore spot, `check` a missed self check, `build` the golfer's build.
 * {lead} and {trail} become left or right for this golfer.
 */
const ADAPTATIONS = [
  { sore: 'back', faults: ['reverseTilt', 'shortTurn', 'sway', 'hangBack', 'riseBack', 'dipBack', 'armFold'], text: 'With a sore back, let your hips turn together with your shoulders, keep the backswing short and finish standing tall, never arched.' },
  { sore: 'back', text: 'With a sore back, make three quarter swings and finish standing tall.' },
  { sore: 'knee', text: 'With a sore knee, turn both feet out a little and keep every swing at half speed until it feels easy.' },
  { sore: 'hip', text: 'With a sore hip, turn that foot out a little, keep that knee soft and make a shorter turn both ways.' },
  { sore: 'shoulder', text: 'With a sore shoulder, stop the backswing at three quarters and let your {trail} elbow float away from your side.' },
  { sore: 'elbow', text: 'With a sore elbow or wrist, hold the club lightly, hit from a tee and stay off hard mats.' },
  { sore: 'several', text: 'With more than one sore spot, make half swings at half speed, and ask a physical therapist which exercises suit you.' },
  { check: 'hips', faults: ['sway', 'shortTurn', 'reverseTilt', 'dipBack', 'headDrift'], text: 'Your hips did not turn far in the check, so turn your {trail} foot out about 15 degrees. That gives the hip more room to turn.' },
  { check: 'hips', faults: ['hangBack', 'earlyExtension', 'lunge', 'overTheTop', 'throughArm', 'wideStance'], text: 'Your hips did not turn far in the check, so turn your {lead} foot out about 20 to 30 degrees. That lets your hips turn through.' },
  { check: 'turn', faults: ['reverseTilt', 'sway', 'shortTurn', 'armFold', 'riseBack', 'dipBack', 'headDrift', 'overTheTop', 'throughArm'], text: 'Your chest did not turn far in the check, so stop when your hands reach shoulder height and let your hips turn too. A shorter swing you control beats a long one you do not.' },
  { check: 'toes', faults: ['kneesDeep'], text: 'Bending from the hips is hard for you right now, so your knees do the bending. Bow only until you feel a light stretch, keep your knees just unlocked and stand a touch taller.' },
  { check: 'toes', faults: ['earlyExtension', 'posture', 'reach', 'tooUpright', 'tooBent', 'riseBack'], text: 'Bending from the hips is hard for you right now, so soften your knees and stop before your back rounds. A posture you can hold beats a deeper one.' },
  { check: 'balance', faults: ['hangBack', 'finish', 'lunge', 'sway', 'narrowStance', 'wideStance'], text: 'Your balance needs work, so swing at three quarters effort and hold every finish for 3 seconds before you add speed.' },
  { check: 'bridge', faults: ['earlyExtension', 'posture', 'sway', 'hangBack', 'lunge'], text: 'Holding your hips steady is hard right now, so keep swings at three quarters effort and stop a set when your hips start to drift.' },
  { check: 'squat', faults: ['earlyExtension', 'posture', 'dipBack'], text: 'Staying low is hard for you right now, so stand a touch taller at address and keep that height.' },
  { build: 'broad', faults: ['shortTurn', 'posture', 'reach', 'sway', 'reverseTilt', 'tooUpright', 'earlyExtension'], text: 'For your build, bow from the hips first so your arms hang free, turn both feet out a little and accept a compact swing.' },
  { build: 'strong', faults: ['shortTurn', 'armFold', 'overTheTop'], text: 'Strong and compact works. Do not chase a long backswing: turn in one piece and use your legs.' },
];

export function adaptationFor(faultId, body) {
  const hit = ADAPTATIONS.find((a) => (!a.faults || a.faults.includes(faultId))
    && ((a.sore && body.sore === a.sore) || (a.check && body.checks?.[a.check] === 'no') || (a.build && body.build === a.build)));
  return hit?.text ?? null;
}

/** Does this sore spot rule it out? With several sore spots, everything on a list is out. */
export const ruledOut = (list = [], sore) => (sore === 'several' ? list.length > 0 : list.includes(sore));

/** Build from height and weight. Only used to find a similar pro and to word advice. */
export function buildFrom(heightCm, weightKg, active) {
  if (!weightKg) return 'medium';
  const bmi = weightKg / (heightCm / 100) ** 2;
  if (bmi < 21.5) return 'lean';
  if (bmi < 25.5) return 'medium';
  if (bmi >= 32) return 'broad';
  return active === 'train' ? 'strong' : bmi < 28 ? 'medium' : 'broad';
}

/**
 * How hard the practice should be. Rule of thumb, not science: start lower when unsure.
 * Strong has to be earned with two passed checks, and never with something sore.
 */
export function levelOf({ active, sore, checks = {} }) {
  const said = Object.values(checks), misses = said.filter((a) => a === 'no').length, passes = said.filter((a) => a === 'yes').length;
  if (misses >= 2 || (active === 'sit' && (misses || passes < 2))) return 'easy';
  if (active === 'train' && !misses && passes >= 2 && !sore) return 'strong';
  return 'medium';
}

/** The drill level: one step down when a check that belongs to this fault was missed. */
export function drillLevel(fault, body) {
  const missed = checksFor(fault, body).some((id) => body.checks?.[id] === 'no');
  return LEVELS[Math.max(0, LEVELS.indexOf(levelOf(body)) - (missed ? 1 : 0))];
}

/** The exercise for an area at this level, stepping down past anything a sore spot rules out. */
export function exerciseFor(area, body) {
  const start = LEVELS.indexOf(levelOf(body)) - (body.checks && Object.entries(CHECKS).some(([id, c]) => c.area === area && body.checks[id] === 'no') ? 1 : 0);
  for (let i = Math.max(0, start); i >= 0; i--) {
    const pick = EXERCISES[area][LEVELS[i]];
    if (!ruledOut(pick.avoid, body.sore)) return { area, level: LEVELS[i], trains: EXERCISES[area].trains, ...pick };
  }
  return null;
}

/** Checks worth asking for this fix, leaving out any that a sore spot makes unwise. */
export const checksFor = (fault, body = {}) => (fault.checks ?? []).filter((id) => !ruledOut(CHECKS[id].skipIf, body.sore));

export const SPACE = 'Clear your space first: nobody and nothing within two club lengths, and nothing low above you.';

export const ASK_FIRST = 'Heart condition, weak bones (osteoporosis), a past spine fracture, a joint replacement, recent surgery or a recent fall? Ask your doctor before the checks and exercises.';

export const SAFETY = [
  'Warm up for five minutes: a brisk walk, slow turns, then easy half swings.',
  'Stop if anything hurts sharply, shoots down a leg or arm, or feels numb.',
  'Stop and call for help if you have chest pain, cannot catch your breath or feel faint.',
  ASK_FIRST,
  'Pain that does not settle in a few days is a question for a doctor or physical therapist, not an app.',
];
