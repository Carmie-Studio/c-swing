// The first page: what it does, and one button.

import { h } from './dom.js';
import { swingScene } from './scene.js';
import { filmGuide } from './guide.js';

export function homePage({ profile, on }) {
  const scene = swingScene({
    fault: 'sway', habits: { sway: 0.125, topTilt: 7 }, auto: true, units: profile.units,
    label: 'A goose swings a golf club. At the top, an orange line shows the hips have slid away from the target. A blue line shows where they started.',
    words: (text) => `Hips slid ${text}`,
    // On a phone the grass runs on below the picture and carries the words. On a wide screen they stand in the sky.
    place: (W, H) => (W > 820 ? { tall: Math.min(H * 0.8, W * 0.62), x: W * 0.75, feet: H * 0.89, cloud: [0.56, 0.9] } : { tall: Math.min(H * 0.8, W * 1.02), x: W * (H < 260 ? 0.72 : 0.5), feet: H * 0.93, cloud: [0.85, 0.86] }),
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
