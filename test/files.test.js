// Small checks on the files themselves, so a forgotten file or a stray dash is caught.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { causesPage, rangesPage, shellStamp } from '../scripts/update.mjs';
import { DAY, NIGHT } from '../src/sim/draw.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const walk = (dir) => readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${dir}${f.name}/`) : [`${dir}${f.name}`]));

test('the offline list has every file the app loads, and nothing that is gone', () => {
  const { files: list } = shellStamp();
  for (const file of list) assert.ok(existsSync(new URL(file, root)), `${file} does not exist`);
  const code = walk('src/');
  assert.deepEqual(code.filter((f) => !list.includes(f)), [], 'missing in sw.js');
});

test('every import points at a file that exists', () => {
  for (const file of walk('src/')) {
    for (const [, path] of read(file).matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) {
      assert.ok(existsSync(new URL(path, new URL(file, root))), `${file}: ${path}`);
    }
  }
});

test('nothing on the page can talk to anyone but the model server', () => {
  const policy = /Content-Security-Policy" content="([^"]+)"/.exec(read('index.html'))[1];
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /connect-src 'self' https:\/\/storage\.googleapis\.com\/mediapipe-models\/;/);
  assert.ok(!policy.includes('unsafe-inline') && !policy.includes("'unsafe-eval'"));
  const hosts = walk('src/').flatMap((f) => [...read(f).matchAll(/https?:\/\/([^/'"`\s]+)/g)].map((m) => m[1]));
  assert.deepEqual([...new Set(hosts)].filter((h) => !['storage.googleapis.com', 'www.w3.org'].includes(h)), ['www.youtube.com']);
  // Those are links that a golfer taps, never something the page loads.
  assert.ok(!policy.includes('youtube') && walk('src/').filter((f) => read(f).includes('youtube.com')).join() === 'src/coach/watch.js');
  assert.match(read('src/ui/report.js'), /href: v\.url, target: '_blank', rel: 'noopener noreferrer'/);
});

test('visitors get the new files: the stamp in sw.js fits what is in them', () => {
  const { stamp, used } = shellStamp();
  assert.equal(used, stamp, 'run: npm run update');
  assert.equal(read('sw.js').match(/mediapipe-([\d.]+)'/)[1], read('THIRD_PARTY_NOTICES.md').match(/Tasks Vision\]\([^)]*\) by Google \| ([\d.]+),/)[1]);
});

test('no long dashes in anything people read', () => {
  const files = ['index.html', 'manifest.webmanifest', ...walk('src/'), ...['README.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md'].filter((f) => existsSync(new URL(f, root))), ...(existsSync(new URL('docs/', root)) ? walk('docs/').filter((f) => f.endsWith('.md')) : [])];
  for (const file of files) assert.ok(!/[\u2012-\u2015]/.test(read(file)), file);
});

test('the first page is one picture: its grass and its sky have the colors of the drawing', () => {
  const css = read('styles.css'), page = read('index.html');
  assert.deepEqual([...css.matchAll(/--grass: (#[0-9a-f]{6})/g)].map((m) => m[1]), [DAY.grass, NIGHT.grass]);
  assert.deepEqual([...page.matchAll(/theme-color" content="(#[0-9a-f]{6})"/g)].map((m) => m[1]), [DAY.sky, NIGHT.sky]);
});

test('every imported name is exported by that file', () => {
  for (const file of walk('src/').filter((f) => f.endsWith('.js'))) {
    for (const [, names, path] of read(file).matchAll(/import \{([^}]+)\} from '(\.[^']+)'/g)) {
      const from = new URL(path, new URL(file, root));
      if (from.href.includes('/vendor/')) continue;
      const text = readFileSync(from, 'utf8');
      for (const name of names.split(',').map((n) => n.trim().split(' as ')[0]).filter(Boolean)) {
        assert.match(text, new RegExp(`export (?:async )?(?:function|const|let|class) ${name}\\b|export const .*\\b${name} =`), `${file}: ${name} from ${path}`);
      }
    }
  }
});

test('the page stays light', () => {
  const size = [...walk('src/'), 'index.html', 'styles.css'].reduce((s, f) => s + statSync(new URL(f, root)).size, 0);
  // More than a quarter of it is coaching text: 46 faults, their causes, tests and drills. Zipped it is about a third.
  assert.ok(size < 520000, `${size} bytes of code before the body model`);
});

test('docs/ranges.md matches the code', () => {
  assert.equal(read('docs/ranges.md').replaceAll('\r\n', '\n'), rangesPage(), 'run: npm run update');
  assert.equal(read('docs/causes.md').replaceAll('\r\n', '\n'), causesPage(), 'run: npm run update');
});

test('the whole app can be read by a browser: no typing error, no missing name', () => {
  // Node reads every file and checks every imported name before it runs the first line. That line then misses the browser.
  const { stdout } = spawnSync(process.execPath, ['-e', "import('./src/app.js').catch((e) => console.log(e.name + ': ' + e.message))"], { cwd: new URL('../', import.meta.url), encoding: 'utf8' });
  assert.match(stdout, /^ReferenceError: (document|location|matchMedia|window) is not defined/, stdout);
});
