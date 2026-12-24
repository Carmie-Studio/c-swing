// The pictures: a golf course with a pond, and the goose who swings there. Few shapes, plain
// colors. Cool all over, so the orange lines of the coaching are the one warm thing.

import { V, lerp, mix, lens, fill, disc, brush } from './shapes.js';
import { gooseOf, drawGoose, LEG } from './goose.js';

export const DAY = { sky: '#7cc4f2', light: '#ffffff', hill: '#69bd86', pond: '#3f8fd8', reed: '#23507f', grass: '#1b7f4e', shadow: '#136239' };
export const NIGHT = { sky: '#35669b', moon: '#f3ead0', light: '#ffffff', hill: '#2f7a60', pond: '#27548f', reed: '#132f50', grass: '#14593a', shadow: '#0d3f28' };

// ---------------------------------------------------------------- the course

const REEDS = [[0.05, 0.16], [0.075, 0.21], [0.1, 0.14], [0.93, 0.15], [0.955, 0.2]];

/**
 * @param tall, feet  the golfer in this picture, in pixels: everything else follows from that
 * @param cloud       where the cloud or the moon is, as shares of the width and of the golfer
 * @param reeds       where reeds stand and how high, as shares too
 */
export function drawCourse(ctx, W, H, { tall, feet }, C, { cloud = [0.84, 0.93], reeds = REEDS } = {}) {
  ctx.fillStyle = C.sky;
  ctx.fillRect(0, 0, W, H);
  const [x, y] = [W * cloud[0], feet - tall * cloud[1]], size = tall * 0.09;
  if (C.moon) disc(ctx, C.moon, { x, y: y - size * 0.4 }, size * 0.8);
  else {
    ctx.save();
    ctx.beginPath(); ctx.rect(x - size * 3, y - size * 3, size * 6, size * 3); ctx.clip(); // flat below
    for (const [dx, dy, r] of [[-1.05, 0.15, 0.62], [0, -0.15, 0.95], [1.1, 0.1, 0.7]]) disc(ctx, C.light, { x: x + dx * size, y: y + dy * size }, r * size);
    ctx.restore();
  }
  // Land, water, land. Each line is a slow wave, always the same one.
  const land = (color, up, high, long, shift) => {
    const line = [];
    for (let i = -20; i <= W + 20; i += 10) line.push([i, feet - tall * up + tall * high * (Math.sin((i / W) * long + shift) + 0.35 * Math.sin((i / W) * long * 2.3 + shift * 2))]);
    fill(ctx, color, [...line, [W + 20, H + 20], [-20, H + 20]]);
  };
  land(C.hill, 0.2, 0.026, 5.4, 3.1);
  land(C.pond, 0.135, 0.004, 3, 0.4);
  for (const [at, high] of reeds) {
    const foot = { x: W * at, y: feet - tall * 0.06 }, top = { x: foot.x + tall * 0.006, y: foot.y - tall * high };
    brush(ctx, C.reed, [foot, top], tall * 0.008);
    brush(ctx, C.reed, [top, { x: top.x, y: top.y - tall * 0.045 }], tall * 0.022);
  }
  land(C.grass, 0.075, 0.012, 4, 2.2);
}

// ---------------------------------------------------------------- the swing

const birds = new WeakMap();
/** The goose that makes this swing. Asking again gives the same one. */
export const birdOf = (swing) => { if (!birds.has(swing)) birds.set(swing, gooseOf(swing)); return birds.get(swing); };

/** The goose at time t of a swing from simulateSwing, with its shadow, the ball and three lines behind a fast club. */
export function drawSwing(ctx, cam, swing, t, { colors: C = DAY, coach = 'white' } = {}) {
  const bird = birdOf(swing), g = bird(t), { see, m, u } = lens(cam), { top, impact } = swing.events;
  const spot = V(0, 0, 0.03), under = see(spot);
  ctx.fillStyle = C.shadow;
  ctx.beginPath(); ctx.ellipse(under.x + m(spot, 0.04), under.y + m(spot, 0.03), m(spot, 0.38), m(spot, 0.055), 0, 0, 7); ctx.fill();

  // Lines behind the club, from shortly after the top until it has slowed down again.
  const from = top + 0.07, till = impact + 0.24;
  if (t > from + 0.04 && t < till + 0.1) {
    const end = Math.min(t, till), fade = Math.min(1, Math.max(0, (t - till + 0.08) / 0.16));
    for (const [share, long, width] of [[1, 0.115, 0.034], [0.84, 0.085, 0.028], [0.69, 0.06, 0.022]]) {
      const start = Math.max(from, end - long * (1 - fade));
      if (end - start < 0.012) continue;
      const way = Array.from({ length: 13 }, (_, i) => { const { hands, clubHead } = bird(mix(start, end, i / 12)); return see(lerp(hands, clubHead, share)); });
      brush(ctx, C.light, way, (k) => u * (0.002 + width * k));
    }
  }

  if (g.after < 0.34) {
    const r = Math.max(2, m(g.ball, 0.027)), here = see(g.ball);
    if (g.after) { const was = see(bird(Math.max(impact, t - 0.05)).ball); brush(ctx, C.light, [was, { x: (was.x + here.x) / 2, y: (was.y + here.y) / 2 }, here], (k) => r * 1.7 * k); }
    disc(ctx, C.light, here, r);
  }
  drawGoose(ctx, cam, g, coach);
}

/** Only the face, for choosing a coach: the goose stands over the ball and looks at you. */
export function drawPortrait(ctx, size, swing, cam, coach, C = DAY) {
  const g = { ...birdOf(swing)(0), face: V(0, -0.12, 0.99) }, { see, u } = lens(cam), head = see(g.head), k = size / (u * 0.7);
  ctx.save();
  ctx.fillStyle = C.sky; ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size * 0.34); ctx.scale(k, k); ctx.translate(-head.x, -head.y);
  drawGoose(ctx, cam, g, coach);
  ctx.restore();
}

// ---------------------------------------------------------------- lines that fit the goose

/**
 * The numbers of a drawn swing are measured on the golfer inside, and the picture shows the goose.
 * This gives the same reading with the points of the goose, so every line lies on its body.
 *
 * @param read  from readSwing
 * @param cam   the camera that filmed it
 */
export function dress(read, swing, cam) {
  const seen = pointsOf(swing, cam);
  return { ...read, figure: { legs: LEG, seat: 19 }, poses: Object.fromEntries(Object.entries(read.poses).map(([name, p]) => [name, { ...p, image: seen(p.t) }])) };
}
/** The 33 points of the goose in the picture, at any time of the swing. */
export function pointsOf(swing, cam) {
  const bird = birdOf(swing);
  return (t) => bird(t).joints.map((q) => { const { x, y, z } = cam.project(q); return { x, y, z, v: 1 }; });
}
