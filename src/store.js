// Everything stays on this device: settings in localStorage, swings in IndexedDB.
// There is no server and no account.

import { METRICS } from './coach/metrics.js';
import { MISSES, faultById } from './coach/faults.js';
import { CHECKS } from './coach/body.js';
import { COACHES } from './sim/goose.js';
import { CAUSES } from './coach/causes.js';

const KEY = 'c-swing', VERSION = 1;

const imperial = /^en-(US|LR)$/i.test(globalThis.navigator?.language ?? ''); // where people know their height in feet

const START = {
  profile: { heightCm: 175, weightKg: null, compare: 'any', active: 'some', miss: 'none', sore: null, checks: {}, roots: {}, units: imperial ? 'imperial' : 'metric', club: 'iron', coach: 'white', asked: false },
  focus: null, // { fault, metric, view, club, since, done: [{ at }] }
  past: [], // earlier fixes: { fault, since, until }
};

// ---------------------------------------------------------------- is it whole?
// One hole in what we keep would break a page on every visit, so nothing is used unseen:
// not what an older version left behind, and not what comes in from a file.

const number = (v) => Number.isFinite(v);
const numbers = (o, ...keys) => keys.every((k) => number(o?.[k]));
const one = (v, list) => list.includes(v);
const VIEWS = ['face_on', 'down_the_line'], CLUBS = ['iron', 'driver'], HANDS = ['right', 'left'];
const pose = (p) => number(p?.t) && Array.isArray(p.image) && p.image.length === 33 && p.image.every((q) => numbers(q, 'x', 'y'));

/** Everything the pages read from a saved swing. */
export const soundSwing = (s) => typeof s?.id === 'string' && numbers(s, 'at', 'heightCm') && s.heightCm > 0
  && one(s.view, VIEWS) && one(s.club, CLUBS) && s.setup?.view === s.view && one(s.setup.handed, HANDS) && numbers(s.setup, 'yaw', 'offAngle')
  && Object.entries(s.metrics ?? { none: 0 }).every(([id, m]) => Object.hasOwn(METRICS, id) && numbers(m, 'value', 'sure'))
  && one(s.toTarget, [1, -1]) && one(s.toBall, [1, -1]) && numbers(s.ruler, 'cmPerPx') && s.ruler.cmPerPx > 0
  && ['address', 'top', 'impact'].every((k) => s.poses?.[k]) && Object.values(s.poses).every(pose)
  && numbers(s.found?.events, 'start', 'top', 'impact') && (s.found.events.finish === null || number(s.found.events.finish))
  && Array.isArray(s.quality?.warn) && numbers(s.box, 'x', 'y', 'w', 'h') && s.box.w > 0 && s.box.h > 0 && numbers(s.size, 'width', 'height')
  && Array.isArray(s.hands) && s.hands.every((f) => number(f?.t) && numbers(f.image?.[15], 'x', 'y') && numbers(f.image?.[16], 'x', 'y'))
  && typeof s.shots === 'object' && s.shots !== null;

const soundFocus = (f) => Boolean(f && faultById(f.fault)?.signs.some((sign) => sign.id === f.metric) && one(f.view, VIEWS) && one(f.club, CLUBS)
  && one(f.handed, HANDS) && number(f.since) && Array.isArray(f.done) && f.done.every((d) => number(d?.at)) && Array.isArray(f.ticks ?? []));

/** Keeps the answers that make sense and falls back to the default for the rest. */
function soundProfile(p = {}) {
  const d = START.profile, pick = (key, ok) => (ok(p?.[key]) ? p[key] : d[key]);
  return {
    heightCm: pick('heightCm', (v) => number(v) && v >= 100 && v <= 230),
    weightKg: pick('weightKg', (v) => number(v) && v >= 30 && v <= 250),
    compare: pick('compare', (v) => one(v, ['any', 'women', 'men'])),
    active: pick('active', (v) => one(v, ['train', 'some', 'sit'])),
    miss: pick('miss', (v) => Object.hasOwn(MISSES, v ?? '')),
    sore: pick('sore', (v) => one(v, ['back', 'knee', 'hip', 'shoulder', 'elbow', 'several'])),
    units: pick('units', (v) => one(v, ['metric', 'imperial'])),
    club: pick('club', (v) => one(v, CLUBS)),
    coach: pick('coach', (v) => Object.hasOwn(COACHES, v ?? '')),
    checks: Object.fromEntries(Object.entries(p?.checks ?? {}).filter(([id, v]) => Object.hasOwn(CHECKS, id) && one(v, ['yes', 'no']))),
    roots: Object.fromEntries(Object.entries(p?.roots ?? {}).filter(([id, v]) => CAUSES[id]?.some(([root]) => root === v))),
    asked: p?.asked === true,
  };
}

// ---------------------------------------------------------------- settings

function read() {
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* damaged or blocked: start fresh */ }
  return { profile: soundProfile(kept?.profile), focus: soundFocus(kept?.focus) ? kept.focus : null, past: Array.isArray(kept?.past) ? kept.past : [] };
}

export const settings = read();

export function keep({ profile, ...change } = {}) {
  // The profile object is shared with the pages, so it is changed in place.
  Object.assign(settings.profile, profile);
  Object.assign(settings, change);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private window: works until it is closed */ }
}

let opened = null;
const memory = new Map(); // used when the browser refuses to store anything

function db() {
  opened ??= new Promise((resolve) => {
    let ask;
    try { ask = indexedDB.open(KEY, 1); } catch { resolve(null); return; }
    ask.onupgradeneeded = () => ask.result.createObjectStore('swings', { keyPath: 'id' });
    ask.onsuccess = () => resolve(ask.result);
    ask.onerror = ask.onblocked = () => { opened = null; resolve(null); }; // and ask again next time
  });
  return opened;
}

async function run(mode, work, again = true) {
  const base = await db();
  if (!base && !again) throw new Error('not_stored'); // it worked before, so do not pretend
  if (!base) return null;
  try {
    return await new Promise((resolve, reject) => {
      const t = base.transaction('swings', mode), ask = work(t.objectStore('swings'));
      t.oncomplete = () => resolve(ask?.result);
      t.onerror = t.onabort = () => reject(t.error);
    });
  } catch (err) {
    // iPhones cut the connection while the golfer is in the camera app. Open it once more.
    if (!again || err?.name === 'QuotaExceededError') throw err;
    try { base.close(); } catch { /* already gone */ }
    opened = null;
    return run(mode, work, false);
  }
}

/** Numbers this version does not know are left out. The swing itself stays. */
const known = (s) => (s?.metrics ? { ...s, metrics: Object.fromEntries(Object.entries(s.metrics).filter(([id]) => Object.hasOwn(METRICS, id))) } : s);

/** All swings, oldest first. */
export async function allSwings() {
  const list = (await run('readonly', (s) => s.getAll())) ?? [...memory.values()];
  return list.map(known).filter(soundSwing).sort((a, b) => a.at - b.at);
}

/** @returns false when the browser would not store it */
export async function putSwing(swing) {
  try {
    if (await db()) {
      await run('readwrite', (s) => s.put(swing));
      // Phones clear storage they think is unused. Ask them not to.
      navigator.storage?.persist?.().catch(() => {});
      return true;
    }
  } catch { /* full, or blocked */ }
  memory.set(swing.id, swing);
  return false;
}

export async function dropSwing(id) {
  memory.delete(id);
  await run('readwrite', (s) => s.delete(id));
}

export async function dropAll() {
  memory.clear();
  await run('readwrite', (s) => s.clear());
  keep(structuredClone(START));
}

const toText = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** One file with everything, to move to another device or keep safe. */
export async function exportAll() {
  const swings = [];
  for (const swing of await allSwings()) {
    const shots = {};
    for (const [name, blob] of Object.entries(swing.shots)) shots[name] = await toText(blob);
    swings.push({ ...swing, shots });
  }
  return new Blob([JSON.stringify({ app: KEY, version: VERSION, settings, swings })], { type: 'application/json' });
}

function toBlob(text) {
  const [, type, body] = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(text) ?? [];
  if (!type) throw new Error('bad_file');
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type });
}

/** Reads a file made by exportAll. Swings you already have are kept as they are. */
export async function importAll(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== KEY || !Array.isArray(data.swings)) throw new Error('bad_file');
  // Look at everything first, so a bad file changes nothing.
  const swings = data.swings.map(known).map((swing) => {
    if (!soundSwing(swing)) throw new Error('bad_file');
    return { ...swing, shots: Object.fromEntries(Object.entries(swing.shots).map(([name, text]) => [name, toBlob(text)])) };
  });
  const have = new Set((await allSwings()).map((s) => s.id)), fresh = swings.filter((s) => !have.has(s.id));
  for (const swing of fresh) await putSwing(swing);
  if (!settings.focus && soundFocus(data.settings?.focus)) keep({ focus: data.settings.focus });
  if (!settings.profile.asked) keep({ profile: soundProfile(data.settings?.profile) });
  return fresh.length;
}
