// Turns one fix into three short sessions a week. One drill, one thought, and a way
// to know it worked. Why it is built like this: docs/research.md, "How people learn".

import { faultById, drillFor } from './faults.js';
import { targetOf } from './causes.js';
import { drillLevel, exerciseFor, adaptationFor, checksFor, CHECKS, SPACE } from './body.js';

const SPEED = ['half speed', 'three quarter speed', 'full speed'];

/**
 * @param faultId  the fault to work on
 * @param body     { active, sore, checks, build }
 * @param root     why it happens, when we know: then the drill, the thought and the exercise go there
 * @param round    how many weeks (sets of three sessions) are already done
 */
export function planFor(faultId, body = {}, round = 0, root = null) {
  const fault = faultById(targetOf(faultId, root, body)), level = drillLevel(fault, body);
  const home = drillFor(fault, level, body.sore, 'home'), range = drillFor(fault, level, body.sore, 'range');

  // Speed is the main load of a swing, so nobody with a sore spot is pushed up by the calendar.
  const shaky = ['balance', 'bridge'].some((id) => body.checks?.[id] === 'no');
  const speed = body.sore && round ? 'half speed, or three quarter speed if last week did not hurt' : SPEED[Math.min(round, shaky ? 1 : 2)];

  // The body part this fix needs, plus one more if a self check was missed there.
  const areas = [fault.area];
  for (const id of checksFor(fault, body)) if (body.checks?.[id] === 'no' && !areas.includes(CHECKS[id].area)) areas.push(CHECKS[id].area);
  const moves = areas.slice(0, 2).map((area) => exerciseFor(area, body)).filter(Boolean);
  const gym = moves.map((m) => ({ id: 'body-' + m.area, name: m.name, dose: `${m.dose}. Repeat on one or two other days this week${round ? '. If last week felt easy, add one set' : ''}`, how: m.how }));
  const warm = { id: 'warm', name: 'Warm up', dose: '5 minutes', how: 'March on the spot, then slow turns with your arms crossed on your chest, then five easy half swings.' };

  const sessions = [
    {
      id: 'home', name: 'At home, no ball', minutes: 12 + 3 * moves.length, note: SPACE,
      items: [warm,
        home && { id: 'drill', name: home.name, dose: home.ball ? '10 slow repeats' : home.dose, how: home.ball ? 'The same moves, slowly and without a ball. Leave out any step that hits one.' : undefined, steps: home.steps },
        { id: 'slow', name: 'Slow motion swings', dose: '5 slow swings', how: `One thought only: ${fault.cue}` }, ...gym],
    },
    {
      id: 'drill', name: 'At the range, one drill', minutes: 20,
      items: [warm,
        range ? { id: 'drill', name: range.name, dose: range.dose, steps: range.steps }
          : { id: 'drill', name: 'Copy the feel from home', dose: '10 slow swings without a ball', how: fault.cue },
        { id: 'balls', name: 'Balls with one thought', dose: `10 balls at ${speed}`, how: `${fault.cue} Ignore where the ball goes.` }],
    },
    {
      id: 'mix', name: 'Mix it, then film', minutes: 20,
      items: [warm,
        { id: 'swap', name: range ? 'Drill, then normal' : 'Slow, then normal', dose: '5 pairs', how: `One ${range ? 'swing of the drill' : 'slow swing without a ball'}, one normal ball at ${speed}.` },
        { id: 'targets', name: 'Like on the course', dose: '5 balls', how: 'Change the club or the target before every ball.' },
        { id: 'film', name: 'Film three swings', dose: '3 short clips, one swing each', how: 'Same spot, same club, same height as last time. Then import them here, one after the other.', film: true }],
    },
  ].map((s) => ({ ...s, items: s.items.filter(Boolean) }));
  return { fault, level, drill: range ?? home, moves, adapt: adaptationFor(fault.id, body), sessions, round, speed };
}

/** The drill a golfer meets first: at home if there is one for home, else at the range. */
export function firstDrill(faultId, body = {}, root = null) {
  const fault = faultById(targetOf(faultId, root, body)), level = drillLevel(fault, body);
  return drillFor(fault, level, body.sore, 'home') ?? drillFor(fault, level, body.sore, 'range') ?? drillFor(fault, level, body.sore);
}

/** Which session comes next, given the ones already done. */
export const nextUp = (done) => ({ index: done.length % 3, round: Math.floor(done.length / 3) });
