// The first page: what it does, and one button.

import { h } from './dom.js';
import { swingScene } from './scene.js';
import { filmGuide } from './guide.js';

export function homePage({ profile, on }) {
  const scene = swingScene({
    fault: 'sway', habits: { sway: 0.125, topTilt: 7 }, boards: true, auto: true,
    label: 'A golfer swings. At the top, an orange line shows the hips have slid away from the target. A blue line shows where they started.',
    words: (text) => `Hips slid ${text}`,
    place: (W, H) => (W > 820 ? { tall: Math.min(H * 0.7, W * 0.62), x: W * 0.74, feet: H * 0.9 } : { tall: Math.min(H * 0.74, W * 0.98), x: W * 0.5, feet: H * 0.88 }),
  });
  return {
    el: h('div.home', scene.canvas,
      h('div.pitch',
        h('h1', h('span', 'See your swing.'), ' ', h('span', 'Fix one thing.')),
        h('p', 'Pick a video of your golf swing. You get your top problem and one drill that suits your body.'),
        h('button.main.big', { type: 'button', onclick: on.pick }, 'Import a swing video'),
        h('div.two',
          h('button.plain', { type: 'button', onclick: () => filmGuide({ on }) }, 'How to film'),
          h('button.plain', { type: 'button', onclick: () => on.sample('face_on') }, 'See a sample')),
        h('p.hint', 'Free. No account. Your video never leaves this device.'))),
    close: scene.close,
  };
}
