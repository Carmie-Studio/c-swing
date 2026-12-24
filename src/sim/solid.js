// Solid shapes with flat cartoon colors: one plain color, one darker tone where the light does not
// reach, and a thin edge in a soft color. The parts of a figure hide each other the way real things
// do, so a club that runs behind a neck is always drawn behind it, from every side.
//
// WebGL 2 does the painting on a hidden canvas and the result is put on the page. A browser without
// it gets the same shapes painted from the far ones to the near ones, a little slower.

import { V, add, sub, mul, cross, dot, len, unit, lerp } from './shapes.js';

const TWO_PI = Math.PI * 2, STRIDE = 9; // place 3, direction 3, then three colors in one number each

const circles = {};
/** Cosine and sine of evenly spaced angles, worked out once. */
const circle = (n) => (circles[n] ??= { cos: Array.from({ length: n }, (_, i) => Math.cos((i / n) * TWO_PI)), sin: Array.from({ length: n }, (_, i) => Math.sin((i / n) * TWO_PI)) });

const colors = {};
/** '#rrggbb' and a last byte, as one number in the order a graphics card reads. */
function packed(hex, last) {
  const known = (colors[hex] ??= []);
  return (known[last] ??= ((last << 24) | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0);
}
const hexOf = (n) => `rgb(${n & 255},${(n >> 8) & 255},${(n >> 16) & 255})`;

/** Collects the triangles of one figure. Colors are [light, dark, edge]: leave out dark for a part without shade, and edge for one without an edge. */
export function modeller() {
  let floats = new Float32Array(24000 * STRIDE), words = new Uint32Array(floats.buffer), faces = new Uint32Array(120000), count = 0, corners = 0, normals = new Float32Array(3000);

  function room(points, more) {
    if ((count + points) * STRIDE > floats.length) { const next = new Float32Array(floats.length * 2); next.set(floats); floats = next; words = new Uint32Array(floats.buffer); }
    if (corners + more > faces.length) { const next = new Uint32Array(faces.length * 2); next.set(faces); faces = next; }
  }

  /**
   * A skin over a grid of points: rows of rings.
   * @param rings  [[point, ...], ...]. A ring of one repeated point closes an end
   * @param middles  a point inside each ring, to know which way is out
   * @param paint  a color, or (row) => color
   * @param wide   the edge in tenths of a millimetre
   * @param closed false for a sheet, whose rows do not run around
   */
  function skin(rings, middles, paint, { wide = 60, closed = true } = {}) {
    const rows = rings.length, m = rings[0].length;
    if (normals.length < rows * m * 3) normals = new Float32Array(rows * m * 6);
    let side = 0;
    for (let i = 0; i < rows; i++) {
      const row = rings[i], over = rings[i + 1 < rows ? i + 1 : i], under = rings[i ? i - 1 : 0], q = middles[i];
      for (let j = 0; j < m; j++) {
        const p = row[j], a = row[closed ? (j + 1) % m : Math.min(m - 1, j + 1)], b = row[closed ? (j + m - 1) % m : Math.max(0, j - 1)], c = over[j], d = under[j];
        const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z, vx = c.x - d.x, vy = c.y - d.y, vz = c.z - d.z, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z), k = l > 1e-12 ? 1 / l : 0, o = (i * m + j) * 3;
        normals[o] = x * k; normals[o + 1] = y * k; normals[o + 2] = z * k;
        const t = x * (p.x - q.x) + y * (p.y - q.y) + z * (p.z - q.z);
        if (k) side += t > 0 ? 1 : t < 0 ? -1 : 0;
      }
    }
    const out = side < 0 ? -1 : 1, n = closed ? m : m - 1;
    room(rows * 2 * m, rows * n * 6);
    const write = (i, [light, dark, edge]) => {
      const first = count, A = packed(light, dark ? 255 : 0), B = packed(dark ?? light, 255), E = packed(edge ?? light, edge ? wide : 0);
      let end = null;
      for (let j = 0; j < m; j++) {
        const p = rings[i][j], o = count++ * STRIDE, k = (i * m + j) * 3;
        let x = normals[k] * out, y = normals[k + 1] * out, z = normals[k + 2] * out;
        if (!x && !y && !z) { end ??= unit(sub(middles[i], middles[i === 0 ? 1 : i - 1])); ({ x, y, z } = end); }
        floats[o] = p.x; floats[o + 1] = p.y; floats[o + 2] = p.z; floats[o + 3] = x; floats[o + 4] = y; floats[o + 5] = z;
        words[o + 6] = A; words[o + 7] = B; words[o + 8] = E;
      }
      return first;
    };
    const many = typeof paint === 'function';
    let color = many ? paint(0) : paint, low = write(0, color);
    for (let i = 0; i < rows - 1; i++) {
      if (many && i) { const next = paint(i); if (next !== color) { color = next; low = write(i, color); } }
      const high = write(i + 1, color);
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % m, [r, s, t, u] = [low + j, low + k, high + j, high + k];
        if (out > 0) { faces[corners] = r; faces[corners + 1] = s; faces[corners + 2] = t; faces[corners + 3] = t; faces[corners + 4] = s; faces[corners + 5] = u; } else { faces[corners] = r; faces[corners + 1] = t; faces[corners + 2] = s; faces[corners + 3] = t; faces[corners + 4] = u; faces[corners + 5] = s; }
        corners += 6;
      }
      low = high;
    }
  }

  /** A body from cross sections { c, x, y }: a middle and two half axes. */
  function loft(sections, paint, { segments = 18, ...rest } = {}) {
    const { cos, sin } = circle(segments);
    skin(sections.map(({ c, x, y }) => {
      const ring = new Array(segments);
      for (let j = 0; j < segments; j++) { const p = cos[j], q = sin[j]; ring[j] = { x: c.x + x.x * p + y.x * q, y: c.y + x.y * p + y.y * q, z: c.z + x.z * p + y.z * q }; }
      return ring;
    }), sections.map((s) => s.c), paint, rest);
  }

  /** An egg around c with three half axes. */
  function ball(c, x, y, z, paint, { segments = 18, rows = 10, ...rest } = {}) {
    loft(Array.from({ length: rows + 1 }, (_, i) => { const a = -Math.PI / 2 + (i / rows) * Math.PI, k = i === 0 || i === rows ? 0 : Math.cos(a); return { c: add(c, z, Math.sin(a)), x: mul(x, k), y: mul(y, k) }; }), paint, { segments, ...rest });
  }
  const round = (c, r, paint, rest) => ball(c, V(r, 0, 0), V(0, r, 0), V(0, 0, r), paint, rest);

  /** A soft tube through points, with a radius at each of them. Both ends are round. `paint` gets the way done, 0 to 1. */
  function tube(points, radii, paint, { steps = 5, segments = 14, flat = null, ...rest } = {}) {
    const at = (list, i) => list[Math.max(0, Math.min(list.length - 1, i))], spots = [], size = [], way = [];
    const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < steps + (i === points.length - 2 ? 1 : 0); k++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((o) => at(points, i + o)), [ra, rb, rc, rd] = [-1, 0, 1, 2].map((o) => at(radii, i + o)), t = k / steps;
      spots.push(V(curve(a.x, b.x, c.x, d.x, t), curve(a.y, b.y, c.y, d.y, t), curve(a.z, b.z, c.z, d.z, t)));
      size.push(Math.max(0.0005, curve(ra, rb, rc, rd, t))); way.push((i + t) / (points.length - 1));
    }
    const ahead = spots.map((_, i) => unit(sub(at(spots, i + 1), at(spots, i - 1)))), sections = [], done = [];
    let x = unit(cross(ahead[0], Math.abs(ahead[0].y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)));
    const put = (c, dir, r, w) => { x = unit(sub(x, mul(dir, dot(x, dir)))); const y = cross(dir, x); sections.push({ c, x: mul(x, r), y: mul(y, r) }); done.push(w); };
    const cap = (c, dir, r, sign, w) => { const list = [0, 0.7]; for (const s of sign < 0 ? list : [...list].reverse()) put(add(c, dir, sign * r * Math.sqrt(1 - s * s)), dir, r * s, w); };
    cap(spots[0], ahead[0], size[0], -1, 0);
    spots.forEach((c, i) => put(c, ahead[i], size[i], way[i]));
    cap(spots[spots.length - 1], ahead[spots.length - 1], size[size.length - 1], 1, 1);
    if (flat) for (const s of sections) { const press = (v) => add(v, flat.way, -dot(v, flat.way) * (1 - flat.by)); s.x = press(s.x); s.y = press(s.y); }
    loft(sections, typeof paint === 'function' ? (i) => paint(done[i]) : paint, { segments, ...rest });
  }

  /** A flat board with a soft rim: its outline runs around `c`, `n` is the way it faces. */
  function board(c, outline, n, thick, paint, rest) {
    const at = (k, up) => outline.map((p) => add(lerp(c, p, k), n, up * thick));
    skin([at(0, 0.5), at(0.9, 0.5), at(1, 0.15), at(1, -0.15), at(0.9, -0.5), at(0, -0.5)], [0.5, 0.5, 0, 0, -0.5, -0.5].map((k) => add(c, n, k * thick * 0.5)), paint, rest);
  }

  return { skin, loft, ball, round, tube, board, get mesh() { return { floats, words, faces, count, corners }; }, clear() { count = 0; corners = 0; } };
}

// ---------------------------------------------------------------- painting

/** Where the light comes from, as the camera sees it: right, up, toward us. */
const LIGHT = unit(V(-0.5, 0.62, 0.6)), REACH = 0.02;

const VERTEX = `#version 300 es
in vec3 place, facing; in vec4 light, dark, edge;
uniform vec3 eye, right, up, ahead; uniform vec4 lens; uniform mat3 page; uniform vec2 size; uniform bool rim; uniform float least;
out vec3 n; flat out vec4 a, b;
void main() {
  vec3 p = place;
  if (rim) { float w = edge.a * 0.0255; p += facing * max(w, least) + ahead * (w * 2.6); }
  vec3 d = p - eye; float z = dot(d, ahead);
  vec2 s = (page * vec3(lens.x + lens.z * dot(d, right) / z, lens.y - lens.z * dot(d, up) / z, 1.0)).xy / size;
  gl_Position = vec4((s.x * 2.0 - 1.0) * z, (1.0 - s.y * 2.0) * z, 1.02 * z - 0.4, z);
  if (rim && edge.a == 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  n = vec3(dot(facing, right), dot(facing, up), -dot(facing, ahead));
  a = rim ? vec4(edge.rgb, 0.0) : light; b = dark;
}`;
const PIXEL = `#version 300 es
precision highp float;
in vec3 n; flat in vec4 a, b; uniform vec3 sun; uniform float reach; out vec4 color;
void main() {
  float l = dot(normalize(n), sun) - reach, soft = max(fwidth(l), 1e-4);
  color = vec4(mix(b.rgb, a.rgb, a.a > 0.5 ? clamp(l / soft + 0.5, 0.0, 1.0) : 1.0), 1.0);
}`;

let card = null; // the hidden canvas, shared by every picture on the page
let wait = 0, ever = false; // after a refusal: when to ask again

function graphics() {
  if (card && !card.gl.isContextLost()) return card;
  if (typeof document === 'undefined' || performance.now() < wait) return null;
  card = null;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true, alpha: true, depth: true }), program = gl?.createProgram();
  // A phone takes the graphics card away now and then, so ask again later. A browser that never had one is left alone.
  const refused = () => { wait = ever ? performance.now() + 2000 : Infinity; return null; };
  if (!program) return refused();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PIXEL]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return refused();
  ever = true;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  [['place', 3, 0], ['facing', 3, 12], ['light', 4, 24], ['dark', 4, 28], ['edge', 4, 32]].forEach(([name, n, offset]) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, n, n === 4 ? gl.UNSIGNED_BYTE : gl.FLOAT, n === 4, STRIDE * 4, offset);
  });
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
  const spots = {};
  card = { canvas, gl, at: (name) => (spots[name] ??= gl.getUniformLocation(program, name)) };
  return card;
}

/**
 * Puts a mesh on a canvas, with whatever transform the canvas has right now.
 * @param cam  from camera()
 * @param box  { x0, y0, x1, y1 } around the figure, in the pixels of the camera
 */
export function paintSolid(ctx, cam, mesh, box) {
  const gpu = graphics();
  if (!gpu) { paintSlowly(ctx, cam, mesh); return; }
  const { gl, canvas, at } = gpu, T = ctx.getTransform(), to = (x, y) => [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f];
  const spots = [to(box.x0, box.y0), to(box.x1, box.y0), to(box.x0, box.y1), to(box.x1, box.y1)], xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]);
  const x = Math.max(0, Math.floor(Math.min(...xs))), y = Math.max(0, Math.floor(Math.min(...ys))), w = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs))) - x, h = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys))) - y;
  if (w < 1 || h < 1) return;
  if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
  gl.viewport(0, canvas.height - h, w, h); gl.scissor(0, canvas.height - h, w, h);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.floats.subarray(0, mesh.count * STRIDE), gl.STREAM_DRAW);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.faces.subarray(0, mesh.corners), gl.STREAM_DRAW);
  for (const name of ['eye', 'right', 'up']) gl.uniform3f(at(name), cam[name].x, cam[name].y, cam[name].z);
  gl.uniform3f(at('ahead'), cam.fwd.x, cam.fwd.y, cam.fwd.z);
  gl.uniform4f(at('lens'), cam.width / 2, cam.height / 2, cam.f, 0);
  gl.uniformMatrix3fv(at('page'), false, [T.a, T.b, 0, T.c, T.d, 0, T.e - x, T.f - y, 1]);
  gl.uniform2f(at('size'), w, h);
  gl.uniform3f(at('sun'), LIGHT.x, LIGHT.y, LIGHT.z); gl.uniform1f(at('reach'), REACH);
  gl.uniform1f(at('least'), (0.75 * cam.distance) / (cam.f * Math.sqrt(Math.abs(T.a * T.d - T.b * T.c)) || 1)); // never thinner than a hair
  gl.frontFace(T.a * T.d - T.b * T.c < 0 ? gl.CW : gl.CCW);
  gl.uniform1i(at('rim'), 1); gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, mesh.corners, gl.UNSIGNED_INT, 0);
  gl.uniform1i(at('rim'), 0); gl.cullFace(gl.BACK); gl.drawElements(gl.TRIANGLES, mesh.corners, gl.UNSIGNED_INT, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(canvas, 0, 0, w, h, x, y, w, h);
  ctx.restore();
}

/** The same picture without a graphics card: every triangle that faces us, the far ones first. */
function paintSlowly(ctx, cam, { floats: f, words, faces, count, corners }) {
  const list = [], spots = Array.from({ length: count }, (_, i) => cam.project(V(f[i * STRIDE], f[i * STRIDE + 1], f[i * STRIDE + 2])));
  for (let i = 0; i < corners; i += 3) {
    const three = [faces[i], faces[i + 1], faces[i + 2]], [a, b, c] = three.map((k) => spots[k]), o = three[2] * STRIDE;
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) >= 0) continue;
    const n = V(0, 0, 0);
    for (const k of three) { n.x += f[k * STRIDE + 3]; n.y += f[k * STRIDE + 4]; n.z += f[k * STRIDE + 5]; }
    const lit = !(words[o + 6] >>> 24) || dot(unit(V(dot(n, cam.right), dot(n, cam.up), -dot(n, cam.fwd))), LIGHT) > REACH;
    list.push({ a, b, c, depth: a.depth + b.depth + c.depth, color: words[o + (lit ? 6 : 7)] });
  }
  ctx.lineWidth = 0.7; ctx.lineJoin = 'round';
  for (const { a, b, c, color } of list.sort((p, q) => q.depth - p.depth)) {
    ctx.fillStyle = ctx.strokeStyle = hexOf(color);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
}

/** For tests: how far away the first thing is that a ray through this spot of the picture meets, and its color. */
export function firstHit(cam, { floats: f, words, faces, corners }, x, y) {
  let best = null;
  const way = unit(add(add(cam.fwd, cam.right, (x - cam.width / 2) / cam.f), cam.up, (cam.height / 2 - y) / cam.f));
  for (let i = 0; i < corners; i += 3) {
    const p = (k) => { const o = faces[i + k] * STRIDE; return V(f[o], f[o + 1], f[o + 2]); }, a = p(0), e1 = sub(p(1), a), e2 = sub(p(2), a), h = cross(way, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-12) continue;
    const s = sub(cam.eye, a), u = dot(s, h) / det, q = cross(s, e1), v = dot(way, q) / det, far = dot(e2, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && far > 0 && (!best || far < best.far)) best = { far, color: hexOf(words[faces[i + 2] * STRIDE + 6]) };
  }
  return best;
}
