// Ties everything together: which page is open, reading a video, saving the result.

import { h, toast, keepPlace, calm } from './ui/dom.js';
import { closeSheet } from './ui/sheet.js';
import { homePage } from './ui/home.js';
import { workingPage } from './ui/working.js';
import { reportPage } from './ui/report.js';
import { practicePage } from './ui/practice.js';
import { progressPage } from './ui/progress.js';
import { troublePage, momentsPage } from './ui/trouble.js';
import { aboutSheet } from './ui/about.js';
import { chooseRival, compareSheet } from './ui/compare.js';
import { DAY, NIGHT } from './sim/draw.js';
import { createStage } from './ui/stage.js';
import { settings, keep, allSwings, putSwing, dropSwing, dropAll, exportAll, importAll } from './store.js';
import { openVideo } from './video.js';
import { openSample } from './sample.js';
import { makeRecord, fitHeight } from './record.js';
import { readSwing } from './engine/read.js';
import { sidesIn } from './coach/metrics.js';
import { buildFrom } from './coach/body.js';
import { faultById } from './coach/faults.js';
import { triage } from './coach/triage.js';

const root = document.querySelector('main'), nav = [...document.querySelectorAll('nav a')];
const { profile } = settings;

let swings = []; // saved on this device, oldest first. Those with `guest` are other golfers, only there to compare
const own = () => swings.filter((s) => !s.guest);
let open = null; // the swing on screen: { swing, live }, live while its video is open
let screen = 'home'; // what the Swing tab shows: home, working, report, moments or trouble. Home is the latest swing, once there is one
let page = null;
let job = null;

const body = () => ({ ...profile, build: profile.weightKg ? buildFrom(profile.heightCm, profile.weightKg, profile.active) : undefined });

const fit = (swing) => fitHeight(swing, profile.heightCm);

// ---------------------------------------------------------------- pages

function show(next, { top = true } = {}) {
  const back = top ? null : keepPlace(root), first = !page;
  page?.close?.();
  page = next.el ? next : { el: next };
  root.replaceChildren(page.el);
  if (back) return back();
  scrollTo({ top: 0, behavior: 'instant' });
  if (!first) root.focus({ preventScroll: true }); // keyboard and screen reader start at the new page
}

const tab = () => ({ '#practice': 'practice', '#progress': 'progress' }[location.hash] ?? 'swing');

/**
 * What the Swing tab can really show right now. A message from before ("Show it") may ask
 * for something that is gone, so the name of a screen counts only while its content exists.
 */
function settle() {
  const there = { working: job, report: open?.swing, moments: open?.swing && open.live, trouble: open?.reason };
  if (screen !== 'home' && !there[screen]) screen = job ? 'working' : open?.swing ? 'report' : open?.reason ? 'trouble' : 'home';
  if (screen === 'home' && !job && own().length) { open = { swing: own().at(-1), live: null }; screen = 'report'; }
}

function render(options) {
  closeSheet(); // before the page is built: closing it may draw the page as well
  settle();
  const now = tab();
  for (const a of nav) a.getAttribute('href') === `#${now}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  const name = document.body.dataset.page = now === 'swing' ? screen : now;
  // The bar of the browser takes the color of the page: the sky on the first one.
  document.querySelectorAll('meta[name=theme-color]').forEach((m, dark) => { m.content = name === 'home' ? [DAY, NIGHT][dark].sky : ['#edf1ec', '#10201a'][dark]; });
  document.title = { practice: 'Practice. C-swing', progress: 'Progress. C-swing' }[now] ?? (screen === 'report' ? 'Your swing. C-swing' : 'C-swing: a free golf swing coach');
  const list = own().map(fit), shared = { profile, body: body(), focus: settings.focus, swings: list };
  const last = list.at(-1), clean = last && !triage(last, { club: last.club, miss: profile.miss, body: body() }).length;
  if (now === 'practice') return show(practicePage({ ...shared, clean, on: practiceDoes }), options);
  if (now === 'progress') return show(progressPage({ ...shared, stored: swings.length > 0, on: progressDoes }), options);
  if (screen === 'working') return show(job.page, options);
  if (screen === 'trouble') return show(troublePage({ ...open, handed: settings.focus?.handed ?? 'right', on: troubleDoes }), options);
  if (screen === 'moments') return show(setMoments(), options);
  if (screen === 'report') return show(reportPage({ ...shared, swing: fit(open.swing), live: open.live, stage: stageOf(open), look: open.look, on: reportDoes }), options);
  return show(homePage({ profile, on: { pick, sample } }), options);
}

/** The picture stays the same while the advice around it changes, so it is made once. */
function stageOf(shown) {
  const { swing, live } = shown;
  shown.stage ??= createStage({
    clip: live?.clip, shots: swing.shots, frames: live?.frames ?? [], box: swing.box, size: swing.size,
    moments: Object.fromEntries(Object.entries(swing.poses).map(([k, p]) => [k, { t: p.t, points: p.image }])),
    extra: triage(swing, { club: swing.club, miss: profile.miss, body: body() }).map((f) => faultById(f.id).frame).concat(faultById(settings.focus?.fault)?.frame ?? []),
  });
  return shown.stage;
}

/** Practice or Progress. The hash change draws the page. */
function go(name) {
  if (tab() === name) render();
  else location.hash = name;
}

/**
 * What the Swing tab shows. The first page has no hash and everything deeper has one, so
 * the Back button of a phone leads out of a report instead of out of the app.
 */
let leaving = false;
function to(next) {
  screen = next;
  if (next !== 'home' && location.hash !== '#swing') {
    const first = !location.hash;
    location.hash = 'swing';
    if (first) history.replaceState({ first }, ''); // the step before this one is the first page
    return;
  }
  if (next === 'home' && history.state?.first) { // the same as the Back button, so the history does not grow
    if (!leaving) history.back();
    leaving = true; // a quick second tap must not go back twice, that would leave the app
    return;
  }
  if (next === 'home' && location.hash) history.pushState(null, '', location.pathname + location.search);
  render();
}

// ---------------------------------------------------------------- reading a video

const chooser = h('input', { type: 'file', accept: 'video/*', hidden: true, onchange: () => { const [file] = chooser.files; chooser.value = ''; if (file) begin(file); } });
document.body.append(chooser);
function pick() { chooser.click(); }

/** Stops what is running and closes what is open. */
function letGo() {
  job?.stop.abort();
  job?.awake.abort();
  job?.clip?.close();
  job = null;
  open?.stage?.close();
  open?.live?.clip.close();
  open = null;
}

async function begin(file, guest = null) {
  letGo();
  if (file.type && !file.type.startsWith('video/')) { open = { reason: 'not_video' }; return to('trouble'); }
  const mine = startJob();
  mine.file = file;
  mine.guest = guest;
  to('working');
  try {
    const clip = await openVideo(file);
    if (job !== mine) { clip.close(); return; }
    // The same video picked twice replaces itself instead of counting twice.
    const dated = file.lastModified > 1e12 && file.lastModified < Date.now() ? file.lastModified : Date.now();
    await analyse(mine, { clip, key: `${clip.filmed ?? file.size}-${Math.round(clip.duration * 1000)}`, filmed: clip.filmed ?? dated });
  } catch (err) { fail(mine, err, null); }
}

/** Phones switch the screen off after half a minute without a touch, and a page behind a dark screen stops. */
function stayAwake(signal) {
  let lock = null;
  const ask = async () => {
    if (document.hidden || signal.aborted) return;
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    if (signal.aborted) lock?.release();
  };
  document.addEventListener('visibilitychange', ask, { signal });
  signal.addEventListener('abort', () => lock?.release());
  ask();
}

/** One analysis: its page, its progress and a way to stop it. */
function startJob() {
  const mine = { stop: new AbortController(), awake: new AbortController() };
  stayAwake(mine.awake.signal);
  const page = workingPage({ profile, change: () => { keep(); mine.store?.(); }, cancel: () => { const { guest } = mine; letGo(); if (guest) return openSaved(guest); to('home'); } });
  mine.page = page.el;
  mine.progress = (news) => { if (job === mine) page.progress(news, mine.width); };
  mine.open = (clip) => { mine.clip = clip; mine.width = clip.width; page.shape(clip.width, clip.height); };
  mine.finish = (then) => { mine.awake.abort(); keep(); page.ready(then); };
  job = mine;
  return mine;
}

async function analyse(mine, source, { take, moments } = {}) {
  const { clip } = source;
  mine.open(clip);
  let live = { clip, source };
  try {
    const { trackClip } = await import('./track.js').catch(() => { throw new Error('model_download'); }); // the big library loads only when needed
    const seen = await trackClip(clip, { onProgress: mine.progress, signal: mine.stop.signal, swing: take, moments });
    if (job !== mine) return clip.close();
    live = { clip, source, frames: seen.frames, fps: seen.fps, swings: seen.swings, index: seen.swing, processor: seen.processor, redo: moments ? { moments } : {} };
    await land(live, mine);
    keepLibrary();
  } catch (err) { fail(mine, err, live); }
}

/**
 * The very first swing can be read before the service worker is ready, and then the library
 * went past it. Ask for it once more, so the app really works at the range afterwards.
 */
let asked = false;
function keepLibrary() {
  if (asked) return;
  asked = true;
  navigator.serviceWorker?.ready.then(() => Promise.all(['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm'].map((f) => fetch(`vendor/mediapipe/${f}`)))).catch(() => {});
}

/** Reads the numbers and opens the report, or says why it will not. */
async function land(live, mine) {
  const read = readSwing(live.frames, { heightCm: profile.heightCm, ...live.redo });
  if (read.quality.stop.length) {
    const reason = read.quality.stop[0], known = Object.fromEntries(Object.entries(read.poses).map(([k, p]) => [k, { t: p.t, points: p.image }]));
    throw Object.assign(new Error(reason), { reason, known });
  }
  const swing = await makeRecord(read, live, profile);
  if (job !== mine) return live.clip.close(); // cancelled in the meantime
  if (mine.guest) return landGuest(mine, { ...swing, guest: true, id: `guest-${swing.id}` }, live);
  mine.store = () => save({ ...swing, club: profile.club }); // at once: "Show my swing" may never be tapped, and nothing waits for the disk
  mine.store();
  mine.finish(() => {
    job = null;
    open = { swing: { ...swing, club: profile.club }, live };
    save(open.swing); // again, because the club may have been answered since
    logFilm(open.swing);
    if (tab() === 'swing') return to('report');
    screen = 'report'; // reading another page: do not pull them away, but show there what the new swing changed
    if (!document.querySelector('dialog[open]')) render({ top: false }); // a sheet draws the page when it closes
    toast('Your swing is ready', { label: 'Show it', run: () => openSaved(swing.id) });
  });
}

/** Another golfer's swing: kept only when it can be compared, and never in the way of what the golfer does now. */
async function landGuest(mine, theirs, live) {
  const own = swings.find((s) => s.id === mine.guest);
  if (own?.view === theirs.view) await save(theirs);
  const compare = () => { openSaved(mine.guest); setTimeout(() => compareWith(theirs, 'Another golfer'), 60); }; // the page below is drawn first
  mine.finish(() => {
    job = null;
    live.clip.close();
    if (tab() === 'swing' && !document.querySelector('dialog[open]')) return compare();
    screen = 'home';
    toast('The other swing is ready', { label: 'Compare', run: compare });
  });
}

function fail(mine, err, live) {
  mine.awake.abort();
  if (job !== mine || err.name === 'AbortError') return live?.clip.close(); // cancelled, or another video took over
  const reason = err.reason ?? (err.message === 'model_download' || navigator.onLine === false ? 'model_download' : 'unknown');
  if (reason === 'unknown') console.error(err);
  const frames = live?.frames ?? err.rough;
  // When we only picked the wrong moments, the golfer can point them out.
  const canMark = frames && ['no_swing', 'not_clean', 'starts_late', 'bad_order'].includes(reason);
  if (live && !canMark) live.clip.close();
  job = null;
  open = { reason, file: mine.file, guest: mine.guest, live: canMark ? { ...live, frames, known: err.known ?? {} } : null };
  if (tab() === 'swing') return to('trouble');
  screen = 'trouble';
  toast('That video did not work', { label: 'Show why', run: () => to('trouble') });
}

async function save(swing) {
  if (swing.sample) return;
  swings = [...swings.filter((s) => s.id !== swing.id), swing].sort((a, b) => a.at - b.at);
  if (!await putSwing(swing)) toast('This swing could not be saved on this device. It is gone when you close the page.');
}

/** The drawn golfer needs no body model, never fails and is never saved. */
async function sample(view) {
  const running = job, before = open, live = { ...openSample(view), swings: [0], index: 0, redo: {}, source: { key: `sample-${view}`, filmed: Date.now() } };
  const swing = await makeRecord(live.dress(readSwing(live.measured, { heightCm: profile.heightCm })), live, profile);
  if (job !== running || open !== before) return; // something else was opened meanwhile
  letGo();
  open = { swing, live };
  to('report');
}

function latest() {
  const last = own().at(-1);
  if (last) openSaved(last.id);
}

function openSaved(id) {
  const swing = swings.find((s) => s.id === id);
  if (!swing) return render();
  if (job) { to('working'); return toast('Your new swing comes first. It is still being read.'); }
  if (open?.swing?.id !== id) { letGo(); open = { swing, live: null }; }
  to('report');
}

async function remove(id) {
  const gone = swings.find((s) => s.id === id);
  if (!gone) return;
  swings = swings.filter((s) => s !== gone);
  await dropSwing(id);
  const own = tab() === 'swing' && open?.swing?.id === id;
  if (open?.swing?.id === id) { letGo(); screen = 'home'; }
  render({ top: own });
  toast('Swing deleted', { label: 'Undo', focus: true, run: async () => { await save(gone); render({ top: false }); } });
}

const troubleDoes = {
  pick: () => (open?.guest ? rivals.click() : pick()),
  again: () => begin(open.file, open.guest),
  read(moments) {
    const { live, guest } = open, mine = startJob();
    mine.guest = guest;
    open = null;
    to('working');
    analyse(mine, live.source ?? { clip: live.clip, key: `hand-${Date.now()}`, filmed: Date.now() }, { moments });
  },
};

/** The golfer moves a key moment that we got wrong. */
function setMoments() {
  const { swing, live } = open, { poses, found } = swing;
  const known = { address: { t: poses.address.t }, top: { t: found.events.top }, impact: { t: found.events.impact }, ...(found.events.finish !== null && { finish: { t: found.events.finish } }) };
  const back = () => { screen = 'report'; render(); };
  return momentsPage({ live, known, back, onread: async (moments) => { screen = 'report'; await redo({ moments }); scrollTo({ top: 0 }); } });
}

// ---------------------------------------------------------------- what the buttons do

async function redo(change) {
  const shown = open, { live } = shown, before = live.redo;
  if (!change.moments) shown.look = null;
  live.redo = { ...live.redo, ...change };
  shown.stage?.close(); // the old picture may show other moments than the new numbers
  shown.stage = null;
  try {
    const read = readSwing(live.measured ?? live.frames, { heightCm: profile.heightCm, ...live.redo });
    if (read.quality.stop.length) throw new Error('not_clean');
    const swing = { ...await makeRecord(live.dress?.(read) ?? read, live, profile), club: shown.swing.club };
    if (open !== shown) return;
    shown.swing = swing;
    follow(swing);
    await save(swing);
  } catch {
    if (open !== shown) return;
    toast('That does not fit a golf swing, so we kept the numbers from before.');
    live.redo = before;
  }
  if (open === shown) render({ top: false });
}

/** A plan that began with this swing follows when its club or hand is corrected. */
function follow(swing) {
  const { focus } = settings;
  if (focus?.from === swing.id) keep({ focus: { ...focus, club: swing.club, handed: swing.setup.handed } });
}

/** The third session ends with filming, so a new clip of the same swing completes it. */
function logFilm(swing) {
  const { focus } = settings;
  if (!focus || swing.sample || focus.done.length % 3 !== 2 || focus.view !== swing.view || focus.club !== swing.club || swing.at <= focus.done.at(-1).at) return;
  keep({ focus: { ...focus, done: [...focus.done, { at: swing.at }], ticks: [] } });
  toast('Third session logged. Week done.');
}

function startWork(f, root = null) {
  const { swing } = open, { focus } = settings;
  if (focus?.fault !== f.id || focus.view !== swing.view || focus.club !== swing.club) {
    if (focus?.done.length) keep({ past: [...settings.past, { fault: focus.fault, since: focus.since, until: Date.now() }] });
    keep({ focus: { fault: f.id, metric: f.proof[0].id, view: swing.view, club: swing.club, handed: swing.setup.handed, since: Date.now(), from: swing.id, root, done: [], ticks: [] } });
    if (focus) toast('Switched to a new fix', { label: 'Undo', run: () => { keep({ focus }); render(); } });
  }
  go('practice');
}

/** This fix is done: put it on the list of old ones and make room for the next. */
function closeFix() {
  const { focus } = settings;
  keep({ past: [...settings.past, { fault: focus.fault, since: focus.since, until: Date.now(), fixed: true }], focus: null });
}

function giveFile(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const changed = () => { keep(); render({ top: false }); };

const about = () => aboutSheet(profile, () => keep(), changed);

// ---------------------------------------------------------------- two swings side by side

const rivals = h('input', { type: 'file', accept: 'video/*', hidden: true, onchange: () => { const [file] = rivals.files; rivals.value = ''; if (file) begin(file, open?.swing?.id ?? open?.guest ?? null); } });
document.body.append(rivals);

const chooseAnother = () => chooseRival({ swing: open.swing, swings, on: { compareVideo: () => rivals.click(), compareGoose, compareWith: (s) => compareWith(s, s.guest ? 'Another golfer' : 'You then') } });
function compareWith(theirs, name) {
  if (theirs && open?.swing) compareSheet({ mine: fit(open.swing), theirs: fit(theirs), name, units: profile.units, body: body(), on: { compare: chooseAnother, drop: theirs.guest && swings.some((s) => s.id === theirs.id) && (() => remove(theirs.id)) } });
}
/** The goose with a tidy swing, from the same side and as tall as the golfer. */
async function compareGoose() {
  const { view } = open.swing, live = { ...openSample(view, { handed: open.swing.setup.handed }), index: 0, source: { key: 'goose', filmed: Date.now() } };
  compareWith(await makeRecord(live.dress(readSwing(live.measured, { heightCm: profile.heightCm })), live, profile), 'The goose');
}

const reportDoes = {
  compare: chooseAnother,
  pick, sample, about, changed, redo,
  finish: () => { closeFix(); render(); },
  practice: () => go('practice'),
  work: startWork,
  byHand: () => { screen = 'moments'; render(); },
  take: (i) => { const { live, stage } = open, mine = startJob(); stage.close(); open = null; to('working'); analyse(mine, live.source, { take: i }); },
  club: async (club) => { profile.club = club; keep(); open.swing = { ...open.swing, club }; follow(open.swing); await save(open.swing); render({ top: false }); },
  answer: (id, value) => { profile.checks = { ...profile.checks, [id]: value }; keep(); },
  root: (fault, id) => { const { [fault]: _, ...rest } = profile.roots ?? {}; profile.roots = id ? { ...rest, [fault]: id } : rest; if (settings.focus?.fault === fault) keep({ focus: { ...settings.focus, root: id } }); changed(); },
  drop: () => remove(open.swing.id),
  async savePicture(blob) {
    const file = new File([blob], 'my-swing.jpg', { type: 'image/jpeg' });
    const phone = matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] });
    if (!phone) return giveFile(blob, file.name);
    await navigator.share({ files: [file] }).catch((err) => { if (err.name !== 'AbortError') giveFile(blob, file.name); });
  },
};

const practiceDoes = {
  pick, latest, about,
  tick: (ticks) => keep({ focus: { ...settings.focus, ticks } }),
  done: () => {
    const { focus } = settings, done = [...focus.done, { at: Date.now() }];
    keep({ focus: { ...focus, done, ticks: [] } });
    render();
    toast(done.length % 3 === 0 ? 'Week done. Leave a day before the next session.' : 'Session logged. Leave a day before the next one.', { label: 'Undo', run: () => { keep({ focus }); render(); } });
  },
  finish: () => { closeFix(); latest(); },
  stop: () => { const old = settings.focus; keep({ focus: null }); render(); toast('Stopped', { label: 'Undo', focus: true, run: () => { keep({ focus: old }); render(); } }); },
};

const loader = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
  const [file] = loader.files;
  loader.value = '';
  if (!file) return;
  try { const n = await importAll(file); swings = await allSwings(); render(); toast(`${n} ${n === 1 ? 'swing' : 'swings'} added`); }
  catch { toast('That file is not a C-swing copy.'); }
} });
document.body.append(loader);

const progressDoes = {
  pick, about,
  open: openSaved,
  finish: () => { closeFix(); latest(); },
  firstFix(swing) {
    const [f] = triage(swing, { club: swing.club, miss: profile.miss, body: body() });
    return f ? sidesIn(faultById(f.id).title, swing.setup.handed) : 'No clear fault';
  },
  exportAll: async () => giveFile(await exportAll(), `c-swing-${new Date().toISOString().slice(0, 10)}.json`),
  importAll: () => loader.click(),
  dropAll: async () => {
    if (!confirm('Delete every swing and all settings on this device? This cannot be undone.')) return;
    letGo();
    await dropAll();
    swings = [];
    screen = 'home';
    render();
  },
};

// ---------------------------------------------------------------- start

addEventListener('hashchange', () => {
  leaving = false;
  if (!location.hash && screen !== 'home') { letGo(); screen = 'home'; } // the Back button
  render();
});
// A hash of its own would open the Swing page
document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); root.focus(); });
document.querySelector('.brand').addEventListener('click', (e) => { e.preventDefault(); start(); });
document.querySelector('.import').addEventListener('click', pick);
nav[0].addEventListener('click', (e) => { if (tab() === 'swing') { e.preventDefault(); start(); } });

/** Back to the start of the Swing tab: the latest swing, or the first page. */
function start() {
  if (job && tab() === 'swing') return;
  const last = own().at(-1);
  if (tab() === 'swing' && screen === 'report' && last && open?.swing?.id === last.id) return scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' });
  if (job) return to('working');
  letGo();
  to('home');
}

// The whole page takes a dropped video.
const hasFile = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
let over = 0;
addEventListener('dragenter', (e) => { if (hasFile(e)) { e.preventDefault(); over++; document.body.classList.add('dropping'); } });
addEventListener('dragover', (e) => { if (hasFile(e)) e.preventDefault(); });
addEventListener('dragleave', (e) => { if (hasFile(e) && --over <= 0) { over = 0; document.body.classList.remove('dropping'); } });
addEventListener('drop', (e) => {
  if (!hasFile(e)) return;
  e.preventDefault();
  over = 0;
  document.body.classList.remove('dropping');
  const [file] = e.dataTransfer.files;
  // Dropped on the sheet that asks for somebody to compare with, it is that somebody.
  if (file) begin(file, document.querySelector('dialog .rivals') ? open?.swing?.id ?? null : null);
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// A database that takes its time, or never answers, must not leave a blank page.
const kept = allSwings().catch(() => []);
swings = await Promise.race([kept, new Promise((r) => setTimeout(r, 1200, []))]);
render();
kept.then((list) => {
  const late = list.filter((s) => !swings.some((mine) => mine.id === s.id));
  if (!late.length) return;
  swings = [...swings, ...late].sort((a, b) => a.at - b.at);
  if (screen !== 'working') render({ top: false });
});
