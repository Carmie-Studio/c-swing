// How to film a swing, in two pictures and four short lines.

import { h } from './dom.js';
import { sheet } from './sheet.js';
import { guidePicture } from './scene.js';

const SPOT = {
  face_on: ['From the front', () => 'Point the phone at your belt buckle.'],
  down_the_line: ['From the side', (handed) => `Stand the phone on your ${handed === 'left' ? 'left' : 'right'}. Point it along your hands, toward the target.`],
};

/** The pictures alone, also used when a video did not work. */
export const spots = (views, handed) => h('div.guides', { className: views.length > 1 ? 'guides' : 'guides one' }, views.map((view) => h('figure', guidePicture(view, handed), h('figcaption', h('strong', SPOT[view][0]), h('span', SPOT[view][1](handed))))));

const TIPS = [
  ['Hand height', ', 3 to 4 meters (10 to 13 feet) away.'],
  ['Whole body in view', ', from two seconds before you move until you have held your finish.'],
  ['Slow motion', ' if your phone has it.'],
  ['Same spot every time', ', so your swings can be compared.'],
  ['One swing at home first', '. The app gets its last part from the internet once, then it works without a signal.'],
];
export const tips = (count = TIPS.length) => h('ul.tips', TIPS.slice(0, count).map(([strong, rest]) => h('li', h('strong', strong), rest)));

/** @param view  one camera spot, or none for both */
export function filmGuide({ view, handed = 'right', on }) {
  const close = sheet(view ? `Film from ${view === 'face_on' ? 'the front' : 'the side'}` : 'How to film', [
    h('p', view ? 'The other angle shows what this one cannot.' : 'One video is enough. Start with the front.'),
    spots(view ? [view] : ['face_on', 'down_the_line'], handed),
    tips(),
    h('p.hint', 'One phone cannot see your grip, the club face or the ball flight, so C-swing never guesses them.'),
    h('button.main.big', { type: 'button', onclick: () => { on.pick(); close(); } }, 'Import a swing video'),
  ]);
}
