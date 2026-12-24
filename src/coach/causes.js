// Why it happens. Everybody can say "early extension". What helps is the reason, and the reason
// lies earlier: in the setup, in the backswing or in the body. The fault itself is mostly the
// rescue that follows from it.
//
//   ROOTS   the reasons. `name` says it in one line. `test` lets the golfer find out alone, for
//           what a phone cannot see. `fix` is the fault whose drills go to this root, left out when
//           the drills of the fault itself already do. `show` is how the goose swings with it
//           (settings of sim/golfer.js) and `at` the moment where it can be seen.
//   CAUSES  for every fault its roots, the most common first:
//           [root, proof, what goes wrong first, what that forces, what you then see]
//           `proof` are the numbers of the same swing that give the root away: { metric: [from, to] },
//           one of them is enough. null when one phone from this angle cannot tell.
//           A last entry `own` keeps the drills of the fault, when those of the root would make it worse.
//
// Where it comes from and how sure teachers are: docs/causes.md.
// {lead} and {trail} become left or right for this golfer.

import { CHECKS, ruledOut } from './body.js';
import { faultById } from './faults.js';
import { METRICS, bandOf, strayOf } from './metrics.js';
import { mustRest } from './triage.js';

const up = (n) => [n, Infinity], down = (n) => [-Infinity, n];

export const ROOTS = {
  // setup
  tooFar: { name: 'You stand too far from the ball', fix: 'reach', show: { reach: 0.2 }, at: 'address', test: 'Set up and let go with your {trail} hand. If it hangs closer to your legs than the grip, you stand too far away.' },
  tooClose: { name: 'You stand too close to the ball', fix: 'crowded', show: { bend: 28 }, at: 'address', test: 'Set up and put your {trail} hand between the end of the grip and your thigh. If it does not fit, you stand too close.' },
  feetStraight: { name: 'Your feet point straight ahead', fix: 'hipsStuck', show: { hipTurn: 12 }, at: 'address', avoid: ['hip'], test: 'Turn both feet out by a hand width and turn back again. If you get much further, your feet were the brake.' },
  noBow: { name: 'You bend your knees, not your hips', fix: 'tooUpright', show: { knee: 40 }, at: 'address', test: 'Hold a club along your back so that it touches head, upper back and tailbone. If you lose one of the three when you take your posture, the bow does not come from your hips.' },
  tall: { name: 'You hardly bow from your hips', fix: 'tooUpright', show: { bend: 20, topBend: 20 }, at: 'address', test: 'Hold a club along your back so that it touches head, upper back and tailbone, and bow until the other club reaches the ground. If your posture feels much deeper than usual, you were standing too tall.' },
  heels: { name: 'You start back on your heels', fix: 'weightHeels', show: { toes: -0.08, knee: 34 }, at: 'address', test: 'Set up and lift both heels a little. If you have to lean forward first, you were sitting back.' },
  toes: { name: 'You start on your toes', fix: 'weightToes', show: { toes: 0.08 }, at: 'address', test: 'Set up and wiggle your toes inside your shoes. If you cannot, your weight is too far forward.' },
  wide: { name: 'Your stance is too wide', fix: 'wideStance', show: { stance: 2.2 }, at: 'address', test: 'Set up and look down. If the insides of your heels stand outside your shoulders, it is too wide for an iron.' },
  leanIn: { name: 'You lean toward the target from the start', fix: 'setupTilt', show: { addressTilt: -3 }, at: 'address', test: 'Set up in front of a mirror. Your {trail} shoulder should be a little lower than the {lead} one.' },
  strength: { name: 'It feels strong and safe', show: { stance: 2.1 }, at: 'address', test: 'Hit five balls from the width that feels strong and five from one shoe narrower. Keep what strikes better.' },
  oneSetup: { name: 'You use one setup for every club', show: { stance: 0.95 }, at: 'address', test: 'Set up with a wedge, then with a driver, and look at your feet. The driver needs about two shoe widths more.' },
  levelShoulders: { name: 'You keep your shoulders level', show: { addressTilt: -8 }, at: 'address', test: 'Your {trail} hand sits lower on the grip, so that shoulder has to be lower too. Check it in a mirror.' },
  stiffLegs: { avoid: ['back', 'knee', 'hip'], name: 'You bow but never unlock your knees', show: { knee: 3 }, at: 'address', test: 'Take a small hop and land. The bend you land in is the one you need.' },
  chinDown: { name: 'You keep your head down too hard', show: { bend: 46 }, at: 'address', test: 'Put your fist between chin and chest at address. If it does not fit, your chin is in the way of your shoulder.' },
  shortClub: { name: 'Your clubs may be too short', show: { bend: 50 }, at: 'address', test: 'Borrow a 7 iron that is a finger width longer. If you stand taller at once, ask a club fitter.' },

  // going back
  hipsStuck: { avoid: ['back', 'hip'], name: 'Your hips never turned back', fix: 'hipsStuck', show: { hipTurn: 8, shoulderTurn: 72 }, at: 'top', test: 'Take your posture with your backside touching a wall, arms crossed, and turn back. If your {trail} pocket does not press harder into the wall, your hips are not turning.' },
  hipsAround: { avoid: ['back', 'hip'], name: 'Your hips swing toward the ball going back', fix: 'hipsInTop', show: { thrustTop: 0.08 }, at: 'top', test: 'Take your posture with your backside touching a wall and turn back. If you leave the wall, your hips swing out instead of turning on the spot.' },
  holdHips: { avoid: ['hip', 'back'], name: 'You hold your hips still on purpose', fix: 'hipsStuck', show: { hipTurn: 10, shoulderTurn: 66 }, at: 'top', test: 'Turn back once with quiet hips and once letting your belt turn as far as it wants. If the second goes much further, you were holding.' },
  stiffTrailHip: { avoid: ['hip', 'knee'], name: 'Your {trail} hip is stiff', check: 'hips', fix: 'hipsStuck', show: { hipTurn: 10, sway: 0.05 }, at: 'top', test: 'Sit on a chair, knees at a right angle, a fist between them. Keep the thigh still and swing your {trail} foot out. If it goes much less far than the other one, that hip is stiff.' },
  rock: { name: 'Your weight rocks onto your toes', fix: 'tipIn', show: { tipIn: 0.09, thrustTop: 0.05 }, at: 'top', test: 'Lift your toes inside your shoes and swing to the top. If they come down, your weight went forward.' },
  slideBack: { name: 'Your hips slide instead of turning', fix: 'sway', show: { sway: 0.13 }, at: 'top', test: 'Stand with your {trail} hip a hand width from a wall, arms crossed, and turn back. If you bump the wall, you slide.' },
  pushToLoad: { name: 'You shift sideways to load up', fix: 'sway', show: { sway: 0.13 }, at: 'top', test: 'Ask yourself what you think of going back. If it is "get my weight over there", think of turning instead and film it again.' },
  outsideFoot: { avoid: ['knee'], name: 'Your weight rolls to the outside of your foot', fix: 'trailKneeOut', show: { sway: 0.08, trailKneeOut: 0.2 }, at: 'top', test: 'Swing to the top and stop. If you can lift your {trail} big toe, your weight is on the wrong edge.' },
  kneeHeld: { avoid: ['hip', 'back'], name: 'You keep your {trail} knee fully bent', fix: 'legSits', show: { knee: 40, hipTurn: 14 }, at: 'top', test: 'Turn back twice: once with the knee held, once letting it get a little longer. The second one should turn much further.' },
  armsAlone: { name: 'Your arms start the swing alone', fix: 'handsOutside', show: { shoulderTurn: 62 }, at: 'back', test: 'Trap a glove under each arm and swing back to hip height. If one falls out, your arms left without your chest.' },
  pullIn: { name: 'You pull the club in behind you', fix: 'handsInside', show: { handsIn: 0.16 }, at: 'back', test: 'Swing back to hip height and stop. If your hands are behind your toes, you pulled them in.' },
  bodyEarly: { name: 'Your body stops, your arms go on', fix: 'armsRunOn', show: { shoulderTurn: 58, hipTurn: 24, armsHigh: 1 }, at: 'top', test: 'Swing back slowly and stop when your chest stops. If your usual top is much further, the rest comes from your arms.' },
  longSwing: { name: 'You want more swing than you can turn', fix: 'armsRunOn', show: { armsHigh: 1.2, topElbow: 60 }, at: 'top', test: 'Hit ten balls with a swing that feels like half. If they fly as far, the rest was only in the way.' },
  trailFold: { name: 'Your {trail} arm folds shut first', fix: 'trailArmFold', show: { topElbow: 96 }, at: 'top', test: 'Hold the club in your {trail} hand only and swing to the top. If your hand lands near your shoulder, that arm folds too much.' },
  levelTurn: { name: 'Your shoulders turn level, not down', fix: 'postureTop', show: { topBend: 14 }, at: 'top', test: 'Hold a club across your chest in your posture and turn back. If it points at the horizon and not at the ball line, you turn level.' },
  leanLead: { avoid: ['back', 'knee', 'hip'], name: 'You lean onto your {lead} foot going back', fix: 'reverseTilt', show: { topTilt: -9 }, at: 'top', test: 'Swing to the top, stop and lift your {lead} foot. If you cannot, your weight is on the wrong side.' },
  stiffBack: { avoid: ['back'], name: 'Your upper back does not turn far', check: 'turn', fix: 'shortTurn', show: { shoulderTurn: 56 }, at: 'top', test: 'Sit on a chair, knees together, a club across your chest. If you cannot turn it halfway to sideways, your upper back is the limit.' },
  tension: { name: 'You squeeze the club to hit hard', show: { back: 0.5, topReach: 0.75 }, at: 'top', test: 'Hold the club as if it were a small bird. If your rhythm changes at once, it was tension.' },
  palmGrip: { name: 'The club lies in your palm', show: { topElbow: 60 }, at: 'top', test: 'Hold the club with your {lead} hand only. If you cannot hinge it straight up with your thumb, it lies too deep in your palm.' },
  tightShoulder: { avoid: ['shoulder'], name: 'Your {trail} shoulder does not turn back', show: { elbowFly: 1 }, at: 'top', test: 'Lift your {trail} elbow to shoulder height, forearm level, and turn the hand up. If your forearm stops before your back does, the shoulder is the limit.' },

  // coming down
  lateWeight: { avoid: ['knee', 'hip'], name: 'You are still moving back at the top', fix: 'armsFirst', show: { sway: 0.1, hipLate: 1 }, at: 'top', test: 'Swing back and step toward the target before the club has stopped. If that feels impossible, you are used to waiting.' },
  armsLead: { name: 'Your arms start down before your hips', fix: 'armsFirst', show: { hipLate: 1 }, at: 'down', test: 'Swing to the top, stop, press your {lead} foot down, then swing. If that feels brand new, your arms usually go first.' },
  shouldersLead: { name: 'You hit at the ball with your shoulders', fix: 'overTheTop', show: { overTheTop: 0.2 }, at: 'down', test: 'Hit a few balls with your {trail} foot pulled back. If they fly much straighter, your shoulders were going first.' },
  steepArms: { name: 'Your arms come down too steeply', fix: 'overTheTop', show: { overTheTop: 0.18 }, at: 'down', test: 'Put a headcover just outside the ball. If you hit it on the way down, your hands come from outside.' },
  toePush: { avoid: ['knee'], name: 'You push off the toes of your {trail} foot', fix: 'heelJump', show: { heelUp: 0.05, thrust: 0.05 }, at: 'impact', test: 'Make slow swings with your {trail} heel on the ground until after the ball. If you cannot, you push off your toes.' },
  longWayHome: { name: 'You slid back and have to race home', fix: 'sway', show: { sway: 0.14 }, at: 'top', test: 'Stand with your {trail} hip next to a wall and turn back. If you bump it, that is the way you have to make up.' },
  stiffLeadHip: { name: 'Your {lead} hip does not turn', check: 'hips', show: { shift: 0.2, hipOpen: 14 }, at: 'impact', test: 'Turn your {lead} foot out a hand width and swing. If you turn through more easily, that hip was the brake.' },
  weakLead: { avoid: ['knee', 'hip'], name: 'Your {lead} leg cannot carry you', check: 'balance', show: { shift: 0, finishShift: 0.05 }, at: 'finish', test: 'Stand on your {lead} leg for ten seconds. If it shakes, your body has a good reason not to trust it.' },
  castOut: { name: 'Your arms straighten too early', fix: 'armsFirst', show: { hipLate: 1, impactElbow: 2 }, at: 'down', test: 'Swing to the top and pull the grip down toward your {trail} pocket in slow motion. If the club head gets there first, you throw it.' },
  giveUpBend: { avoid: ['back', 'knee', 'hip', 'shoulder'], name: 'Your body cannot hold the bend', check: 'toes', show: { topBend: 26, impactBend: 18 }, at: 'top', test: 'Touch your toes with straight knees, then squat with your arms overhead. If one of them fails, your body gives up the bend under speed.' },

  overBump: { name: 'You bump your hips too hard', show: { shift: 0.2 }, at: 'down', test: 'Think only of turning your {lead} pocket back, not of moving to the target. If the slide goes away, the bump was too much.' },
  steer: { name: 'You try to bring a slice back', show: { overTheTop: 0.2 }, at: 'down', test: 'Look at your last ten shots. If most of them curve away, you may be swinging across to stop it. Check your grip and club face with a teacher or a friend first.' },
  stayedBack: { name: 'Your weight stays on your {trail} foot too long', fix: 'armsFirst', show: { hipLate: 1 }, at: 'down', test: 'Film the same swing from the front. If your hips are not clearly nearer the target at impact than at address, this is it.' },

  // the ball and after
  hipsIn: { name: 'Your hips take the room your arms need', fix: 'earlyExtension', show: { thrust: 0.1 }, at: 'impact', test: 'Swing slowly with a chair touching your backside. If you lose the chair before the ball, it is your hips.' },
  bodyStops: { name: 'Your body stops turning at the ball', fix: 'shortFinish', show: { finishTurn: 40, hipOpen: 16, chestOpen: 6 }, at: 'impact', test: 'Hit an easy shot and look where your shirt points at the end. If it is not the target, your body stopped.' },
  liftBall: { name: 'You try to lift the ball', fix: 'tipBack', show: { impactTilt: 34 }, at: 'impact', test: 'Hit a low shot under an imaginary branch. If the strike gets better at once, you were trying to lift.' },
  weightBack: { avoid: ['knee', 'hip'], name: 'Your weight never got to your {lead} foot', fix: 'hangBack', show: { shift: -0.02, finishShift: 0.03 }, at: 'impact', test: 'Lift your {trail} foot at the finish. If you fall back, your weight stayed behind.' },
  headLocked: { name: 'You hold your head down too long', fix: 'shortFinish', show: { finishTurn: 40 }, at: 'finish', test: 'Let your eyes follow the ball right after you hit it. If you finish further round, your head was the brake.' },
};

// Several faults share a reason, but the way from there to here differs. So every line has its own words.
export const CAUSES = {
  // SETUP
  wideStance: [['strength', null, 'A wide base feels strong before you hit.', 'Your hips have further to go and turn less.', 'You tip or stay behind instead of turning through.'], ['oneSetup', null, 'You set your feet for the driver, whatever club you hold.', 'A short club needs less base than that.', 'Your stance is too wide for this one.']],
  narrowStance: [['oneSetup', null, 'You set your feet the same way for every club.', 'A full swing needs a bigger base than a chip.', 'Your legs move around to find balance.']],
  setupTilt: [['levelShoulders', null, 'Your {trail} hand sits lower, but you keep both shoulders level.', 'That pushes your chest over toward the target.', 'You lean the wrong way before you have moved.']],
  tooUpright: [['noBow', { knee: up(31) }, 'You get down to the ball by sitting, not by bowing.', 'Bent knees keep your chest high above the ground.', 'You stand tall and have to find the ball another way.'], ['tooClose', { armHang: down(-11) }, 'Your feet are too near the ball.', 'With no space in front, everything straightens up.', 'You stand too tall.'], ['giveUpBend', null, 'Tight hips or tight backs of your legs stop the bow.', 'You cannot hold a real golf posture without strain.', 'So you stay tall.']],
  tooBent: [['tooFar', { armHang: up(13), balance: up(0.82) }, 'Your feet are too far from the ball.', 'Chest, hips and knees all bend more to reach it.', 'You are bent too far, on your toes.'], ['shortClub', null, 'The grip ends too low for your height.', 'Your chest has to come down to it.', 'You start in a crouch.']],
  kneesDeep: [['noBow', null, 'You think golf posture means sitting.', 'The knees bend first and the hips stay closed.', 'You sit deep, with no room to turn.'], ['tooFar', { armHang: up(13) }, 'The ball is too far away.', 'You reach it by bending your legs.', 'You sit too low.']],
  kneesLocked: [['stiffLegs', null, 'You bow to the ball with straight legs.', 'You forget to unlock them.', 'There is no spring left for the swing.'], ['tooClose', { armHang: down(-11) }, 'The ball is too near your feet.', 'Your legs straighten to fit the club in.', 'You stand stiff and tall.']],
  reach: [['tooFar', null, 'You put your feet down first and guess the distance.', 'You end up too far away.', 'Your arms stretch and pull you onto your toes.'], ['tall', { bend: down(26) }, 'You hardly bow from your hips.', 'Your shoulders stay over your feet, so your arms cannot hang.', 'You stretch them out to the ball.']],
  crowded: [['tall', { bend: down(26) }, 'You hardly bow from your hips.', 'Your belly and thighs stay under your hands.', 'Your arms are squeezed from the start.'], ['tooClose', null, 'You walk in before your posture is set.', 'The ball ends up too near.', 'Your arms have no room.']],
  weightToes: [['tooFar', null, 'The ball is too far away.', 'Your chest and arms stretch out and pull you forward.', 'Your weight lands on your toes.'], ['tall', { bend: down(26) }, 'You curl your back down to the ball.', 'Your hips stay put, so nothing balances your head and arms.', 'You tip onto your toes.']],
  weightHeels: [['noBow', null, 'You sit as if on a bar stool.', 'Your backside goes far behind your feet.', 'Your weight rests on your heels.']],

  // GOING BACK
  sway: [['stiffTrailHip', null, 'Your {trail} hip stops turning early.', 'Your body still wants to go back.', 'It goes sideways, because that way is open.'], ['wide', { stance: up(1.8) }, 'Your feet are far apart.', 'It is a long way to get weight onto the {trail} foot.', 'You slide to get there.'], ['pushToLoad', null, 'You believe power comes from moving over your {trail} leg.', 'You push your hips sideways instead of turning them.', 'At the top you are too far away to get back in time.']],
  riseBack: [['noBow', { knee: up(31) }, 'You start with deep knees and hardly any bow.', 'Your hips cannot turn in that shape.', 'You stand up to make room.'], ['bodyEarly', { shoulderTurn: down(66), armTop: up(64) }, 'Your chest stops, but you want the club higher.', 'Your arms lift and take your chest along.', 'Your head rises with them.'], ['stiffBack', null, 'Your upper back stops turning early.', 'Standing up makes the rest of the turn easier.', 'You rise out of your posture.']],
  dipBack: [['kneeHeld', { trailKneeTop: down(-8) }, 'Your hips and chest hardly turn.', 'You bend your {trail} knee more to feel loaded.', 'You sink and take your head down with you.'], ['tooFar', { armHang: up(13), balance: up(0.82) }, 'You stand too far away.', 'Your weight falls forward when the club moves.', 'Your head dips.'], ['hipsStuck', null, 'Your hips do not turn.', 'You press down into your {trail} leg to feel loaded.', 'You are too low and have to stand up again.']],
  headDrift: [['slideBack', { sway: up(4.5) }, 'Your hips slide away from the target.', 'Everything above them has to travel along.', 'Your head ends up far behind the ball.'], ['wide', { stance: up(1.8) }, 'Your {trail} foot is far away.', 'You have to travel to get weight onto it.', 'Your head goes along.'], ['pushToLoad', null, 'You were told to get behind the ball.', 'You move your chest over instead of turning it.', 'Your head drifts off with it.']],
  rushed: [['armsAlone', null, 'Your hands snatch the club away.', 'Arms alone are light and quick, so they reach the top too soon.', 'They start down before your body has turned.'], ['tension', null, 'You try to hit hard and squeeze the club.', 'Tight muscles jerk it back and cut the swing short.', 'A short jerk back becomes a rush down.']],
  handsInside: [['armsAlone', { shoulderTurn: down(66) }, 'Your hands start and your chest waits.', 'Without a turn, arms can only go around you.', 'The club ends up behind you at hip height.'], ['tooFar', { armHang: up(13) }, 'You stand too far away, arms stretched.', 'From out there they fall back toward your body.', 'Your hands whip inside at once.'], ['pullIn', null, 'You try to swing from the inside.', 'You steer the club there with your hands.', 'It gets stuck behind you.']],
  handsOutside: [['hipsStuck', { hipTurn: down(23), hipDepth: down(2.2) }, 'Your hips stand still when the club starts.', 'Your arms have no body to follow.', 'They swing straight back and out.'], ['tooClose', { armHang: down(-11) }, 'Your hands start jammed against your thighs.', 'The only free way is out, around your legs.', 'The club leaves its path at once.'], ['armsAlone', null, 'You push the club away to swing wide.', 'Your arms leave your body behind.', 'Your hands are too far out at hip height.']],
  trailKneeOut: [['slideBack', { sway: up(4.5) }, 'Your hip slides sideways.', 'Your thigh has to follow it.', 'Your knee ends up outside your foot.'], ['outsideFoot', null, 'You let your {trail} foot roll to its outer edge.', 'Ankle and shin tip outward.', 'They take your knee along.'], ['stiffTrailHip', null, 'Your {trail} hip is stiff.', 'It slides where it cannot turn.', 'Your knee goes out with it.']],
  leadKneeIn: [['pullIn', null, 'Hands and hips whip around you at the start.', 'Your lower body pulls the {lead} side along.', 'Your {lead} knee gives way.'], ['longSwing', { armTop: up(60), leadArmTop: up(50) }, 'Your turn is finished but you want more.', 'Something has to give the extra length.', 'Your {lead} knee dives in.']],
  tipIn: [['heels', { balance: down(0.24) }, 'At address you sit back on your heels.', 'As soon as you move, your body looks for its balance.', 'It rocks forward, toward the ball.'], ['toes', { balance: up(0.82) }, 'You start with your weight on your toes.', 'There is nothing in front to stop you.', 'Your body falls toward the ball going back.'], ['tooFar', { armHang: up(13) }, 'You stand too far away and reach.', 'Your arms pull you forward as the club moves.', 'Your body tips in after them.'], ['armsAlone', null, 'Your arms leave without your chest.', 'Their weight goes out in front of you.', 'Your body tips after them.']],
  legLocks: [['stiffTrailHip', null, 'Your {trail} hip stops turning early.', 'Straightening the knee gives you the missing turn.', 'The leg locks and the hip goes up.'], ['longSwing', { shoulderTurn: up(105), hipTurn: up(55) }, 'You want a huge turn.', 'You push your {trail} knee straight to get it.', 'Your hips spin around a locked leg.']],
  legSits: [['holdHips', { hipTurn: down(23), hipDepth: down(2.2) }, 'You keep your hips quiet to feel a coil.', 'The bent leg blocks the hip above it.', 'You press down where you should turn.'], ['kneeHeld', null, 'You were told to keep your {trail} knee bent.', 'You overdo it going back.', 'You sit deeper and deeper.']],

  // AT THE TOP
  reverseTilt: [['slideBack', { sway: up(4.5) }, 'Your hips slide away from the target.', 'With your hips out there you would fall over.', 'Your chest tips the other way to keep the balance.'], ['longSwing', { armTop: up(58), leadArmTop: up(48) }, 'Your turn is over but your hands keep reaching.', 'The only way further is to bend your back.', 'Your chest leans toward the target.'], ['leanIn', { addressTilt: down(-1) }, 'You lean toward the target at address.', 'From there you can only turn in front of the ball.', 'You go further the same way.'], ['chinDown', null, 'You press your chin on your chest.', 'Your {lead} shoulder has no room and dips.', 'Your weight stays on your {lead} foot.']],
  shortTurn: [['hipsStuck', { hipTurn: down(23), hipDepth: down(2.2) }, 'Your hips stay where they are.', 'Your chest sits on your hips and runs out of turn.', 'Your arms have to finish the backswing.'], ['feetStraight', null, 'Your feet point straight at the ball line.', 'They stop your hips early in both directions.', 'Your chest runs out of turn.'], ['stiffBack', null, 'Your upper back turns only a little.', 'Even good hips cannot make up for it.', 'Your chest stops early.']],
  armFold: [['trailFold', { trailArmTop: up(105) }, 'Your {trail} elbow folds past a right angle.', 'Both hands hold one grip, so the {lead} hand gets pulled in.', 'Your {lead} arm has to bend. It is the victim.'], ['bodyEarly', { shoulderTurn: down(66), armTop: up(64) }, 'Your chest stops well before the top.', 'Your arms carry on without it.', 'The {lead} arm bends to let them.'], ['palmGrip', null, 'The grip lies in your palm, so your wrist cannot hinge.', 'The club feels too heavy to lift.', 'Your elbow does the job of your wrist.']],
  hipsStuck: [['kneeHeld', { trailKneeTop: down(-8) }, 'Your {trail} knee stays fully bent or bends more.', 'A bent knee blocks the hip above it.', 'Your hip cannot move back.'], ['noBow', { knee: up(31) }, 'You sit into your knees at address.', 'In a seat your hips have no way back.', 'They stay over the ball.'], ['feetStraight', null, 'Your {trail} foot points straight ahead.', 'It stops the hip above it early.', 'Your hip cannot move back behind you.'], ['stiffTrailHip', null, 'Your {trail} hip joint is stiff.', 'Your pelvis cannot rotate over that leg.', 'It stays put or slides.'], ['holdHips', null, 'You were told to turn against quiet hips.', 'They never get going.', 'There is no room behind you for later.']],
  hipsInTop: [['heels', { balance: down(0.24) }, 'You start sitting on your heels.', 'Your body rocks forward to find its balance.', 'Your hips go toward the ball with it.'], ['hipsStuck', { hipDepth: down(2) }, 'Your {trail} hip stays where it is, like a door post.', 'The rest of you swings around it.', 'Your {lead} side comes out toward the ball.'], ['tooFar', { armHang: up(13) }, 'You reach for the ball.', 'You are off balance and rock.', 'Your hips drift in going back.'], ['stiffTrailHip', null, 'Your {trail} hip joint is stiff.', 'It cannot take your weight and turn.', 'Your hips swing out toward the ball.']],
  postureTop: [['noBow', { knee: up(31) }, 'You sit with your knees instead of bowing.', 'In that seat your hips cannot turn.', 'You stand up to make room.'], ['longSwing', { shoulderTurn: up(105) }, 'You swing longer than you can turn while bent over.', 'Turning is easier standing up.', 'You rise in the last part of the backswing.'], ['levelTurn', null, 'You think of turning, so your {lead} shoulder goes around, not down.', 'A level turn on a bent body pulls your chest up.', 'Your bend is gone at the top.']],
  flyingElbow: [['pullIn', { handsIn: down(-13) }, 'You pull the club in behind you early.', 'From down there you can only lift it.', 'Your elbow goes up and out.'], ['bodyEarly', { shoulderTurn: down(66) }, 'Your body stops turning.', 'Your arms lift to finish the swing.', 'The elbow leaves your side.'], ['tightShoulder', null, 'Your {trail} shoulder does not turn back far.', 'It cannot hold the elbow in front of you.', 'The elbow flies out behind.']],
  trailArmFold: [['bodyEarly', { armTop: up(58), leadArmTop: up(45) }, 'Your chest stops, but you want the club further back.', 'The easiest joint left is your {trail} elbow.', 'It folds shut.'], ['pullIn', null, 'You draw your hands in early.', 'The elbow has to fold to let them in.', 'By the top there is no width left.']],
  armsRunOn: [['bodyEarly', { sway: up(4.5) }, 'Your hips slide or stop, so your turn ends too soon.', 'You still feel you need a full backswing.', 'Your arms leave your body and climb.'], ['stiffBack', null, 'Your upper back turns only a little.', 'It ends before your swing feels complete.', 'Your arms add the rest alone.'], ['longSwing', null, 'You believe a longer swing hits further.', 'Your body is already done.', 'Your arms run on without it.']],

  // COMING DOWN
  armsFirst: [['lateWeight', { sway: up(4.5) }, 'Your weight keeps moving back until the very top.', 'Hips cannot start forward while they still go back.', 'Your arms are ready first, so they go first.'], ['longSwing', { armTop: up(60), leadArmTop: up(48) }, 'Your arms run on after your body has stopped.', 'At the top you are stretched and off balance.', 'Pulling with the arms is the quickest way out.'], ['shouldersLead', null, 'At the top you only think of hitting the ball.', 'Arms and shoulders jump at it.', 'Your hips are left waiting.']],
  overTheTop: [['pullIn', { handsIn: down(-13) }, 'You pull the club inside at the start.', 'It is low and late, so you have to lift it steeply.', 'From up there the short way back is out and over.'], ['levelTurn', { bendTop: up(9), headLift: up(7) }, 'You stand up and turn your shoulders level.', 'The club ends up low behind you.', 'Your chest throws your hands out on the way back.'], ['hipsStuck', { hipDepth: down(2), hipTurn: down(23) }, 'Your hips did not turn back.', 'They have nothing to start the way down with.', 'Your shoulders go first and push your hands out.'], ['steer', null, 'The ball keeps curving away from you.', 'You swing across it to bring it back.', 'Your hands go out, and the curve gets worse.'], ['armsLead', null, 'Your weight has not started toward the target.', 'The first move down is a spin of your chest.', 'Your {trail} shoulder pushes your hands out.']],
  heelJump: [['rock', { headIn: up(4.5), thrustTop: up(5) }, 'At the top your weight is already on your toes.', 'From there you can only push up and in.', 'Your heel pops and your knee kicks toward the ball.'], ['hipsStuck', { hipDepth: down(2) }, 'Your {trail} hip has no room behind it.', 'It can only go forward.', 'It takes your knee and heel along.'], ['toePush', null, 'You try to push hard off the ground.', 'You push from the toes instead of the whole foot.', 'The push goes toward the ball.']],
  earlyExtension: [
    ['heels', { balance: down(0.24) }, 'You start sitting back on your heels.', 'Going back, your body rocks forward to find its balance.', 'You are too close to fit the club in, so your hips push on and you stand up.'],
    ['hipsAround', { thrustTop: up(5) }, 'In the backswing your hips swing toward the ball instead of turning on the spot.', 'Coming down, the room for your arms is already gone.', 'Your hips keep going the same way, and you stand up to fit the club in.'],
    ['hipsStuck', { hipDepth: down(2.2), hipTurn: down(23) }, 'In the backswing your hips do not turn back. They get stuck over the ball.', 'No room opens behind you, so on the way down they have nothing to turn into.', 'They take the only way left, straight at the ball, and your chest comes up to save the shot.'],
    ['rock', { headIn: up(4.5), balance: up(0.82) }, 'Going back, your whole body tips toward your toes.', 'You reach the top already too close to the ball.', 'You push in and stand up, because the club no longer fits.'],
    ['steepArms', { handsOut: up(10) }, 'Your arms come down in front of you, too steeply.', 'The club would dig into the ground.', 'Your body feels it, pushes the hips in and stands up to make room.'],
    ['toePush', { heelUp: up(8) }, 'You push off the toes of your {trail} foot.', 'That push goes toward the ball, not toward the target.', 'Your knee kicks in and your hips follow.'],
    ['stayedBack', null, 'Your weight stays on your {trail} foot at the start of the way down.', 'Hips can only turn open around a loaded {lead} leg.', 'Yours cannot, so they push at the ball instead.'],
    ['giveUpBend', null, 'Stiff ankles, tight hips or weak glutes make the bend hard to hold.', 'At full speed your body leaves the position it cannot keep.', 'Upright is easier, so your hips slide in.'],
  ],
  posture: [['hipsIn', { thrust: up(6.5) }, 'Your hips push toward the ball.', 'Your arms lose their room.', 'Your chest lifts so that they can still get past you.'], ['levelTurn', { bendTop: up(9) }, 'Part of your bend is already gone at the top.', 'There is no time to find it again.', 'You hit the ball standing up.'], ['hipsStuck', { hipDepth: down(2) }, 'Your hips did not turn back and made no room.', 'Coming down they are in the way of your arms.', 'You stand up to let the arms through.'], ['castOut', null, 'Your arms straighten early on the way down.', 'The club is too long too soon and would hit the ground.', 'You rise without thinking.'], ['giveUpBend', null, 'Your bend is hard to hold for your body.', 'As you turn at speed, it gives up.', 'You stand tall at the ball.']],
  hangBack: [['lateWeight', { sway: up(4.5) }, 'You drift away from the target all the way to the top.', 'The way down takes a quarter of a second, too short for the long way home.', 'The ball is gone before your weight arrives.'], ['leanLead', { leanChange: down(-4), headDrift: down(-1.5) }, 'Going back you lean onto your {lead} foot.', 'From there the only free way is backward.', 'You rock back when you should go forward.'], ['wide', { stance: up(1.85) }, 'Your feet are far apart.', 'It is a long way to your {lead} foot.', 'You stay on the other one.'], ['armsLead', { hipStart: up(0.45) }, 'Your arms start down first.', 'Your hips never get going.', 'You hit the ball from your {trail} foot.'], ['liftBall', null, 'You try to help the ball into the air.', 'You lean back to get under it.', 'Your weight stays behind.'], ['weakLead', null, 'Your {lead} leg feels weak or sore.', 'Your body avoids landing on a leg it does not trust.', 'You stay back.']],
  lunge: [['longWayHome', { sway: up(4.5) }, 'You slide away from the target going back.', 'You have to make up all that way in a quarter of a second.', 'You cannot brake, so you run past the ball.'], ['shouldersLead', null, 'You want to hit the ball hard.', 'Chest and arms jump at it.', 'Your upper body falls over the ball.'], ['stiffLeadHip', null, 'Your {lead} hip does not turn once your weight is on it.', 'The speed that should become turn has nowhere to go.', 'You slide on toward the target.']],

  // THE BALL AND AFTER
  tipBack: [['longWayHome', { sway: up(4.5) }, 'You slid away from the target going back.', 'Your hips race home and leave your chest behind.', 'You hit the ball leaning back.'], ['liftBall', null, 'You try to help the ball into the air.', 'You lean back to get under it.', 'The club reaches the ground too early.']],
  onTop: [['armsLead', { hipStart: up(0.45) }, 'Your arms and chest start the way down.', 'Your hips are late.', 'Your chest gets to the ball first.'], ['leanLead', { leanChange: down(-4) }, 'Your chest already leaned toward the target at the top.', 'It stays there on the way down.', 'You hit the ball from above.'], ['shouldersLead', null, 'You want to hit the ball hard with your shoulders.', 'They go first and pull your chest along.', 'You end up on top of the ball.']],
  legSlide: [['overBump', null, 'You were told to bump your hips at the target.', 'They keep going when they should turn.', 'Hip and knee run past your foot.'], ['stiffLeadHip', null, 'Your {lead} hip is stiff.', 'It cannot turn around the leg.', 'The only way left is sideways.']],
  throughArm: [['weightBack', { shift: down(4) }, 'Your weight stays on your {trail} foot.', 'Hips can only turn open around a loaded {lead} leg.', 'Your body stops, and the arm folds to get past it.'], ['bodyStops', { finishTurn: up(0.55) }, 'Your chest stops near the ball.', 'Your arms are still fast but have no room left.', 'The elbow folds, because it is the only way past you.'], ['steepArms', null, 'You come down steeply from the outside.', 'The club would dig into the ground.', 'You pull your arms in to lift it out.']],
  finish: [['slideBack', { sway: up(4.5) }, 'You slide away from the target going back.', 'You never catch up on the way down.', 'You finish where you came from.'], ['leanLead', { leanChange: down(-4) }, 'You lean onto your {lead} foot going back.', 'Weight that is already in front can only go back.', 'You fall onto your {trail} foot.'], ['weightBack', { shift: down(4) }, 'Your weight did not get to your {lead} foot at the ball.', 'After the ball it is too late.', 'You end on the wrong foot.'], ['liftBall', null, 'You try to lift the ball.', 'You lean back at the moment that counts.', 'You are still back there at the end.'], ['weakLead', null, 'Your {lead} leg is hard to stand on.', 'Your body avoids it.', 'You finish on the other one.']],
  shortFinish: [['weightBack', { shift: down(4), finishOver: up(0.25) }, 'Your weight stays behind.', 'Hips between your feet stop turning.', 'Your chest only goes as far as your hips let it.'], ['headLocked', null, 'You were told to keep your head down.', 'A locked head stops your shoulders.', 'Your chest never gets to the target.'], ['stiffLeadHip', null, 'Your {lead} hip reaches its end early.', 'Your body brakes to protect itself.', 'The turn stops short.']],
  leanFinish: [['liftBall', { hitLean: up(17) }, 'You already lean back at the ball.', 'Your hips run on and your chest stays.', 'You end with an arched back.'], ['longWayHome', { sway: up(4.5) }, 'You slid away from the target going back.', 'Your hips hurry home, your chest does not.', 'You finish bent backward.'], ['weakLead', null, 'You do not trust your {lead} leg.', 'Your chest stays behind to be safe.', 'You lean back to stop.']],
};

/** Does this number of the swing speak for the root? null when it was not read well enough to say. */
function speaks(read, [metric, [low, high]], club) {
  const m = read.metrics[metric], { byClub } = METRICS[metric];
  if (!m || m.sure < 0.3) return null;
  // A driver wants a wider stance, so its limit moves with the range.
  const more = byClub && club === 'driver' ? byClub.driver.ok[high === Infinity ? 1 : 0] - byClub.iron.ok[high === Infinity ? 1 : 0] : 0;
  return m.value >= low + more && m.value <= high + more;
}

/**
 * The roots of a fault for this golfer, the best supported one first.
 * @param read  from readSwing or a saved swing
 * @param body  { checks, roots, sore } answers to the self checks and tests, and a sore spot
 * @returns [{ id, name, test, fix, steps: [three lines], how, proof }] where `how` is
 *   'told'    the golfer did the test and said "that is me", and the video does not speak against it
 *   'seen'    a number of this very swing is outside its range and shows it: proof is { id, value, sure }
 *   'body'    a self check says so
 *   'near'    a number is close to the edge of its range and points this way, no more than that
 *   'often'   we cannot see it from here, but it is a common reason: try the test
 *   `test` is null when a sore spot makes the test unwise
 */
export function whyOf(faultId, read, body = {}, club = read.club ?? 'iron') {
  const view = read.setup.view, list = (CAUSES[faultId] ?? []).map(([id, proof, one, two, three], order) => {
    const root = ROOTS[id], said = Object.entries(proof ?? {}).map((p) => [p[0], speaks(read, p, club)]), hits = said.filter(([, yes]) => yes).map(([metric]) => metric);
    const out = hits.find((metric) => strayOf(read.metrics[metric].value, bandOf(metric, { view, club, body })) !== 0), hit = out ?? hits[0];
    const against = said.length > 0 && said.every(([, yes]) => yes === false);
    // The golfer's own test counts, a number outside its range beats a self check, and all beat a guess.
    const how = against ? 'no' : body.roots?.[faultId] === id ? 'told' : out ? 'seen' : root.check && body.checks?.[root.check] === 'no' ? 'body' : hit ? 'near' : 'often';
    const unwise = ruledOut([...(root.avoid ?? []), ...(CHECKS[root.check]?.skipIf ?? [])], body.sore);
    return { id, ...root, test: unwise ? null : root.test, steps: [one, two, three], order, how, proof: hit ? { id: hit, ...read.metrics[hit] } : null };
  });
  const rank = { told: 0, seen: 1, body: 2, near: 3, often: 4 };
  return list.filter((r) => r.how !== 'no' && !(r.id === 'oneSetup' && faultId === 'wideStance' && club === 'driver')).sort((a, b) => rank[a.how] - rank[b.how] || a.order - b.order);
}

/** The reason we are sure enough of to work on, or null: then the drill goes to the fault itself. */
export const rootOf = (faultId, read, body) => { const [first] = whyOf(faultId, read, body); return first && ['told', 'seen', 'body'].includes(first.how) ? first : null; };

/** The fault whose drill and swing thought go to the root. The fault itself when its own drills already do, or when turning more has to wait. */
export function targetOf(faultId, rootId, body = {}) {
  const fix = ROOTS[rootId]?.fix, own = CAUSES[faultId]?.find(([id]) => id === rootId)?.[5] === 'own';
  return fix && !own && !mustRest(fix, body) ? fix : faultId;
}

/** How the goose swings with a fault, in settings of sim/golfer.js. The root adds its own, but never hides the fault. */
export const LOOK = {
  wideStance: { stance: 2.2 }, narrowStance: { stance: 0.85 }, setupTilt: { addressTilt: -11 }, tooUpright: { bend: 14, topBend: 14, impactBend: 13 }, tooBent: { bend: 54, topBend: 50, impactBend: 50 },
  kneesDeep: { knee: 48 }, kneesLocked: { knee: 2 }, reach: { reach: 0.3 }, crowded: { reach: -0.48 }, weightToes: { toes: 0.11 }, weightHeels: { toes: -0.11, knee: 42 },
  sway: { sway: 0.13 }, riseBack: { topBend: 14, kneeStraight: 1.7 }, dipBack: { kneeSit: 1.2 }, headDrift: { topTilt: 24 }, rushed: { back: 0.42, down: 0.3 },
  handsInside: { handsIn: 0.2 }, handsOutside: { handsIn: -0.16 }, trailKneeOut: { trailKneeOut: 1, knee: 32 }, leadKneeIn: { leadKneeIn: 1, knee: 42 }, tipIn: { tipIn: 0.13 }, legLocks: { kneeStraight: 1 }, legSits: { kneeSit: 1 },
  reverseTilt: { topTilt: -9 }, shortTurn: { shoulderTurn: 50, hipTurn: 20, topReach: 0.7 }, armFold: { topElbow: 100 }, hipsStuck: { hipTurn: 4 }, hipsInTop: { thrustTop: 0.1, tipIn: -0.08 },
  postureTop: { topBend: 14 }, flyingElbow: { elbowFly: 1.3 }, trailArmFold: { topElbow: 96 }, armsRunOn: { armsHigh: 1.7 }, armsFirst: { hipLate: 1 }, heelJump: { heelUp: 0.11 },
  overTheTop: { overTheTop: 0.2 }, earlyExtension: { thrust: 0.12, impactBend: 30 }, posture: { impactBend: 14 }, hangBack: { shift: -0.03, finishShift: 0.02 }, lunge: { shift: 0.3 },
  tipBack: { impactTilt: 30 }, onTop: { impactTilt: 0 }, legSlide: { shift: 0.16, leadKneeOut: 1.2, knee: 32 }, throughArm: { throughElbow: 60 }, finish: { finishShift: 0.02 }, shortFinish: { finishTurn: 34 }, leanFinish: { finishTilt: 30 },
};

/** The self check that belongs to a root, if there is one. */
export const checkOf = (rootId) => CHECKS[ROOTS[rootId]?.check] ?? null;

export const MOMENTS = { address: 'At address', start: 'Starting back', back: 'Going back', top: 'At the top', down: 'Coming down', impact: 'At the ball', through: 'After the ball', finish: 'At the finish' };
const ORDER = Object.keys(MOMENTS);

/** The moments that the three steps show: the cause, what it forces, the fault. When cause and fault show at the same time, the way there comes first. */
export function chainMoments(faultId, rootId) {
  const last = ORDER.indexOf(faultById(faultId).frame), at = ORDER.indexOf(ROOTS[rootId].at);
  if (last < 2) return null;
  if (at >= last - 1) return [last - 2, last - 1, last].map((i) => ORDER[i]);
  return [ORDER[at], at === 0 && last > 4 ? 'top' : ORDER[last - 1], ORDER[last]];
}
