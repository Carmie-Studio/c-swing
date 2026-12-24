// Every swing fault the app can name, and how to fix it.
//
// Only faults that a body model can really see from one camera are here. Grip, club
// face, club path and early release are not, because the club is not tracked.
// The coaching ideas are common teaching practice; docs/research.md lists the sources.
//
//   stage   when it happens. Earlier faults tend to cause later ones.
//   signs   the numbers that give it away. `side` 1 is too high, -1 too low.
//           Signs marked `lead` can raise the fault alone, the others only support it.
//   weight  how much it matters to ball striking, 0 to 1
//   most    highest level it can reach. Numbers a phone reads less surely, and habits
//           that good players have too, never become the first fix.
//   backed  only a first fix when a second sign points the same way
//   when    extra condition on the whole swing
//   feeds   faults that often clear up when this one is fixed
//   misses  ball flights it explains
//   drills  by body level. `ball: false` means it is meant to be done without one.
//   place   'home' needs a wall, mirror or chair, 'range' needs a ball or grass.
//           Left out when it works anywhere.
//   done    how the golfer knows it works. A drill can have its own.
//   {lead} and {trail} become left or right for this golfer.

import { ruledOut } from './body.js';

export const STAGES = ['setup', 'back', 'top', 'down', 'impact', 'finish'];

export const MISSES = {
  slice: 'Curve away (slice)',
  hook: 'Curve in (hook)',
  fat: 'Hit the ground first',
  thin: 'Stay low (thin or topped)',
  short: 'Come up short',
  none: 'Not sure',
};

const feetTogether = {
  name: 'Feet together swings', place: 'range',
  steps: ['Tee up a ball and take a 7 iron.', 'Put your feet together and swing at half speed. Stay in balance.', 'Go back to your normal stance and keep the same centered feel.'],
  dose: '10 balls feet together, 10 normal', done: 'You hit 8 out of 10 with your feet together and never lose your balance.', needs: '7 iron, tees', ball: true,
};
const stepThrough = {
  name: 'Step through', place: 'range',
  steps: ['Make a smooth half speed swing.', 'As the club goes through, let your {trail} foot step past your {lead} one, toward the target.', 'Walk out of the shot in balance.'],
  dose: '10 without a ball, then 10 balls', needs: 'A mid iron and some space', ball: true, avoid: ['knee', 'hip'],
};
const hopAndLand = {
  name: 'Hop and land',
  steps: ['Stand tall with your feet at golf width.', 'Do a tiny hop and land softly.', 'Hold the shape you landed in and let your arms and club drop to the ball.'],
  dose: '5 small hops, then 10 balls from that shape', ball: true, avoid: ['knee', 'back', 'hip'],
};

export const FAULTS = [
  // SETUP
  {
    id: 'wideStance', view: 'face_on', stage: 'setup', frame: 'address', weight: 0.75, most: 'P1',
    name: 'Stance too wide', title: 'Your feet are too far apart',
    signs: [{ id: 'stance', side: 1, lead: true }],
    feeds: ['hangBack', 'lunge', 'shortTurn'], misses: ['fat', 'thin', 'short'],
    why: 'A very wide base stops your hips from turning and from moving onto your {lead} foot. The club then reaches the ground too early.',
    cue: 'Set the insides of your heels under the shoulder seams of your shirt.',
    drills: {
      easy: { name: 'Heels under shoulders', steps: ['Set the insides of your heels under your shoulders.', 'Swing slowly and stop where the ball would be.', 'Your knees should be close but not touching. Big gap: go narrower.'], dose: '5 slow checks, then 10 balls', ball: true },
      medium: { name: 'Three widths', place: 'range', steps: ['Hit 5 balls with your feet just inside your shoulders.', 'Hit 5 at shoulder width and 5 a little wider.', 'Keep the width that gives the cleanest strike.'], dose: '15 balls', done: 'With the width you kept, 8 out of 10 balls come off clean.', ball: true },
      strong: feetTogether,
    },
    done: 'You can stop at impact ten times in a row with your knees close together.',
    checks: ['hips', 'balance'], area: 'hips',
  },
  {
    id: 'narrowStance', view: 'face_on', stage: 'setup', frame: 'address', weight: 0.65, most: 'P1',
    name: 'Stance too narrow', title: 'Your feet are too close together',
    signs: [{ id: 'stance', side: -1, lead: true }],
    feeds: ['sway', 'headDrift', 'shortTurn'], misses: ['fat', 'thin'],
    why: 'With so little base you lose balance or slide around to find it. That is fine for a chip, not for a full swing.',
    cue: 'Stand as if a friend is about to nudge you.',
    drills: {
      easy: { name: 'Width by club', place: 'range', steps: ['Wedge: the insides of your heels under your shoulders.', '7 iron: one shoe width wider.', 'Driver: one more small step with your {trail} foot.', 'Hold every finish for 3 seconds.'], dose: '5 balls with each club', needs: 'Wedge, 7 iron, driver', ball: true },
      medium: { name: 'Turn test', steps: ['Hold a club across your thighs.', 'Turn back until it points halfway between the target and the ball. Your {trail} foot stays flat.', 'If you tip over, take a wider stance and turn your {trail} foot out a little.'], dose: '10 turns, then 10 balls', ball: true },
    },
    done: 'You can hold the finish of ten swings in a row without a step.',
    checks: ['balance', 'hips'], area: 'balance',
  },
  {
    id: 'setupTilt', view: 'face_on', stage: 'setup', frame: 'address', weight: 0.6, most: 'P2',
    name: 'Leaning toward the target at setup', title: 'You lean toward the target before you swing',
    signs: [{ id: 'addressTilt', side: -1, lead: true }],
    feeds: ['reverseTilt'], misses: ['slice', 'short'],
    why: 'Your {trail} hand sits lower on the grip, so your {trail} shoulder should be a little lower too. Leaning the other way makes it hard to turn behind the ball, above all with the driver.',
    cue: 'Let your {trail} hand slide a little way down your thigh, then take your grip.',
    drills: {
      easy: { name: 'Shoulder drop', steps: ['Set up as normal.', 'Take your {trail} hand off the club and slide it down toward your knee. Your {trail} shoulder drops.', 'Keep that small lean and take your grip again.'], dose: '10 setups at home, then before every ball', ball: true },
    },
    done: 'On video your belt buckle is a touch nearer the target than your chin.',
    checks: [], area: 'core',
  },
  {
    id: 'tooUpright', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.8,
    name: 'Standing too tall', title: 'You stand too tall to the ball',
    signs: [{ id: 'bend', side: -1, lead: true }],
    feeds: ['earlyExtension', 'posture', 'hipsStuck'], misses: ['thin', 'slice'],
    why: 'With so little bend from the hips your arms have no room, so your body has to move up or in to find the ball. Expect thin shots and hits off the toe.',
    cue: 'Push your back pockets toward the wall behind you until the club reaches the ground.',
    drills: {
      easy: { name: 'Bow to the ball', steps: ['Stand tall with straight arms, hands at hip height and the club head at knee height.', 'Bow from your hips, back long, until the club touches the ground.', 'Unlock your knees and let your arms hang.'], dose: '10 a day at home, then before every ball', ball: true },
      medium: { name: 'Club on your back', steps: ['Hold a club along your spine: it touches your head, upper back and tailbone.', 'Bow from the hips and keep all three points on the club.', 'Hold that shape, then bring the club in front of you and grip it.'], dose: '10 slow bows, then 10 balls', ball: true, avoid: ['shoulder'] },
      strong: hopAndLand,
    },
    done: 'Your arms hang straight down and the club still reaches the ball.',
    checks: ['toes'], area: 'hinge',
  },
  {
    id: 'tooBent', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.75,
    name: 'Bent over too far', title: 'You bend over too far',
    signs: [{ id: 'bend', side: 1, lead: true }],
    feeds: ['posture', 'shortTurn', 'riseBack'], misses: ['fat', 'thin'],
    why: 'Your weight tips onto your toes, so you start off balance and have to stand up on the way down to save it.',
    cue: 'Feel your weight under your shoelaces, with your toes free to wiggle.',
    drills: {
      easy: { name: 'Stand up a touch', steps: ['Set up as normal.', 'Lift your chest until you can wiggle your toes.', 'Let your arms hang and step to where the club meets the ball.'], dose: '10 at home, then before every ball', ball: true },
      medium: { name: 'Free toes turn', place: 'range', steps: ['Set up, cross your arms on your chest and lift your toes inside your shoes.', 'Turn back and through without tipping forward.', 'Then hit balls with the same light toes.'], dose: '2 sets of 8 turns, then 10 balls', ball: true },
    },
    done: 'You can wiggle your toes at address and still at the top.',
    checks: ['toes'], area: 'hinge',
  },
  {
    id: 'kneesDeep', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.65,
    name: 'Knees bent too much', title: 'You sit too low with your knees',
    signs: [{ id: 'knee', side: 1, lead: true }],
    feeds: ['posture', 'shortTurn', 'riseBack'], misses: ['fat'],
    why: 'Sitting this low takes away the room your hips need to turn, and you have to stand up again before the ball.',
    cue: 'Press the ground evenly under your shoelaces.',
    drills: {
      easy: { name: 'Straight, then soft', place: 'range', steps: ['Stand to the ball with straight legs.', 'Bow from the hips until the club reaches the ground.', 'Now just unlock your knees and stop. That is enough bend.'], dose: 'Before each of your first 10 balls', done: 'You get there in one go, five balls in a row, without sitting lower.', ball: true },
      medium: { name: 'Chair in front', place: 'home', steps: ['Put a chair in front of you, seat facing you, almost touching your knees.', 'Cross your arms and turn back and through.', 'Do not let your knees bump the chair.'], dose: '2 sets of 10 turns', done: 'You can turn back and through in front of the chair without a bump.', needs: 'A sturdy chair', ball: false },
    },
    done: 'You can turn back and through without your knees pushing forward.',
    checks: ['toes'], area: 'hinge',
  },
  {
    id: 'kneesLocked', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.55,
    name: 'Legs too straight', title: 'Your legs are almost locked',
    signs: [{ id: 'knee', side: -1, lead: true }],
    feeds: ['riseBack'], misses: ['short', 'thin'],
    why: 'With straight legs you have nothing left to push off the ground with, and nothing to keep your height with. Your arms do all the work and the ball comes up short.',
    cue: 'Stand as if you just landed from a tiny hop.',
    drills: {
      easy: { name: 'Walk and stop', steps: ['Take a normal step and stop as your front foot lands.', 'Notice the small bend in that knee.', 'Bring the other foot level with the same bend and set up from there.'], dose: '3 times at the start, then before every ball', ball: true },
      strong: hopAndLand,
    },
    done: 'Your knees feel springy, not locked and not sitting.',
    checks: [], area: 'glutes',
  },
  {
    id: 'reach', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.7,
    name: 'Reaching for the ball', title: 'You reach for the ball',
    signs: [{ id: 'armHang', side: 1, lead: true }],
    feeds: ['posture', 'overTheTop'], misses: ['slice', 'thin'],
    why: 'Stretched arms pull you onto your toes and pull the club off its path, so your strike wanders across the face.',
    cue: 'Let your arms hang like ropes from your shoulders and grip the club where they hang.',
    drills: {
      easy: { name: 'Hang and grip', steps: ['Take your normal setup.', 'Let go with your {trail} hand and let that arm hang loose.', 'If it hangs closer to your legs than the grip, step closer until it hangs right beside it.', 'Take hold again.'], dose: 'Before each of your first 10 balls', ball: true },
    },
    done: 'Your loose hand hangs right beside the grip every time.',
    checks: ['toes'], area: 'hinge',
  },
  {
    id: 'crowded', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.6,
    name: 'Too close to the ball', title: 'You stand too close to the ball',
    signs: [{ id: 'armHang', side: -1, lead: true }],
    feeds: ['riseBack', 'earlyExtension', 'handsOutside'], misses: ['thin', 'fat'],
    why: 'Your arms have no room to swing past your body, so they lift or your body stands up to make space.',
    cue: 'Keep one hand width between the end of the grip and your thighs.',
    drills: {
      easy: { name: 'One hand gap', steps: ['Set up as normal.', 'Take your {trail} hand off and fit it between the end of the grip and your thigh.', 'If it does not fit, move half a step back and check again.'], dose: 'Before each of your first 10 balls', ball: true },
    },
    done: 'Your hand fits the gap without moving anything.',
    checks: [], area: 'hinge',
  },
  {
    id: 'weightToes', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.7, most: 'P1',
    name: 'Weight on the toes', title: 'Your weight is on your toes',
    signs: [{ id: 'balance', side: 1, lead: true }],
    feeds: ['tipIn', 'hipsInTop', 'earlyExtension', 'posture'], misses: ['thin', 'fat', 'hook'],
    why: 'You start already falling toward the ball. Your body spends the whole swing looking for its balance.',
    cue: 'Feel the ground under your shoelaces, not under your toes.',
    drills: {
      easy: { name: 'Rock and settle', steps: ['Set up, then rock slowly from your toes to your heels.', 'Make each rock smaller until you stop in the middle.', 'Wiggle your toes. If you cannot, you are still too far forward.'], dose: '5 times at home, then before every ball', ball: true },
      medium: { name: 'Toes on air', place: 'range', steps: ['Lay two clubs side by side and stand on them with your toes just past the front one.', 'Make slow half swings without tipping.', 'Step off and hit a ball with the same balance.'], dose: '10 slow swings, then 10 balls', needs: 'Two clubs', ball: true, avoid: ['knee'] },
    },
    done: 'You can wiggle your toes at address and still at the top.',
    checks: ['toes', 'balance'], area: 'balance',
  },
  {
    id: 'weightHeels', view: 'down_the_line', stage: 'setup', frame: 'address', weight: 0.65, most: 'P1',
    name: 'Weight on the heels', title: 'You sit back on your heels',
    signs: [{ id: 'balance', side: -1, lead: true }],
    feeds: ['tipIn', 'hipsInTop', 'earlyExtension'], misses: ['thin', 'fat'],
    why: 'Nobody can swing while sitting on a bar stool. As soon as you move, your body rocks forward to find its balance, and your hips go to the ball with it.',
    cue: 'Bow over the ball until your hips sit above your ankles.',
    drills: {
      easy: { name: 'Hips over ankles', steps: ['Stand tall, then bow from your hips with soft knees.', 'Stop when the club reaches the ground.', 'Rise onto your toes for a second. If you have to jump forward to do it, you were sitting back.'], dose: '10 setups at home, then before every ball', ball: true },
      strong: hopAndLand,
    },
    done: 'You can lift your heels at address without leaning forward first.',
    checks: ['toes', 'squat'], area: 'hinge',
  },

  // GOING BACK
  {
    id: 'sway', view: 'face_on', stage: 'back', frame: 'top', weight: 0.95,
    name: 'Hip slide going back', title: 'Your hips slide sideways instead of turning',
    signs: [{ id: 'sway', side: 1, lead: true }, { id: 'headDrift', side: 1 }],
    feeds: ['headDrift', 'reverseTilt', 'armsFirst', 'hangBack', 'tipBack', 'lunge', 'legSlide', 'throughArm', 'finish'], misses: ['fat', 'thin', 'short'],
    why: 'The lowest point of your swing slides back with your hips. You then hit the ground first, or catch the ball thin trying to get back.',
    cue: 'Turn inside a barrel without touching the wood on your {trail} side.',
    drills: {
      easy: { name: 'Roll the cushion', place: 'home', steps: ['Stand with your {trail} side next to a wall and trap a small cushion or ball between the wall and your hip.', 'Cross your arms and turn back.', 'The cushion should roll along the wall, not get squashed.'], dose: '2 sets of 10 turns', done: 'The cushion rolls and never gets squashed, ten turns in a row.', needs: 'A wall and a small cushion or ball', ball: false },
      medium: { name: 'Miss the stick', place: 'range', steps: ['Push an alignment stick into the ground, or stand a chair, a finger width outside your {trail} hip.', 'Turn back slowly without touching it.', 'Then hit half speed balls and still miss it.'], dose: '10 turns, then 15 balls', done: 'You miss the stick on 8 out of 10 swings.', needs: 'A stick or a chair', ball: true },
      strong: { name: 'One leg turn', steps: ['Put your weight on your {trail} foot. Only the toes of your {lead} foot touch the ground.', 'Hold a club across your chest and turn back over that leg.', 'Your hip turns, it does not move outward.'], dose: '2 sets of 8 turns, then 10 half speed balls from your normal stance', done: 'You can make eight turns on that leg without your hip moving outward.', ball: true, avoid: ['knee', 'hip', 'back'] },
    },
    done: 'You feel your weight on the inside of your {trail} foot at the top, never on the outside.',
    checks: ['hips', 'turn'], area: 'hips',
  },
  {
    id: 'riseBack', view: 'both', stage: 'back', frame: 'top', weight: 0.6, most: 'P1',
    name: 'Standing up going back', title: 'You stand up in the backswing',
    signs: [{ id: 'headLift', side: 1, lead: true }],
    feeds: ['overTheTop', 'posture'], misses: ['thin', 'slice'],
    why: 'If you rise going back you must drop by exactly the same amount coming down. Few golfers can time that.',
    cue: 'Turn your chest while your forehead leans on an invisible wall.',
    drills: {
      easy: { name: 'Forehead on the wall', place: 'home', steps: ['Face a wall and rest your forehead on a folded towel against it.', 'Cross your arms and turn back and through.', 'Keep the same light touch the whole time.'], dose: '2 sets of 10 turns', done: 'You keep the same light touch on the wall for a full set of ten.', needs: 'A wall and a towel', ball: false },
      medium: { name: 'Headcover check', steps: ['Put a headcover a hand width behind your heels.', 'Take your setup and find it between your legs.', 'Swing to the top and look again. You should still see it.'], dose: '10 slow backswings, then 10 balls', done: 'You can still see the headcover at the top, 8 times out of 10.', needs: 'A headcover or towel', ball: true },
    },
    done: 'Your head stays level through ten slow backswings.',
    checks: ['turn', 'toes'], area: 'turn',
  },
  {
    id: 'dipBack', view: 'both', stage: 'back', frame: 'top', weight: 0.55, most: 'P1',
    name: 'Dipping going back', title: 'You dip down in the backswing',
    signs: [{ id: 'headLift', side: -1, lead: true }],
    feeds: ['posture'], misses: ['fat', 'thin'],
    why: 'A big drop going back has to be undone before the ball. When it is not, you hit the ground first.',
    cue: 'Turn as if your chin rests on a shelf.',
    drills: {
      easy: { name: 'Mirror line', place: 'home', steps: ['Stand in front of a mirror and put a strip of tape at eye height in your golf posture.', 'Cross your arms and turn back slowly.', 'Your eyes stay on the tape.'], dose: '2 sets of 10 turns', done: 'Your eyes stay on the tape for a full set of ten.', needs: 'A mirror and tape', ball: false },
      medium: { name: 'Tall {trail} leg', place: 'range', steps: ['Set up and cross your arms.', 'Turn back and let your {trail} knee straighten a little, without locking it.', 'Feel your {trail} pocket go back and up.', 'Hit half speed balls with the same feel.'], dose: '10 turns, then 10 balls', ball: true, avoid: ['hip'] },
    },
    done: 'Your head stays level through ten slow backswings.',
    checks: ['hips', 'turn'], area: 'hips',
  },
  {
    id: 'headDrift', view: 'face_on', stage: 'back', frame: 'top', weight: 0.45, most: 'P2',
    name: 'Head drifting back', title: 'Your head drifts away from the target',
    signs: [{ id: 'headDrift', side: 1, lead: true }],
    feeds: ['hangBack'], misses: ['fat', 'thin'],
    why: 'Some movement is normal, above all with a driver. This much moves the low point of your swing, so your strike comes and goes.',
    cue: 'Keep the head of your shadow close to the ball.',
    drills: {
      easy: { name: 'Shadow or mirror', place: 'home', steps: ['Stand with the sun behind you, or face a mirror.', 'Mark where your head is with a ball or a strip of tape.', 'Turn back and through and stay close to the mark.'], dose: '20 slow turns', done: 'Your head stays within a hand width of the mark for all 20 turns.', ball: false },
      medium: feetTogether,
    },
    done: 'Your head stays within a hand width of where it started.',
    checks: ['turn', 'hips'], area: 'turn',
  },
  {
    id: 'rushed', view: 'both', stage: 'back', frame: 'top', weight: 0.6, most: 'P1',
    // Good players take 0.7 to 0.8 seconds back, and most low ratios come from a slow way down, or from an iPhone that switched to slow
    // motion half way. Only a short backswing at real speed is a rushed one.
    when: ({ found: { events: e } }) => e.impact - e.top <= 0.36 && e.top - e.start < 0.64,
    name: 'Rushed backswing', title: 'You rush the backswing',
    signs: [{ id: 'tempo', side: -1, lead: true }],
    feeds: ['overTheTop', 'finish', 'shortTurn'], misses: ['slice', 'thin'],
    why: 'The club never settles at the top, so your arms start down before your body does.',
    cue: 'Count one, two, three going back. Start down on three.',
    drills: {
      easy: { name: 'Count it', steps: ['Take your setup.', 'Count one, two, three in your head as the club goes back.', 'Start down on three, not before. Think only of the count.'], dose: '10 without a ball, then 10 balls', ball: true },
      medium: feetTogether,
      strong: { name: 'Slow, fast, natural', place: 'range', steps: ['Tee up three balls in a row.', 'Hit the first with your slowest full swing.', 'Hit the second as fast as you can in balance.', 'Hit the third at the speed that feels natural between the two.'], dose: '3 sets of 3, after a warm up', needs: 'Driver, tees', ball: true, avoid: ['back', 'knee', 'hip', 'shoulder', 'elbow'] },
    },
    done: 'You hold your finish on 8 out of 10 balls.',
    checks: [], area: 'balance',
  },
  {
    id: 'handsInside', view: 'down_the_line', stage: 'back', frame: 'back', weight: 0.6, most: 'P1',
    name: 'Hands pulled inside', title: 'You pull your hands in behind you',
    signs: [{ id: 'handsIn', side: -1, lead: true }],
    feeds: ['armFold', 'trailArmFold', 'overTheTop', 'flyingElbow'], misses: ['slice', 'hook', 'fat'],
    why: 'The club starts low behind your body and gets stuck there. The quickest way back to the ball is out and over.',
    cue: 'Keep the grip in front of your chest until your hands pass your thigh.',
    drills: {
      easy: { name: 'Grip on the belly', steps: ['Hold a club by the shaft so that the end of the grip touches your belly.', 'Turn your chest back until your hands are at hip height.', 'The grip never leaves your belly.'], dose: '10 slow turns, then 10 balls', done: 'The grip stays on your belly for ten turns in a row.', ball: true },
      medium: { name: 'Past the headcover', place: 'range', steps: ['Put a headcover behind you, one club head inside the ball line and two feet back.', 'Start the club back without touching it.', 'Then hit half speed balls and still miss it.'], dose: '10 starts, then 10 balls', needs: 'A headcover', ball: true },
    },
    done: 'You miss the headcover on 8 out of 10 swings.',
    checks: ['turn'], area: 'turn',
  },
  {
    id: 'handsOutside', view: 'down_the_line', stage: 'back', frame: 'back', weight: 0.5, most: 'P2',
    name: 'Hands pushed out', title: 'You push your hands out away from you',
    signs: [{ id: 'handsIn', side: 1, lead: true }],
    feeds: ['tipIn', 'overTheTop', 'armsRunOn'], misses: ['slice', 'thin'],
    why: 'The arms leave without the body. The club goes up steeply, and your chest never gets the chance to turn.',
    cue: 'Let your chest move the club away, not your hands.',
    drills: {
      easy: { name: 'Glove under both arms', steps: ['Trap a glove under each upper arm.', 'Turn back until your hands are at hip height and stop.', 'Both gloves are still there and your belt has turned too.'], dose: '10 stops, then 10 half swings', needs: 'Two gloves or socks', ball: true },
    },
    done: 'You can stop at hip height with both gloves in place, ten times in a row.',
    checks: ['turn'], area: 'turn',
  },
  {
    id: 'trailKneeOut', view: 'face_on', stage: 'back', frame: 'top', weight: 0.7,
    name: '{Trail} knee sliding out', title: 'Your {trail} knee slides out past your foot',
    signs: [{ id: 'trailKneeOut', side: 1, lead: true }, { id: 'sway', side: 1 }],
    feeds: ['sway', 'hangBack', 'headDrift'], misses: ['fat', 'thin'],
    why: 'Your {trail} leg is the post you turn around. When the knee moves over the outside of the foot, the post falls over and your weight rolls out with it.',
    cue: 'Keep your weight on the inside of your {trail} shoe.',
    drills: {
      easy: { name: 'Ball under the shoe', steps: ['Put a golf ball or a folded towel under the outside of your {trail} shoe.', 'Cross your arms and turn back.', 'Your knee stays inside your foot.'], dose: '2 sets of 8 turns, then 10 balls without it', needs: 'A ball or a towel', ball: true },
      medium: { name: 'Knee and stick', place: 'range', steps: ['Push an alignment stick into the ground, touching the outside of your {trail} knee.', 'Turn back without pushing it.', 'Then hit half speed balls.'], dose: '10 turns, then 10 balls', needs: 'An alignment stick', ball: true },
    },
    done: 'You feel the inside of your {trail} foot at the top, 8 times out of 10.',
    checks: ['hips', 'balance'], area: 'hips',
  },
  {
    id: 'leadKneeIn', view: 'face_on', stage: 'back', frame: 'top', weight: 0.45, most: 'P2',
    name: '{Lead} knee diving in', title: 'Your {lead} knee dives in',
    signs: [{ id: 'leadKneeIn', side: 1, lead: true }],
    feeds: ['reverseTilt', 'lunge'], misses: ['thin', 'fat'],
    why: 'A knee that falls in far takes the hip and the shoulder down with it. You then have to climb back up to the ball.',
    cue: 'Let your {lead} knee point at the ball, not behind it.',
    drills: {
      easy: { name: 'Both feet quiet', place: 'home', steps: ['Cross your arms in front of a mirror.', 'Turn back and let the {lead} knee move only until it points at the ball.', 'Your {lead} foot stays on the ground.'], dose: '2 sets of 10', needs: 'A mirror', ball: false },
    },
    done: 'Your {lead} knee points at the ball at the top, ten times in a row.',
    checks: ['hips'], area: 'hips',
  },
  {
    id: 'tipIn', view: 'down_the_line', stage: 'back', frame: 'top', weight: 0.75,
    name: 'Tipping toward the ball', title: 'Your whole body tips toward the ball',
    signs: [{ id: 'headIn', side: 1, lead: true }, { id: 'thrustTop', side: 1 }],
    feeds: ['earlyExtension', 'posture', 'heelJump'], misses: ['thin', 'fat', 'hook'],
    why: 'By the top you are closer to the ball than when you started. There is no room left for your arms, so your body has to get out of the way.',
    cue: 'Turn your {trail} pocket back while your nose stays over your toes.',
    drills: {
      easy: { name: 'Forehead on the wall', place: 'home', steps: ['Face a wall and rest your forehead on a folded towel against it.', 'Cross your arms and turn back.', 'The pressure on the towel must not grow.'], dose: '2 sets of 10 turns', done: 'The touch stays light for a full set of ten.', needs: 'A wall and a towel', ball: false },
      medium: { name: 'Lift your toes', place: 'range', steps: ['Set up and lift your toes inside your shoes.', 'Swing to the top and check that they are still up.', 'Hit half speed balls the same way.'], dose: '10 slow backswings, then 10 balls', ball: true },
    },
    done: 'You can still lift your toes at the top, 8 times out of 10.',
    checks: ['toes', 'balance'], area: 'balance',
  },
  {
    id: 'legLocks', view: 'down_the_line', stage: 'back', frame: 'top', weight: 0.55, most: 'P2',
    name: '{Trail} leg locking straight', title: 'Your {trail} leg locks straight',
    signs: [{ id: 'trailKneeTop', side: 1, lead: true }],
    feeds: ['hipsInTop', 'riseBack', 'postureTop'], misses: ['thin', 'slice'],
    why: 'A little straighter is good, it lets your hip turn, and stiff golfers need it. A locked knee pushes your hip up and forward, and you have to bend it again before the ball.',
    cue: 'Keep a little air in your {trail} knee.',
    drills: {
      easy: { name: 'Soft knee stop', steps: ['Swing to the top and stop.', 'Your {trail} knee should still have some give.', 'If it is locked, go back only as far as it stays soft.'], dose: '10 stops, then 10 balls', ball: true },
    },
    done: 'Your {trail} knee still has some give at the top, 8 times out of 10.',
    checks: ['hips'], area: 'glutes',
  },
  {
    id: 'legSits', view: 'down_the_line', stage: 'back', frame: 'top', weight: 0.5, most: 'P1',
    name: '{Trail} leg sitting down', title: 'You sit down into your {trail} leg',
    signs: [{ id: 'trailKneeTop', side: -1, lead: true }],
    feeds: ['hipsStuck', 'dipBack', 'shortTurn'], misses: ['fat', 'thin'],
    why: 'A knee that bends more and more blocks the hip above it. The hip cannot go back, so it stays over the ball.',
    cue: 'Feel your {trail} leg get a little longer as you turn.',
    drills: {
      easy: { name: 'Pocket up and back', steps: ['Put your {trail} hand on your {trail} back pocket and cross the other arm on your chest.', 'Turn back and pull the pocket up and behind you.', 'Your knee straightens a little by itself.'], dose: '2 sets of 10, then 10 balls', ball: true },
    },
    done: 'You feel the back of your {trail} hip stretch at the top, 8 times out of 10.',
    checks: ['hips', 'squat'], area: 'hips',
  },

  // AT THE TOP
  {
    id: 'reverseTilt', view: 'face_on', stage: 'top', frame: 'top', weight: 1,
    name: 'Moving toward the target going back', title: 'You move toward the target going back',
    signs: [{ id: 'leanChange', side: -1, lead: true }, { id: 'headDrift', side: -1, lead: true }, { id: 'sway', side: -1, lead: true }],
    feeds: ['hangBack', 'overTheTop', 'finish'], misses: ['fat', 'thin', 'short'],
    why: 'Your weight goes the wrong way, so you fall back when you should move forward. It may also put more load on your lower back.',
    cue: 'If you dropped a ball from your hands at the top, it should land outside your {trail} foot.',
    drills: {
      easy: { name: 'Arms crossed turn', steps: ['Cross your arms on your chest and set up.', 'Turn back until your chest is over your {trail} thigh.', 'Stop for one second and check that your belt buckle has not moved toward the target.'], dose: '2 sets of 8, then 8 half shots', ball: true },
      medium: { name: 'Reach and turn', steps: ['Hold a club in your {trail} hand only and set up.', 'Keep your {lead} hand reaching down to the ball while you turn back.', 'Feel your upper body lean away from the target.'], dose: '8 before every 5 balls', ball: true, avoid: ['shoulder', 'elbow'] },
      strong: { name: 'Lift the {lead} foot', steps: ['Swing to the top and stop.', 'Lift your whole {lead} foot off the ground for one second. You can only do it if your weight went back.', 'Put it down and swing through.'], dose: '2 sets of 6, then 10 balls', ball: true, avoid: ['back', 'knee', 'hip'] },
    },
    done: 'At the top your chest is over your {trail} thigh and your belt buckle has not moved toward the target, 8 times out of 10. Check it on video.',
    checks: ['hips', 'turn'], area: 'turn',
  },
  {
    id: 'shortTurn', view: 'down_the_line', stage: 'top', frame: 'top', weight: 0.5, most: 'P2',
    name: 'Short body turn', title: 'Your body does not turn far enough',
    signs: [{ id: 'shoulderTurn', side: -1, lead: true }, { id: 'hipTurn', side: -1 }],
    feeds: ['armFold', 'overTheTop'], misses: ['short', 'slice'],
    why: 'When your body stops early your arms have to make up the rest. Distance goes first, then direction.',
    cue: 'Show your back to the target.',
    drills: {
      easy: { name: 'Flare and turn', steps: ['Turn both feet out about 20 degrees.', 'Cross your arms and turn back as far as you comfortably can.', 'Let your {lead} heel lift if that helps. Your {lead} shoulder moves toward your chin.'], dose: '2 sets of 10 turns, then 10 balls', ball: true },
      medium: { name: 'Club on your shoulders', steps: ['Lay a club across your chest and cross your arms over it.', 'Turn back until the {lead} end points at the ball line.', 'Then turn through until the other end does.'], dose: '2 sets of 10, then 10 balls', ball: true },
      strong: { name: 'Pause at the top', steps: ['Swing to the top and hold for two seconds.', 'Feel your back facing the target.', 'Swing through from there.'], dose: '10 balls', ball: true, avoid: ['back', 'hip', 'shoulder'] },
    },
    done: 'Your {lead} shoulder reaches your chin without your hips sliding.',
    checks: ['turn', 'hips'], area: 'turn',
  },
  {
    id: 'armFold', view: 'both', stage: 'top', frame: 'top', weight: 0.5, most: 'P1',
    name: '{Lead} arm folding at the top', title: 'Your {lead} arm folds at the top',
    signs: [{ id: 'leadArmTop', side: 1, lead: true }],
    feeds: ['throughArm'], misses: ['fat', 'thin', 'short'],
    why: 'When the arm folds, the club takes a different road down each time, so your strike changes from ball to ball. Think long, not stiff.',
    cue: 'Push the grip as far away from your head as it will go.',
    drills: {
      easy: { name: 'Stop while it is long', steps: ['Swing back slowly until your hands reach your hip. Your {lead} arm is long.', 'Go on only as far as it stays long.', 'That is your new top, even if it feels short.'], dose: '8 slow checks, then 10 balls', ball: true },
      medium: { name: 'Split hands', place: 'range', steps: ['Slide your {trail} hand one hand width down the grip.', 'Turn back and feel the stretch along your {lead} side.', 'Hit soft shots like this, then go back to your normal grip.'], dose: '5 split, 5 normal, twice', needs: 'A short iron', ball: true, avoid: ['shoulder'] },
    },
    done: 'On video your {lead} arm looks as long at the top as it does at address.',
    checks: ['turn'], area: 'turn',
  },
  {
    id: 'hipsStuck', view: 'down_the_line', stage: 'top', frame: 'top', weight: 0.85,
    name: 'Hips stuck going back', title: 'Your hips do not turn back',
    signs: [{ id: 'hipDepth', side: -1, lead: true }, { id: 'hipTurn', side: -1 }],
    feeds: ['earlyExtension', 'overTheTop', 'armsRunOn', 'armFold', 'shortTurn', 'hipsInTop'], misses: ['hook', 'thin', 'slice', 'short'],
    why: 'Your {trail} hip should move back behind you and make room. It stays where it is, so on the way down there is nowhere to go but forward.',
    cue: 'Push your {trail} back pocket toward the wall behind you.',
    drills: {
      easy: { name: 'Pocket to the wall', place: 'home', steps: ['Stand in your golf posture, one hand width in front of a wall, with your back to it.', 'Cross your arms and turn back until your {trail} pocket touches the wall.', 'Turn through until the {lead} pocket touches it.'], dose: '2 sets of 10', done: 'First one pocket touches the wall, then the other, ten times in a row.', needs: 'A wall', ball: false },
      medium: { name: 'Foot back, hip back', place: 'range', steps: ['Set up, then pull your {trail} foot back half a shoe and turn it out a little.', 'Swing back and feel that hip go behind you.', 'Hit 5 balls like this, then 5 from your normal stance.'], dose: '3 rounds', ball: true },
      strong: { name: 'Pump the pocket', place: 'range', steps: ['Swing to the top and stop.', 'Push your {trail} pocket back twice.', 'Swing down from there and let the {lead} pocket take its place.'], dose: '10 balls', ball: true, avoid: ['back', 'hip'] },
    },
    done: 'On video your {trail} hip moves back clearly by the top.',
    checks: ['hips', 'turn'], area: 'hips',
  },
  {
    id: 'hipsInTop', view: 'down_the_line', stage: 'top', frame: 'top', weight: 0.9,
    name: 'Hips already in at the top', title: 'Your hips are too close to the ball at the top',
    signs: [{ id: 'thrustTop', side: 1, lead: true }, { id: 'hipDepth', side: -1 }],
    feeds: ['earlyExtension', 'posture', 'heelJump'], misses: ['hook', 'thin', 'fat'],
    why: 'The push toward the ball does not begin on the way down. It has already happened in your backswing.',
    cue: 'Keep your backside where it is while you turn back.',
    drills: {
      easy: { name: 'Wall behind you', place: 'home', steps: ['Set up with your backside just touching a wall.', 'Cross your arms and turn back.', 'Your {trail} side presses the wall a little more, never less.'], dose: '2 sets of 10', done: 'You never lose the wall going back, ten turns in a row.', needs: 'A wall', ball: false },
      medium: { name: 'Bag behind you', place: 'range', steps: ['Set up with your golf bag or a chair just touching your backside.', 'Swing to the top and stop. You still touch it.', 'Then hit half speed balls and touch it going back.'], dose: '10 stops, then 10 balls', done: 'You still touch it at the top, 8 times out of 10.', needs: 'A golf bag or chair', ball: true },
    },
    done: 'You still touch the wall or the bag at the top, 8 times out of 10.',
    checks: ['hips', 'toes'], area: 'hips',
  },
  {
    id: 'postureTop', view: 'down_the_line', stage: 'top', frame: 'top', weight: 0.7,
    name: 'Posture lost at the top', title: 'You have already stood up at the top',
    signs: [{ id: 'bendTop', side: 1, lead: true }, { id: 'headLift', side: 1 }],
    feeds: ['posture', 'overTheTop', 'riseBack'], misses: ['thin', 'slice', 'fat'],
    why: 'Out of your bend your shoulders turn level like a merry go round. Coming down you have to find the bend again in a quarter of a second.',
    cue: 'Turn your {lead} shoulder down toward the ball.',
    drills: {
      easy: { name: 'Point at the ball line', steps: ['Hold a club across your chest and take your posture.', 'Turn back until the {lead} end points at the ball line.', 'If it points at the horizon, you stood up.'], dose: '2 sets of 10 slow turns', done: 'The club points at the ball line ten times in a row.', ball: false },
      medium: { name: 'Stop and look', place: 'range', steps: ['Swing to the top and stop for two seconds.', 'Feel the bend in your hips. It should be the same as at address.', 'Swing down from there.'], dose: '10 balls', ball: true, avoid: ['back'] },
    },
    done: 'On video your back has the same angle at the top as at address.',
    checks: ['toes', 'turn'], area: 'hinge',
  },
  {
    id: 'flyingElbow', view: 'down_the_line', stage: 'top', frame: 'top', weight: 0.4, most: 'P2',
    name: 'Flying {trail} elbow', title: 'Your {trail} elbow flies out',
    signs: [{ id: 'elbowFly', side: 1, lead: true }],
    feeds: ['overTheTop'], misses: ['slice', 'thin'],
    why: 'Great players have done it, so it is not wrong in itself. But an elbow that far away needs good timing to get back in front of you.',
    cue: 'Carry a tray on your {trail} hand at the top.',
    drills: {
      easy: { name: 'Tray at the top', steps: ['Swing back with your {trail} hand only, without a club.', 'Stop as if you carried a tray for a waiter.', 'Your elbow points at the ground. Add the other hand.'], dose: '10 times, then 10 balls', done: 'Your elbow points at the ground at the top, 8 times out of 10.', ball: true },
      medium: { name: 'Towel under the arm', place: 'range', steps: ['Trap a small towel under your {trail} arm.', 'Make three quarter swings and keep it there until the ball is gone.'], dose: '2 sets of 8 balls', needs: 'A small towel', ball: true },
    },
    done: 'The towel stays until impact on 8 out of 10 swings.',
    checks: ['turn'], area: 'turn',
  },
  {
    id: 'trailArmFold', view: 'face_on', stage: 'top', frame: 'top', weight: 0.5, most: 'P1',
    name: 'Swing gets narrow', title: 'Your {trail} arm folds up at the top',
    signs: [{ id: 'trailArmTop', side: 1, lead: true }, { id: 'leadArmTop', side: 1 }],
    feeds: ['armFold', 'armsFirst', 'throughArm'], misses: ['fat', 'thin', 'short'],
    why: 'The {trail} arm sets the width of your swing. Once it folds past a right angle, the hands land on your shoulder and have to be thrown back out.',
    cue: 'Keep your hands as far from your {trail} shoulder as you can.',
    drills: {
      easy: { name: 'Push the hands away', steps: ['Swing back slowly with your {trail} arm as long as possible.', 'Stop when your chest stops.', 'Push your hands away from your {trail} shoulder and hold for two seconds.'], dose: '10 slow backswings, then 10 balls', ball: true },
    },
    done: 'On video your {trail} elbow is no more than a right angle at the top.',
    checks: ['turn'], area: 'turn',
  },
  {
    id: 'armsRunOn', view: 'face_on', stage: 'top', frame: 'top', weight: 0.5, most: 'P1',
    name: 'Arms run on', title: 'Your arms keep going after your body stops',
    signs: [{ id: 'armTop', side: 1, lead: true }, { id: 'leadArmTop', side: 1 }, { id: 'leanChange', side: -1 }],
    feeds: ['armFold', 'reverseTilt', 'armsFirst'], misses: ['fat', 'thin', 'slice'],
    why: 'The length of a backswing should come from the turn. The extra length from your arms makes no speed and has to be brought back in time.',
    cue: 'When your chest stops, your hands stop.',
    drills: {
      easy: { name: 'Stop with the chest', steps: ['Turn back slowly.', 'Stop your hands the moment your chest stops.', 'It feels like a half swing. Look at the video: it is not.'], dose: '10 stops, then 10 balls', ball: true },
      medium: { name: 'Nine to three', place: 'range', steps: ['Swing back until your {lead} arm is level with the ground.', 'Swing through until your {trail} arm is.', 'Hit balls with this length at full rhythm.'], dose: '15 balls', needs: 'A mid iron', ball: true },
    },
    done: 'Eight out of ten shorter swings strike the ball as well as your long one.',
    checks: ['turn', 'hips'], area: 'turn',
  },

  // COMING DOWN
  {
    id: 'armsFirst', view: 'face_on', stage: 'down', frame: 'down', weight: 0.8, most: 'P1',
    name: 'Arms start down first', title: 'Your arms start down before your hips',
    signs: [{ id: 'hipStart', side: 1, lead: true }, { id: 'shift', side: -1 }],
    feeds: ['hangBack', 'throughArm', 'finish'], misses: ['slice', 'fat', 'thin', 'short'],
    why: 'Good players are already on their way to the target while the club is still going back. You wait, so your arms have to do the work alone.',
    cue: 'Step on your {lead} foot before your hands come down.',
    drills: {
      medium: { name: 'Step swing', steps: ['Start with your feet together.', 'Swing back, and step toward the target with your {lead} foot before the club has stopped.', 'Let the step bring the arms down.'], dose: '10 without a ball, then 10 balls', needs: 'A mid iron and some space', ball: true, avoid: ['knee', 'hip'] },
      easy: { name: 'Press, then swing', steps: ['Swing to the top and stop.', 'Press your {lead} foot down. Nothing else moves.', 'Now swing down.'], dose: '10 balls with the stop, 10 without', ball: true },
    },
    done: 'You feel the weight on your {lead} foot before your hands move, 8 times out of 10.',
    checks: ['balance', 'hips'], area: 'glutes',
  },
  {
    id: 'heelJump', view: 'down_the_line', stage: 'down', frame: 'impact', weight: 0.7,
    name: '{Trail} heel jumping up', title: 'Your {trail} heel jumps up too early',
    signs: [{ id: 'heelUp', side: 1, lead: true }, { id: 'thrust', side: 1 }],
    feeds: ['earlyExtension', 'posture'], misses: ['hook', 'thin'],
    why: 'You push off your toes. That push goes up and toward the ball, not toward the target.',
    cue: 'Roll onto the inside of your {trail} shoe, heel low, until the ball is gone.',
    drills: {
      easy: { name: 'Heel down half swings', place: 'range', steps: ['Make half swings with your {trail} heel on the ground until after the ball.', 'Let the ankle roll in, not up.', 'Then let the heel come up only after the ball.'], dose: '15 balls', needs: 'A short iron', ball: true },
      medium: { name: 'Trap the club', steps: ['Lay a club on the ground under your {trail} heel.', 'Swing slowly and keep it trapped until the ball would be gone.', 'Hit half speed balls from the same feel.'], dose: '10 slow swings, then 10 balls', needs: 'A second club', ball: true, avoid: ['knee'] },
    },
    done: 'Your {trail} heel is still low when the ball leaves, on 8 out of 10 swings.',
    checks: ['squat', 'bridge'], area: 'ankles',
  },
  {
    id: 'overTheTop', view: 'down_the_line', stage: 'down', frame: 'impact', weight: 0.8, needsMiss: 'slice',
    name: 'Hands moving out coming down', title: 'Your hands move out toward the ball',
    signs: [{ id: 'handsOut', side: 1, lead: true }],
    feeds: ['throughArm'], misses: ['slice'],
    why: 'When your shoulders start the downswing, your hands go out and the club cuts across the ball. That gives a slice, or a pull to the {lead}. The camera cannot see the club, so trust this only if the ball agrees.',
    cue: 'Swing the club out toward a spot a little {trail} of the target.',
    drills: {
      easy: { name: 'Miss the box', place: 'range', steps: ['Put an empty box or headcover just outside the ball and a little behind it.', 'Swing slowly and hit the ball without touching the box.', 'Add speed only when you miss it every time.'], dose: '3 sets of 5 balls', done: 'You miss the box on 8 out of 10 balls at normal speed.', needs: 'An empty box or headcover', ball: true },
      medium: { name: '{Trail} foot back', steps: ['Set up, then pull your {trail} foot back until its toes are level with your {lead} heel.', 'Swing slowly and keep your back to the target a little longer.', 'Let the club swing out toward the target.'], dose: '10 slow swings, then 10 balls', done: '8 out of 10 balls start at the target or a little to the {trail} of it.', ball: true },
      strong: { name: 'Step into it', place: 'range', steps: ['Start with your feet together.', 'Swing back. Just before the top, step toward the target with your {lead} foot.', 'Let that step pull the club down.'], dose: '5 without a ball, then 10 balls', needs: 'A mid iron and some space', ball: true, avoid: ['knee', 'hip'] },
    },
    done: 'You step first and swing second on 8 out of 10 balls.',
    checks: ['turn', 'hips'], area: 'turn',
  },
  {
    id: 'earlyExtension', view: 'down_the_line', stage: 'down', frame: 'impact', weight: 1, backed: true,
    name: 'Hips pushing toward the ball', title: 'Your hips push toward the ball',
    signs: [{ id: 'thrust', side: 1, lead: true }, { id: 'bendLoss', side: 1 }, { id: 'headRise', side: 1 }],
    feeds: ['posture'], misses: ['hook', 'thin', 'fat', 'slice'],
    why: 'Your hips take the space your arms need, so you stand up and save the shot with your hands. Misses go both ways and strikes drift to the heel.',
    cue: 'Keep your back pockets against an imaginary chair until the ball is gone.',
    drills: {
      easy: { name: 'Stay on the chair', steps: ['Set up with a chair or golf bag just touching your backside.', 'Swing slowly. Going back, your {trail} side stays on it. Coming down, your {lead} side takes over.', 'You should still touch it after the ball.'], dose: '10 without a ball, then 10 half speed balls', done: 'You still touch the chair after the ball on 8 out of 10 swings.', needs: 'A chair or golf bag', ball: true },
      medium: { name: 'Stick behind the {lead} hip', place: 'range', steps: ['Push an alignment stick into the ground just behind your {lead} hip.', 'Make a backswing. The stick loses contact.', 'Start down by turning that hip back onto the stick.'], dose: '2 sets of 8 slow swings, then 10 balls', done: 'Your {lead} hip is back on the stick before the ball on 8 out of 10 swings.', needs: 'An alignment stick', ball: true },
      strong: { name: 'Wall turn with speed', place: 'home', steps: ['Stand with your backside against a wall and cross your arms.', 'Turn back on your {trail} side, then turn through hard onto your {lead} side.', 'Never let both sides leave the wall.'], dose: '2 sets of 10', done: 'One side always touches the wall, ten turns in a row.', needs: 'A wall', ball: false, avoid: ['back', 'knee', 'hip'] },
    },
    done: 'You can stop just after impact with your back pockets still behind you.',
    checks: ['toes', 'squat', 'bridge'], area: 'hinge',
  },
  {
    id: 'posture', view: 'down_the_line', stage: 'down', frame: 'impact', weight: 0.85, backed: true,
    name: 'Standing up through the ball', title: 'You stand up through the ball',
    signs: [{ id: 'bendLoss', side: 1, lead: true }, { id: 'headRise', side: 1, lead: true }],
    feeds: [], misses: ['thin', 'slice', 'hook'],
    why: 'The club rises with your body, so you catch the ball thin or miss to both sides.',
    cue: 'Let your {trail} shoulder brush under your chin as you turn through.',
    drills: {
      easy: { name: 'Keep the tilt', steps: ['Hold a club across your chest and take your posture.', 'Turn back until the end of the club points at the ball line, the line from the ball to the target.', 'Turn through until the other end does. If it points at the horizon, you stood up.'], dose: '2 sets of 10 slow turns', done: 'Both ends of the club point at the ball line, ten turns in a row.', ball: false },
      medium: { name: 'Five tees', place: 'range', steps: ['Push five tees into the grass in a row, almost flush.', 'Clip one after the other with an iron and stay down.', 'Then put a ball on that spot and make the same swing.'], dose: '3 rows of tees, then 10 balls', done: 'You clip four of the five tees in a row.', needs: '5 tees', ball: true, avoid: ['elbow'] },
    },
    done: 'You can stop just after impact with your chest still pointing down.',
    checks: ['squat', 'toes', 'bridge'], area: 'glutes',
  },
  {
    id: 'hangBack', view: 'face_on', stage: 'down', frame: 'impact', weight: 0.9,
    name: 'Hanging back', title: 'You hang back when you hit the ball',
    signs: [{ id: 'shift', side: -1, lead: true }, { id: 'headBehind', side: 1, lead: true }, { id: 'finishOver', side: 1 }],
    feeds: ['throughArm', 'finish'], misses: ['fat', 'thin', 'short'],
    why: 'Your hips or your chest stay behind the ball, so the club reaches the ground too early or comes up into the ball. You hit the ground first or lift the ball weakly into the air.',
    cue: 'Finish with your chest over your {lead} foot.',
    drills: {
      easy: { name: 'Front foot shots', place: 'range', steps: ['Set up with most of your weight on your {lead} foot and your {trail} heel off the ground.', 'Make a short backswing and keep the weight there.', 'Hit small pitch shots and finish on that foot.'], dose: '2 sets of 10', needs: 'A short iron', ball: true },
      medium: { name: 'Step into it', place: 'range', steps: ['Start with your feet together.', 'Swing back. Just before the top, step toward the target with your {lead} foot.', 'Swing through and finish on that foot.'], dose: '10 without a ball, then 10 balls', needs: 'A mid iron and some space', ball: true, avoid: ['knee', 'hip'] },
      strong: { ...stepThrough, done: 'You walk out of 8 out of 10 shots in balance.' },
    },
    done: 'You can lift your {trail} foot at the finish on 8 out of 10 swings.',
    checks: ['balance', 'bridge'], area: 'balance',
  },
  {
    id: 'lunge', view: 'face_on', stage: 'down', frame: 'impact', weight: 0.75,
    name: 'Sliding toward the target', title: 'You slide toward the target instead of turning',
    signs: [{ id: 'headBehind', side: -1, lead: true }, { id: 'shift', side: 1, lead: true }],
    feeds: [], misses: ['thin', 'slice', 'fat'],
    why: 'Moving toward the target is good, sliding past the ball is not. Your arms are left behind and the club arrives late and open.',
    cue: 'Turn your {lead} back pocket toward the wall behind you.',
    drills: {
      easy: { name: 'Turn at the door frame', place: 'home', steps: ['Stand with your {lead} hip a hand width from a door frame or wall.', 'Cross your arms, turn back, then start down slowly.', 'Your hip touches the frame, then turns away from it. Do not press into it.'], dose: '2 sets of 10', done: 'Your hip touches the frame and turns away without pushing, ten times in a row.', needs: 'A door frame or wall', ball: false },
      medium: { name: 'Turn past the stick', place: 'range', steps: ['Push an alignment stick into the ground just outside your {lead} heel.', 'Swing at half speed and turn past it without knocking it.', 'Add speed when you miss it every time.'], dose: '5 without a ball, then 15 balls', done: 'You miss the stick on 8 out of 10 balls.', needs: 'An alignment stick', ball: true },
      strong: feetTogether,
    },
    done: 'You can stop at impact with your head behind the ball.',
    checks: ['bridge', 'hips'], area: 'glutes',
  },

  // IMPACT AND FINISH
  {
    id: 'tipBack', view: 'face_on', stage: 'impact', frame: 'impact', weight: 0.7,
    name: 'Leaning back at impact', title: 'You lean back when you hit the ball',
    signs: [{ id: 'hitLean', side: 1, lead: true }, { id: 'headBehind', side: 1 }],
    feeds: ['throughArm', 'leanFinish', 'finish'], misses: ['fat', 'thin', 'hook', 'short'],
    why: 'Some lean away from the target is right. This much puts the bottom of your swing behind the ball.',
    cue: 'Cover the ball with your chest.',
    drills: {
      easy: { name: 'Ball back punch', place: 'range', steps: ['Play the ball a little further back and take a short iron.', 'Hit low punch shots with your chest over the ball.', 'Finish short, chest over your {lead} foot.'], dose: '15 balls', needs: 'A short iron', ball: true },
      medium: { ...stepThrough, done: 'You walk out of 8 out of 10 shots in balance.' },
    },
    done: 'You hit the grass in front of the ball on 8 out of 10 swings.',
    checks: ['balance', 'bridge'], area: 'core',
  },
  {
    id: 'onTop', view: 'face_on', stage: 'impact', frame: 'impact', weight: 0.7,
    name: 'Chest over the ball', title: 'Your chest gets ahead of the ball',
    signs: [{ id: 'hitLean', side: -1, lead: true }, { id: 'headBehind', side: -1 }],
    feeds: ['throughArm'], misses: ['slice', 'thin'],
    why: 'Your hips should lead and your chest should stay a little behind. When the chest wins, the club comes down steeply and across the ball.',
    cue: 'Hips go, head stays.',
    drills: {
      easy: { name: 'Hips go, head stays', place: 'home', steps: ['Stand with your {lead} hip a hand width from a wall and your arms crossed.', 'Turn back, then bump the hip into the wall.', 'Your head stays where it was.'], dose: '2 sets of 10', done: 'Your hip arrives at the wall before your shoulder, ten times in a row.', needs: 'A wall', ball: false },
      medium: { name: 'High tee', place: 'range', steps: ['Tee a ball high and take a mid iron.', 'Sweep it off the tee without touching the tee.', 'You can only do that with your chest behind the ball.'], dose: '15 balls', needs: 'A mid iron, tees', ball: true },
    },
    done: 'At impact your belt is nearer the target than your chin. Check it on video.',
    checks: ['bridge', 'hips'], area: 'glutes',
  },
  {
    id: 'legSlide', view: 'face_on', stage: 'impact', frame: 'impact', weight: 0.65, most: 'P1',
    name: '{Lead} knee sliding past the foot', title: 'Your {lead} knee slides past your foot',
    signs: [{ id: 'leadKneeOut', side: 1, lead: true }, { id: 'shift', side: 1 }],
    feeds: ['lunge', 'throughArm'], misses: ['thin', 'slice', 'short'],
    why: 'Your {lead} leg should stop you like a post, so the speed goes into the club. Here it bends away and the speed leaks out.',
    cue: 'Push the ground away with your {lead} leg.',
    drills: {
      easy: { name: 'Stand up on it', steps: ['Swing slowly to impact and stop.', 'Straighten your {lead} leg and feel your {lead} pocket go back.', 'Swing on from there.'], dose: '10 stops, then 10 balls', done: 'You can stop at impact with a long {lead} leg, 8 times out of 10.', ball: true },
      medium: { name: 'Turn past the stick', place: 'range', steps: ['Push an alignment stick into the ground just outside your {lead} knee.', 'Swing at half speed and turn past it.', 'Add speed when you miss it every time.'], dose: '5 without a ball, then 15 balls', needs: 'An alignment stick', ball: true },
    },
    done: 'You miss the stick on 8 out of 10 balls.',
    checks: ['balance', 'hips'], area: 'glutes',
  },
  {
    id: 'throughArm', view: 'face_on', stage: 'impact', frame: 'through', weight: 0.55, most: 'P1',
    name: '{Lead} arm folding after impact', title: 'Your {lead} arm folds right after the ball',
    signs: [{ id: 'throughArm', side: 1, lead: true }],
    feeds: [], misses: ['slice', 'short'],
    why: 'This is usually a rescue: the arm folds because your body stopped turning. The strike gets weak and the ball floats.',
    cue: 'Reach the club out to shake hands with the target.',
    drills: {
      easy: { name: 'Glove under the arm', steps: ['Trap a glove under your {lead} arm.', 'Make half swings and keep turning your chest.', 'The glove stays until your short finish.'], dose: '3 sets of 8 half swings', done: 'The glove stays in place on 8 out of 10 half swings.', needs: 'A glove', ball: true },
      medium: { name: 'Push it away', steps: ['Rest the club on the ground just behind the ball. No backswing.', 'Turn your chest and drag the club through.', 'Finish with both arms long and the club pointing at the target.'], dose: '10 pushes, then 10 half shots', done: 'Both arms are long at the end of ten pushes in a row.', ball: true, avoid: ['elbow'] },
      strong: { name: 'Long arm punch', place: 'range', steps: ['Swing back until your hands reach hip height.', 'Hit a punch shot and stop with both arms long.', 'Hold it until the ball stops rolling.'], dose: '15 balls', done: 'You can freeze with both arms long after 8 out of 10 punch shots.', needs: 'A mid iron', ball: true, avoid: ['shoulder', 'elbow'] },
    },
    done: 'You can freeze just after the ball with both arms long.',
    checks: ['turn', 'hips'], area: 'turn',
  },
  {
    id: 'finish', view: 'face_on', stage: 'finish', frame: 'finish', weight: 0.5, most: 'P1',
    name: 'Finish on the back foot', title: 'You do not finish on your {lead} foot',
    signs: [{ id: 'finishOver', side: 1, lead: true }],
    feeds: [], misses: ['fat', 'thin'],
    why: 'The finish is a report card. If you cannot stand on your {lead} foot, your weight never got there.',
    cue: 'Pose for a photo until the ball lands.',
    drills: {
      easy: { name: 'Hold the pose', place: 'range', steps: ['Hit a shot and freeze.', 'Your belt buckle faces the target and only the toes of your {trail} foot touch the ground.', 'Count to three without a step.'], dose: 'Every ball', ball: true },
      medium: { name: '{Trail} foot up', place: 'range', steps: ['Hit an easy shot at half effort.', 'After the ball goes, lift your {trail} foot off the ground.', 'Stand on your {lead} leg for three seconds.'], dose: '10 balls', needs: 'A short iron', ball: true, avoid: ['knee', 'hip'] },
      strong: { ...stepThrough, done: 'You walk out of 8 out of 10 shots in balance.' },
    },
    done: 'You hold the pose for three seconds on 8 out of 10 balls.',
    checks: ['balance'], area: 'balance',
  },
  {
    id: 'shortFinish', view: 'face_on', stage: 'finish', frame: 'finish', weight: 0.45, most: 'P1',
    name: 'Chest stops early', title: 'Your chest stops before the target',
    signs: [{ id: 'finishTurn', side: 1, lead: true }],
    feeds: [], misses: ['slice', 'short', 'hook'],
    why: 'A body that stops at the ball leaves the arms to slow down alone. Speed and direction go with it.',
    cue: 'Show the logo on your shirt to the target.',
    drills: {
      easy: { name: 'Shirt to the target', place: 'range', steps: ['Hit an easy shot and keep turning until your chest faces the target.', 'Let your head come up with your chest.', 'Hold it until the ball lands.'], dose: '15 balls', ball: true },
      medium: { ...stepThrough, done: 'You walk out of 8 out of 10 shots in balance.' },
    },
    done: 'Your chest faces the target at the end of 8 out of 10 swings.',
    checks: ['turn', 'hips'], area: 'turn',
  },
  {
    id: 'leanFinish', view: 'face_on', stage: 'finish', frame: 'finish', weight: 0.5, most: 'P1',
    name: 'Arched back at the finish', title: 'You finish leaning back',
    signs: [{ id: 'finishLean', side: 1, lead: true }],
    feeds: [], misses: ['fat', 'thin'],
    why: 'Your hips are at the target and your chest stayed behind. It costs you the strike, and it may put more load on your lower back.',
    cue: 'Finish tall, shoulders over your {lead} hip.',
    drills: {
      easy: { name: 'Finish tall', steps: ['Swing at half speed and stand up straight at the end.', 'Ears, shoulders and hips are over your {lead} foot.', 'Hold it for three seconds.'], dose: '10 without a ball, then 10 balls', ball: true },
    },
    done: 'You can stand on your {lead} foot alone at the end of 8 out of 10 swings.',
    checks: ['balance', 'bridge'], area: 'core',
  },
];

export const faultById = (id) => FAULTS.find((f) => f.id === id);
export const stageOf = (fault) => STAGES.indexOf(fault.stage);

/**
 * The drill for this body level. Steps down past anything a sore spot rules out. With a
 * place it looks for one that can be done there, and gives null when there is none.
 */
export function drillFor(fault, level, sore, place) {
  const safe = (l) => fault.drills[l] && !ruledOut(fault.drills[l].avoid, sore);
  const order = { easy: ['easy'], medium: ['medium', 'easy'], strong: ['strong', 'medium', 'easy'] }[level];
  // The medium drill is fine for anyone when the easy one does not work in this place.
  const id = place ? [...order, 'medium'].find((l) => safe(l) && (fault.drills[l].place ?? place) === place) : order.find(safe) ?? 'easy';
  return id ? { level: id, ...fault.drills[id] } : null;
}
