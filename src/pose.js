// Body tracking with Google's MediaPipe pose model, running inside the browser.
//
// The library in vendor/ is version 0.10.35 on purpose: it is the last release before
// MediaPipe started to send usage statistics to Google. On top of that, the security
// policy in index.html blocks every address except the one that serves the model file.

import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const LOCAL_MODEL = new URL('../vendor/mediapipe/pose_landmarker_full.task', import.meta.url).href;
const GOOGLE_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const CACHE = 'pose-model-v1';

let bytes = null, tell = () => {};

/** Gets the model once, then keeps it on the device so the app works at the range. */
function fetchModel(onProgress = () => {}) {
  tell = onProgress; // a second import during the first download watches the same one
  bytes ??= load((share) => tell(share)).catch((err) => { bytes = null; throw err; });
  return bytes;
}

async function load(onProgress) {
  const store = 'caches' in globalThis ? await caches.open(CACHE).catch(() => null) : null;
  const kept = await store?.match(GOOGLE_MODEL).catch(() => null);
  if (kept) { onProgress(1); return new Uint8Array(await kept.arrayBuffer()); }

  let res = await fetch(LOCAL_MODEL).catch(() => null);
  // Some hosts answer a missing file with their first page and status 200.
  if (!res?.ok || /html/.test(res.headers.get('Content-Type') ?? '')) res = await fetch(GOOGLE_MODEL).catch(() => null);
  if (!res?.ok) throw new Error('model_download');

  const total = Number(res.headers.get('Content-Length')) || 9398198;
  const parts = [];
  let got = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read().catch(() => { throw new Error('model_download'); });
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress(Math.min(0.99, got / total));
  }
  const out = new Uint8Array(got);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  if (got < 5e6) throw new Error('model_download'); // the model is 9 MB: never keep an error page or half a file
  await store?.put(GOOGLE_MODEL, new Response(out.slice(), { headers: { 'Content-Type': 'application/octet-stream' } })).catch(() => {});
  onProgress(1);
  return out;
}

// iPhones and iPads can take 15 seconds to warm up the graphics chip for this model,
// while their processor starts at once.
const { userAgent = '', platform = '', maxTouchPoints = 0 } = globalThis.navigator ?? {}; // Node 20 has none, and the tests load this file
const APPLE_TOUCH = /iP(hone|ad|od)/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);

/**
 * Opens a tracker for one clip. `processor` is 'GPU' or 'CPU'; when the graphics
 * card refuses we quietly use the processor instead.
 */
export async function openTracker({ onProgress, processor = APPLE_TOUCH ? 'CPU' : 'GPU' } = {}) {
  const model = await fetchModel(onProgress);
  const folder = new URL('../vendor/mediapipe/wasm', import.meta.url).href, files = await FilesetResolver.forVisionTasks(folder);
  const make = (delegate) => PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    canvas: document.createElement('canvas'), // without its own canvas some iPhones refuse to start
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  let used = processor, task;
  try { task = await make(processor); } catch {
    used = 'CPU';
    task = await make('CPU').catch(async (err) => {
      // With a weak signal the big program file is what fails. Say that, not "something went wrong".
      const there = await fetch(`${folder}/vision_wasm_internal.wasm`, { method: 'HEAD' }).then((r) => r.ok, () => false);
      throw there ? err : new Error('model_download');
    });
  }

  let clock = 0;
  return {
    processor: used,
    /**
     * Finds the golfer in a canvas. Returns { image, world } or null.
     * The model has a built in live video filter that lags behind fast hands. Telling
     * it that a long time passed between frames switches the filter off; we smooth
     * later, without lag.
     */
    find(canvas, width, height) {
      clock += 100000;
      const r = task.detectForVideo(canvas, clock);
      const image = r.landmarks?.[0], world = r.worldLandmarks?.[0];
      if (!image || !world) return null;
      return {
        image: image.map((p) => ({ x: p.x * width, y: p.y * height, z: p.z * width, v: p.visibility ?? 1 })),
        world: world.map((p, i) => ({ x: p.x, y: p.y, z: p.z, v: image[i].visibility ?? 1 })),
      };
    },
    close() { try { task.close(); } catch { /* the report is already done */ } },
  };
}
