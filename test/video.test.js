// Opening a video, with stand ins for the browser. iPhones behave differently from
// computers here, and most people will not have one at hand when they change this file.

import test from 'node:test';
import assert from 'node:assert/strict';

const soon = (work) => setTimeout(work, 5);

/** A video element that, like on an iPhone, shows no picture before play() or a seek. */
class PhoneVideo extends EventTarget {
  readyState = 0;
  videoWidth = 0;
  duration = NaN;
  #at = 0;
  constructor({ refusesPlay = false, broken = false } = {}) { super(); Object.assign(this, { refusesPlay, broken }); }
  #tell(name) { this.dispatchEvent(new Event(name)); }
  #picture() { if (this.readyState < 2) { this.readyState = 4; this.#tell('loadeddata'); } }
  set src(_) {
    soon(() => {
      if (this.broken) return this.#tell('error');
      Object.assign(this, { readyState: 1, videoWidth: 1080, videoHeight: 1920, duration: 4 });
      this.#tell('loadedmetadata');
    });
  }
  play() {
    if (this.refusesPlay) return Promise.reject(new DOMException('Low Power Mode', 'NotAllowedError'));
    return new Promise((done) => soon(() => { this.#picture(); done(); }));
  }
  pause() {}
  load() {}
  removeAttribute() {}
  get currentTime() { return this.#at; }
  set currentTime(t) { this.#at = t; soon(() => { this.#picture(); this.#tell('seeked'); }); }
}

let next = null;
globalThis.document = Object.assign(new EventTarget(), { hidden: false, createElement: () => next });
const { openVideo, readFacts } = await import('../src/video.js');
const file = new Blob([new Uint8Array(64)], { type: 'video/mp4' });

for (const [name, options] of [['plays when asked', {}], ['refuses to play', { refusesPlay: true }]]) {
  test(`opens on a phone that ${name}`, { timeout: 3000 }, async () => {
    next = new PhoneVideo(options);
    const started = Date.now(), clip = await openVideo(file);
    assert.deepEqual([clip.width, clip.height, clip.duration], [1080, 1920, 4]);
    assert.ok(Date.now() - started < 2500);
    await clip.seek(2);
    assert.equal(next.currentTime, 2);
    clip.close();
  });
}

test('two users of one video never get each other\'s picture', { timeout: 3000 }, async () => {
  next = new PhoneVideo();
  const el = next, clip = await openVideo(file), got = [];
  const paper = (name) => ({ drawImage: () => got.push([name, el.currentTime]) });
  await Promise.all([clip.draw(paper('a'), 1, 9, 16), clip.draw(paper('b'), 3, 9, 16), clip.draw(paper('c'), 2, 9, 16)]);
  assert.deepEqual(got, [['a', 1], ['b', 3], ['c', 2]]);
});

test('a video the browser cannot read is refused with a reason', { timeout: 3000 }, async () => {
  next = new PhoneVideo({ broken: true });
  await assert.rejects(openVideo(file), { reason: 'unreadable' });
});

const box = (type, ...parts) => { const body = Buffer.concat(parts), head = Buffer.alloc(8); head.writeUInt32BE(8 + body.length); head.write(type, 4, 'latin1'); return Buffer.concat([head, body]); };
const words = (...n) => { const b = Buffer.alloc(4 * n.length); n.forEach((v, i) => b.writeUInt32BE(v, 4 * i)); return b; };
const film = ({ created = 0, more = Buffer.alloc(0) } = {}) => {
  const hdlr = box('hdlr', words(0, 0), Buffer.from('vide'), words(0, 0, 0)), mdhd = box('mdhd', words(0, 0, 0, 600, 2400));
  const stts = box('stts', words(0, 2, 480, 2, 480, 3)); // 960 pictures in 2400 ticks of 1/600 s
  return new Blob([box('ftyp', words(0)), box('moov', box('mvhd', words(0, created, 0, 600, 2400)), box('trak', box('mdia', mdhd, hdlr, box('minf', box('stbl', stts)))), more)]);
};

test('frame rate and date come from the file, and junk gives nothing', async () => {
  const day = Date.UTC(2026, 5, 3, 9, 30);
  assert.deepEqual(await readFacts(film({ created: day / 1000 + 2082844800 })), { fps: 240, filmed: day });
  assert.deepEqual(await readFacts(film()), { fps: 240, filmed: null }, 'no date in the file');
  // An iPhone copy: the header has the time of the copy, the text has the real moment.
  const apple = await readFacts(film({ created: 3.9e9, more: box('meta', Buffer.from('com.apple.quicktime.creationdate 2026-06-03T11:30:00+0200')) }));
  assert.equal(apple.filmed, day);
  assert.deepEqual(await readFacts(new Blob([new Uint8Array(200)])), {});
});
