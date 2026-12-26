// Opens a local video and steps through it frame by frame. The file never leaves
// the device: the browser reads it straight from disk.

export class ClipError extends Error {
  constructor(reason) { super(reason); this.name = 'ClipError'; this.reason = reason; }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Safari, and every browser on an iPhone, can report "seeked" up to a tenth of a second
// before the new picture is really there. There we also wait for the picture itself.
const LATE_PICTURE = 'requestVideoFrameCallback' in (globalThis.HTMLVideoElement?.prototype ?? {})
  && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent);

function once(el, good, ms) {
  return new Promise((resolve, reject) => {
    let slept = document.hidden, timer = setTimeout(late, ms);
    const sleep = () => { slept = true; };
    document.addEventListener('visibilitychange', sleep);
    function late() {
      if (!slept) return finish(() => reject(new ClipError('unreadable')));
      // Time behind a dark screen does not count: give the video its full time again.
      slept = document.hidden;
      timer = setTimeout(late, ms);
    }
    const ok = () => finish(resolve);
    const bad = () => finish(() => reject(new ClipError('unreadable')));
    function finish(then) {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sleep);
      el.removeEventListener(good, ok);
      el.removeEventListener('error', bad);
      then();
    }
    el.addEventListener(good, ok);
    el.addEventListener('error', bad);
  });
}

/** @param {File|Blob} file */
export async function openVideo(file) {
  const url = URL.createObjectURL(file);
  const el = document.createElement('video');
  el.muted = true;
  el.playsInline = true;
  el.preload = 'auto';
  el.src = url;
  try {
    if (el.readyState < 1) await once(el, 'loadedmetadata', 20000);
    // iPhones load no picture before a play request, so ask first and only then wait for one.
    const picture = el.readyState < 2 ? once(el, 'loadeddata', 20000) : null;
    picture?.catch(() => {}); // handled below, this only keeps the console quiet
    await Promise.race([el.play().then(() => el.pause()).catch(() => {}), wait(1500)]);
    el.pause();
    if (el.readyState < 2) el.currentTime = 0.001; // play was refused (Low Power Mode): a seek loads it too
    await picture;
    if (!el.videoWidth) throw new ClipError('unreadable');
    // Clips recorded in a browser do not know their own length until asked.
    if (!Number.isFinite(el.duration)) {
      el.currentTime = 1e7;
      await Promise.race([once(el, 'seeked', 5000), wait(5000)]);
    }
    if (!Number.isFinite(el.duration) || el.duration < 0.3) throw new ClipError('too_short');
  } catch (err) {
    el.removeAttribute('src');
    el.load();
    URL.revokeObjectURL(url);
    throw err instanceof ClipError ? err : new ClipError('unreadable');
  }

  const facts = await readFacts(file).catch(() => ({}));
  let shown = -1, misses = 0;

  async function jump(t) {
    const goal = Math.min(Math.max(t, 0), Math.max(0, el.duration - 0.001));
    if (Math.abs(shown - goal) < 1e-5 && el.readyState >= 2) return;
    if (Math.abs(el.currentTime - goal) > 1e-6 || el.readyState < 2) {
      const landed = once(el, 'seeked', 8000);
      const picture = LATE_PICTURE && new Promise((there) => {
        const look = (_, { mediaTime }) => (Math.abs(mediaTime - goal) < 0.05 ? there() : el.requestVideoFrameCallback(look));
        el.requestVideoFrameCallback(look);
      });
      el.currentTime = goal;
      await landed;
      if (picture) {
        // Not every version tells us. After a few misses wait only briefly, or a clip takes minutes.
        const told = await Promise.race([picture.then(() => true), wait(misses > 4 ? 30 : 120)]);
        misses = told ? 0 : misses + 1;
      }
    }
    for (let i = 0; el.readyState < 2 && i < 50; i++) await wait(10);
    shown = goal;
  }

  // One video can only be at one moment. The picture on screen and the key pictures we keep
  // both use it, so they take turns and never get each other's frame.
  let line = Promise.resolve();
  const inTurn = (work) => {
    const mine = line.then(work);
    line = mine.catch(() => {});
    return mine;
  };

  return {
    kind: 'video',
    width: el.videoWidth,
    height: el.videoHeight,
    duration: el.duration,
    fps: facts.fps ?? null,
    filmed: facts.filmed ?? null,
    seek: (t) => inTurn(() => jump(t)),
    /** Draws the frame at time t into a canvas of size w by h. */
    draw: (ctx, t, w, h) => inTurn(async () => {
      await jump(t);
      ctx.drawImage(el, 0, 0, w, h);
    }),
    close() {
      el.removeAttribute('src');
      el.load();
      el.dispatchEvent(new Event('error')); // whoever still waits for a picture can stop waiting
      URL.revokeObjectURL(url);
    },
  };
}

/**
 * What browsers do not tell us, read from the index of an MP4 or MOV file:
 *   fps     the real frame rate. It matters, because tempo is counted in frames
 *   filmed  when it was filmed, in milliseconds. An iPhone gives every picked video the
 *           time of picking as its date, so the date of the file says nothing there
 * Both can be missing. Other formats give an empty answer.
 */
export async function readFacts(file) {
  const moov = await readIndex(file);
  return moov ? { fps: frameRate(moov), filmed: filmedAt(moov) } : {};
}

/** The "moov" box: a table of contents, without any picture. */
async function readIndex(file) {
  const head = async (at, n) => new DataView(await file.slice(at, at + n).arrayBuffer());
  let at = 0, moov = null;
  for (let guard = 0; at + 8 <= file.size && guard < 64; guard++) {
    const v = await head(at, 16);
    let size = v.getUint32(0);
    const type = tag(v, 4);
    if (!/^[\x20-\x7e]{4}$/.test(type)) return null;
    if (size === 1) size = Number(v.getBigUint64(8));
    if (size === 0) size = file.size - at;
    if (size < 8) return null;
    if (type === 'moov') {
      if (size > 64e6) return null;
      moov = await head(at, size);
      break;
    }
    at += size;
  }
  return moov;
}

function filmedAt(moov) {
  const sane = (ms) => (ms > Date.UTC(2005, 0) && ms < Date.now() + 864e5 ? ms : null);
  // Apple writes the real moment as text. The number in the header can be the time of a copy.
  const text = new TextDecoder('latin1').decode(moov), apple = text.match(/(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)([+-]\d\d):?(\d\d)/);
  if (apple) return sane(Date.parse(`${apple[1]}${apple[2]}:${apple[3]}`));
  const mvhd = children(moov, 8, moov.byteLength).find((b) => b.type === 'mvhd');
  if (!mvhd) return null;
  const since1904 = moov.getUint8(mvhd.from) === 1 ? Number(moov.getBigUint64(mvhd.from + 4)) : moov.getUint32(mvhd.from + 4);
  return sane((since1904 - 2082844800) * 1000);
}

function frameRate(moov) {
  for (const trak of children(moov, 8, moov.byteLength).filter((b) => b.type === 'trak')) {
    const mdia = inside(moov, trak, 'mdia');
    const hdlr = mdia && inside(moov, mdia, 'hdlr');
    if (!hdlr || tag(moov, hdlr.from + 8) !== 'vide') continue;
    const mdhd = inside(moov, mdia, 'mdhd');
    const minf = inside(moov, mdia, 'minf');
    const stbl = minf && inside(moov, minf, 'stbl');
    const stts = stbl && inside(moov, stbl, 'stts');
    if (!mdhd || !stts) return null;
    const scale = moov.getUint32(mdhd.from + (moov.getUint8(mdhd.from) === 1 ? 20 : 12));
    let frames = 0, ticks = 0;
    const rows = moov.getUint32(stts.from + 4);
    for (let i = 0; i < rows && stts.from + 8 + i * 8 + 8 <= stts.to; i++) {
      const n = moov.getUint32(stts.from + 8 + i * 8);
      frames += n;
      ticks += n * moov.getUint32(stts.from + 12 + i * 8);
    }
    const fps = (frames * scale) / ticks;
    return Number.isFinite(fps) && fps > 1 && fps < 2000 ? fps : null;
  }
  return null;
}

const tag = (v, at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));

function children(v, from, to) {
  const list = [];
  while (from + 8 <= to) {
    let size = v.getUint32(from), skip = 8;
    if (size === 1) { size = Number(v.getBigUint64(from + 8)); skip = 16; }
    if (size < 8) break;
    list.push({ type: tag(v, from + 4), from: from + skip, to: Math.min(from + size, to) });
    from += size;
  }
  return list;
}

const inside = (v, box, type) => children(v, box.from, box.to).find((b) => b.type === type);
