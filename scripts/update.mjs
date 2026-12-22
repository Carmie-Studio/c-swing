// Run this after changing anything the app loads: npm run update
//
//   docs/ranges.md  is written from the code, so the page never disagrees with the app
//   sw.js           gets a new stamp, so visitors receive the new files, all at once

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { METRICS, bandOf, fine, sidesIn } from '../src/coach/metrics.js';
import { FAULTS } from '../src/coach/faults.js';

const VIEW = { face_on: 'Front', down_the_line: 'Side', both: 'Both' };
const words = (text) => sidesIn(text).replaceAll('|', '/');

export function rangesPage() {
  const rows = [];
  for (const [id, m] of Object.entries(METRICS)) {
    if (m.info) continue; // shown for the player comparison only
    const views = m.byView ? Object.keys(m.byView) : [FAULTS.find((f) => f.view !== 'both' && f.signs.some((s) => s.id === id))?.view ?? 'both'];
    for (const view of views) {
      const say = (club) => { return words(fine(id, bandOf(id, { view, club }))); };
      rows.push(`| ${words(m.name)} | ${VIEW[view]} | ${say('iron')} | ${m.byClub ? say('driver') : 'same'} | ${m.wobble} | ${words(m.what)} |`);
    }
  }
  const faults = FAULTS.map((f) => `| ${words(f.name)} | ${VIEW[f.view]} | ${f.signs.map((s) => `${words(METRICS[s.id].name)} too ${s.side > 0 ? 'high' : 'low'}${s.lead ? '' : ' (supports)'}`).join(', ')} | ${f.weight} | ${f.most ?? (f.needsMiss ? `P0 with a ${f.needsMiss}` : f.backed ? 'P0 with a second sign' : 'P0')} |`);
  return `# Every number and every fault

This page is written by \`scripts/update.mjs\` from the code. Do not edit it by hand.

All examples are for a right handed golfer. Ranges are wide on purpose: good golfers differ, and one phone camera is a rough ruler. Where they come from is explained in [how it works](how-it-works.md).

## Numbers

| Number | Filmed from | Fine with an iron | Fine with a driver | Normal wobble | What it is |
| --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

"Normal wobble" is how much a number moves between two swings that are really the same. Progress only counts a change that is bigger.

## Faults

| Fault | Filmed from | Raised by | Weight | Highest level |
| --- | --- | --- | --- | --- |
${faults.join('\n')}

Signs marked "supports" make a fault stronger but never raise it alone.
`;
}

const root = new URL('../', import.meta.url);

/** The list of files in sw.js and a short fingerprint of what is in them. */
export function shellStamp() {
  const worker = readFileSync(new URL('sw.js', root), 'utf8');
  const files = [...worker.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => (m[1] === './' ? 'index.html' : m[1]));
  const hash = createHash('sha256');
  for (const file of files) {
    const bytes = readFileSync(new URL(file, root));
    // Windows may store text with other line ends. That is still the same file.
    hash.update(file).update(/\.(png|woff2)$/.test(file) ? bytes : bytes.toString('utf8').replaceAll('\r\n', '\n'));
  }
  return { files, stamp: hash.digest('hex').slice(0, 10), used: worker.match(/'c-swing-([0-9a-f]{10})'/)?.[1] };
}

if (process.argv[1]?.endsWith('update.mjs')) {
  writeFileSync(new URL('docs/ranges.md', root), rangesPage());
  const path = new URL('sw.js', root), { stamp } = shellStamp();
  writeFileSync(path, readFileSync(path, 'utf8').replace(/'c-swing-[0-9a-f]{10}'/, `'c-swing-${stamp}'`));
  console.log(`docs/ranges.md written, sw.js stamped ${stamp}`);
}
