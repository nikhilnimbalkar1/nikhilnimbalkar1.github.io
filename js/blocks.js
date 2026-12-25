// Building blocks: one set of 3D cubes that rebuilds itself into a new object for each section.
// A section names its object in data-shape; the cubes travel from one object to the next on the GPU.
(() => {
  const canvas = document.getElementById('blocks');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.BLOCKS = { kick() {}, lift() {}, swap() {} };
  if (!gl) { document.documentElement.classList.add('nogl'); return; }

  const small = Math.min(innerWidth, innerHeight) < 600, CAM = 14, FOV = 35 * Math.PI / 180;
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const pal = (...c) => new Float32Array(c.map(hex).flat());

  /* ---------- objects: lists of cubes [x, y, z, size, colour] ---------- */
  // Keep the outer cubes of a w x h x d grid. `at` gives a colour from 0 to 5, or -1 for empty.
  const solid = (w, h, d, cell, at) => {
    const g = new Int8Array(w * h * d), id = (x, y, z) => x + w * (y + h * z), out = [];
    for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[id(x, y, z)] = at(x, y, z) + 1;
    const has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && g[id(x, y, z)];
    for (let z = 0; z < d; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = g[id(x, y, z)]; if (!c) continue;
      if (has(x - 1, y, z) && has(x + 1, y, z) && has(x, y - 1, z) && has(x, y + 1, z) && has(x, y, z - 1) && has(x, y, z + 1)) continue;
      out.push([(x - (w - 1) / 2) * cell, (y - (h - 1) / 2) * cell, (z - (d - 1) / 2) * cell, cell, c - 1]);
    }
    out.w = w * cell; out.h = h * cell; return out;
  };
  const spark = (rate = .16) => Math.random() < rate ? 1 + Math.floor(rnd(5)) : 0;

  const text = (str, font, cols, width, depth) => {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), S = 300;
    const set = () => { x.font = font.replace('$', S); x.letterSpacing = S * .03 + 'px'; };
    set(); c.width = Math.ceil(x.measureText(str).width + S * .5); c.height = Math.ceil(S * 1.8);
    set(); x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(str, c.width / 2, c.height / 2);
    const a = x.getImageData(0, 0, c.width, c.height).data, on = (i, j) => a[((j | 0) * c.width + (i | 0)) * 4 + 3] > 120;
    let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
    for (let j = 0; j < c.height; j += 2) for (let i = 0; i < c.width; i += 2) if (on(i, j)) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    const s = (x1 - x0) / cols, rows = Math.ceil((y1 - y0) / s);
    return solid(cols, rows, depth, width / cols, (i, j) => {
      let n = 0; for (const u of [.2, .5, .8]) for (const v of [.2, .5, .8]) n += on(x0 + (i + u) * s, y1 - (j + v) * s);
      return n >= 5 ? spark() : -1;
    });
  };

  // A laptop and a phone, both with something running on them.
  const screens = () => solid(72, 44, 40, .1, (x, y, z) => {
    const u = x - 54, p = y - 1;
    if (z > 32 && z < 36 && u >= 0 && u < 17 && p >= 0 && p < 32) {
      if (z < 35 || u < 1 || u > 15 || p < 1 || p > 30) return 0;
      if (p > 24) return 1;
      if (p > 2 && p < 7 && u > 2 && u < 14) return 4;
      if (p > 8 && p < 23 && (p - 9) % 5 < 3 && u > 2 && u < 14) return u < 6 ? 2 : u > 6 ? 3 : 5;
      return 5;
    }
    if (x > 59) return -1;
    if (y < 3) return z < 3 ? -1 : y === 2 && z > 7 && z < 21 && x > 4 && x < 55 ? ((x % 3) && (z % 3) ? 5 : 0) : 0;
    if (z > 2 || y < 4) return -1;
    if (z < 2 || x < 2 || x > 57 || y < 6 || y > 41) return 0;
    if (x < 12) return y > 35 ? 2 : y > 14 && y < 33 && (y - 15) % 5 < 2 && x > 3 && x < 10 ? 5 : 3;
    if (y > 35) return y > 37 && y < 40 && x > 14 && x < 34 ? 0 : 5;
    const bar = Math.floor((x - 15) / 7), v = (x - 15) % 7;
    return x > 14 && bar < 6 && v < 5 && y > 8 && y < 9 + [9, 14, 11, 18, 16, 24][bar] ? [4, 1, 4, 2, 4, 1][bar] : 5;
  });

  // Three account books, one on another.
  const books = () => {
    const W = 46, D = 34, T = 9, off = [[0, 0], [5, 3], [2, 6]];
    return solid(52, T * 3 + 2, 42, .092, (x, y, z) => {
      const b = Math.floor(y / (T + .7)); if (b > 2) return -1;
      const h = y - Math.ceil(b * (T + .7)), u = x - off[b][0], v = z - off[b][1];
      if (h < 0 || h >= T || u < 0 || v < 0 || u >= W || v >= D) return -1;
      const cover = h === 0 || h === T - 1 || u < 2;
      if (cover) return h === T - 1 && u > 15 && u < 36 && v > 11 && v < 22 ? 0 : b + 1;
      return u < W - 2 && v > 1 && v < D - 2 ? (h % 2 ? 0 : 4) : -1;
    });
  };

  const dumbbell = () => solid(74, 34, 34, .078, (x, y, z) => {
    const X = Math.abs(x - 36.5), a = Math.abs(y - 16.5), b = Math.abs(z - 16.5), hexa = (r) => Math.max(a * .866 + b * .5, b) < r;
    if (X > 35 && hexa(12)) return 0;
    if (X > 20 && X <= 35 && hexa(X > 33 || X < 22 ? 13.6 : 15)) return X > 26.5 && X < 29.5 ? 2 : 0;
    if (X <= 20) return Math.hypot(a, b) < (X > 18 ? 5.4 : 3.6 + .7 * Math.cos(X / 7)) ? 1 : -1;
    return -1;
  });

  const house = () => solid(48, 48, 40, .098, (x, y, z) => {
    if (y < 2) return 4;
    const u = x - 23.5, f = z - 19.5, wall = Math.abs(u) < 18 && Math.abs(f) < 14, roof = 24 + (19 - Math.abs(f) * 1.08), Y = y;
    if (Math.abs(u) < 21 && Math.abs(f) < 18 && Y > roof - 3.4 && Y <= roof) return 1;
    if (u > 8 && u < 13 && f > -9 && f < -4 && Y > 24 && Y < 45) return 5;
    if (!wall || Y > roof - 3) return -1;
    if (f > 12) {
      if (Math.abs(u) < 4 && Y < 16) return u > 1.5 && u < 3 && Y > 7 && Y < 9 ? 1 : 2;
      if (Math.abs(Math.abs(u) - 11) < 4 && Y > 9 && Y < 18) return Math.abs(Math.abs(u) - 11) < 1 || Math.abs(Y - 13.5) < .8 ? 0 : 3;
    }
    if (Math.abs(u) > 16.5 && Math.abs(Math.abs(f) - 6) < 3.5 && Y > 9 && Y < 18) return 3;
    return 0;
  });

  // An envelope, for the contact section.
  const letter = () => solid(56, 36, 8, .1, (x, y, z) => {
    const u = Math.abs(x - 27.5) / 27.5, flap = 35 - (1 - u) * 20, fold = 15 + u * -15, d = Math.hypot(x - 27.5, y - 16.5);
    if (z > 5 && d < 4.6) return 2;
    if (z > 6 && (Math.abs(y - flap) < 1.1 || (y < 15 && Math.abs(y - fold) < 1.1))) return 1;
    return 0;
  });

  // The three apps' objects together, in chunkier cubes.
  const apps = () => {
    const out = [], add = (list, map, k, dx, dy) => {
      const c = list[0][3] * 2, seen = new Set();
      for (const [x, y, z, , col] of list) {
        const p = [x, y, z].map(v => Math.floor(v / c)), id = p.join();
        if (!seen.has(id)) { seen.add(id); out.push([(p[0] + .5) * c * k + dx, (p[1] + .5) * c * k + dy, (p[2] + .5) * c * k, c * k, map[col]]); }
      }
    };
    add(books(), [0, 1, 2, 4, 0, 5], .56, -1.55, 1.75); add(dumbbell(), [0, 5, 1, 3, 4, 2], .56, 1.5, .1); add(house(), [0, 1, 2, 3, 4, 2], .56, -1.45, -1.65);
    out.w = 6.4; out.h = 6.2; return out;
  };

  const briefcase = () => solid(60, 48, 18, .1, (x, y, z) => {
    const u = Math.abs(x - 29.5), v = Math.abs(z - 8.5);
    if (y > 37) return v < 1.6 && ((u > 7 && u < 10.5 && y < 46) || (u < 10.5 && y > 42 && y < 46)) ? 1 : -1;
    if (u > 28 && (y < 2 || y > 35)) return -1;
    if (v > 7.5 && u < 4 && y > 17 && y < 25) return 1;
    if (y > 20 && y < 22) return 5;
    if (v > 7.5 && u > 17 && u < 20) return 5;
    return u > 27 && (y < 5 || y > 32) ? 1 : 0;
  });

  // A rosette with a star, for certificates.
  const medal = () => solid(46, 62, 12, .1, (x, y, z) => {
    const u = x - 22.5, v = y - 39, d = Math.hypot(u, v), an = Math.atan2(u, v);
    if (d < 20.5 + 1.3 * Math.cos(an * 14)) {
      if (z < 3) return -1;
      if (z < 9) return 1;
      const k = Math.abs(((an / Math.PI * 5 + 11) % 2) - 1) * Math.PI / 5, star = 5.2 / Math.max(.001, Math.sin(k) * .72 + Math.cos(k) * .42);
      if (d < 17 && d > 15) return 5;
      if (d < 15) return d < 13 && d < star ? 0 : z > 10 ? -1 : 2;
      return z > 10 ? -1 : 1;
    }
    const w = Math.abs(u) - 4 - (30 - y) * .28;
    if (y < 30 && z > 3 && z < 7 && Math.abs(w) < 6.2 && y > 3 + (6.2 - Math.abs(w)) * .7) return Math.abs(w) < 2 ? 0 : 3;
    return -1;
  });

  const loose = () => {
    const out = Array.from({ length: small ? 90 : 170 }, () => [rnd(-1, 1), rnd(-1, 1), rnd(-9, -2), rnd(.12, .3), Math.floor(rnd(6))]);
    out.w = out.h = 1; return out;
  };

  /* ---------- program ---------- */
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 v; layout(location=1) in vec3 vn;
  layout(location=2) in vec3 pa; layout(location=3) in vec2 da;
  layout(location=4) in vec3 pb; layout(location=5) in vec2 db;
  layout(location=6) in vec4 s;
  uniform float t, time, aspect, fall, f; uniform vec2 view; uniform vec3 ptr;
  uniform vec4 la, lb, ra, rb; uniform vec3 fa, fb;  // place + scale; yaw, roll, pitch, loose; opacity, layered, sparkle
  uniform vec3 ca[6], cb[6]; uniform float lift[6];
  out vec3 n, col, loc; out float dim;
  vec3 turn(vec3 p, vec4 r){
    float c=cos(r.y), q=sin(r.y); p = vec3(c*p.x-q*p.y, q*p.x+c*p.y, p.z);
    c=cos(r.x); q=sin(r.x); p = vec3(c*p.x+q*p.z, p.y, c*p.z-q*p.x);
    c=cos(r.z); q=sin(r.z); return vec3(p.x, c*p.y-q*p.z, q*p.y+c*p.z);
  }
  vec3 put(vec3 p, vec4 l, vec4 r, vec3 g, int i){
    if (g.y > .5) { p.x += lift[i] * .9; p.z += lift[i] * .9; }
    vec3 a = turn(p, r) * l.w + l.xyz;
    float deep = (${CAM.toFixed(1)} - p.z) / ${CAM.toFixed(1)}, y = mod(p.y * 1.2 - fall * (.55 + s.y) + 1.2, 2.4) - 1.2;
    return mix(a, vec3(p.x * 1.15 * view.x * deep, y * view.y * deep, p.z), r.w);
  }
  void main(){
    float k = clamp(t * 1.6 - s.x * .6, 0., 1.); k = k*k*k*(k*(k*6.-15.)+10.);
    float air = sin(3.14159 * k);
    int ia = int(da.y + .5), ib = int(db.y + .5);
    vec3 p = mix(put(pa, la, ra, fa, ia), put(pb, lb, rb, fb, ib), k);
    p += air * (vec3(s.y - .5, s.z - .5, s.w - .25) * vec3(5., 4., 6.) + .5 * vec3(sin(s.w*30.+k*5.), cos(s.y*30.+k*5.), 0.));
    float set = 1. - mix(ra.w, rb.w, k);
    p.z += set * (1. - air) * .035 * sin(time * 1.6 + p.x * 1.3 + p.y * .8);
    vec2 q = p.xy - ptr.xy; float g = exp(-dot(q,q) * 1.9) * ptr.z * mix(1., .4, mix(ra.w, rb.w, k));
    p.xy += normalize(q + .0001) * g * (.25 + .5 * s.z); p.z += g * 1.9 * s.w;
    float size = mix(la.w * da.x, lb.w * db.x, k);
    float spin = air * 8. * (s.z - .5) + g * 5. * (s.w - .5) + mix(ra.w, rb.w, k) * (time * (.3 + s.y) + s.w * 6.);
    vec4 sp = vec4(spin, spin * .7, spin * .4, 0.);
    vec3 lv = turn(v, sp), ln = turn(vn, sp);
    vec3 o = mix(turn(lv, ra), turn(lv, rb), k); o *= size * .97 * length(v) / max(length(o), .001);
    n = mix(turn(ln, ra), turn(ln, rb), k);
    vec3 A = ca[ia], B = cb[ib];
    int hot = 1 + int(s.y * 4.99);
    A = mix(A, ca[hot], clamp(g * 3. * fa.z, 0., 1.)); B = mix(B, cb[hot], clamp(g * 3. * fb.z, 0., 1.));
    if (fa.y > .5) A *= mix(.62, 1.12, lift[ia]); if (fb.y > .5) B *= mix(.62, 1.12, lift[ib]);
    col = mix(A, B, smoothstep(.3, .7, k)); dim = mix(fa.x, fb.x, k); loc = v * 2.;
    vec3 e = p + o; e.z -= ${CAM.toFixed(1)};
    gl_Position = vec4(e.x * f / aspect, e.y * f, -1.0253 * e.z - 1.0127, -e.z);
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in vec3 n, col, loc; in float dim; out vec4 o;
  void main(){
    vec3 m = normalize(n), l = normalize(vec3(-.42, .78, .62)), a = abs(loc);
    float d = max(dot(m, l), 0.), up = m.y * .5 + .5;
    float mid = max(min(a.x, a.y), min(max(a.x, a.y), a.z)), rim = smoothstep(.80, .93, mid);
    vec3 c = col * (.42 + .22 * up + .56 * d);
    c += (col * .35 + .1) * rim * (.25 + d);
    o = vec4(min(c, 1.) * dim, dim);
  }`;
  const prog = gl.createProgram();
  for (const [ty, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { document.documentElement.classList.add('nogl'); return; }
  gl.useProgram(prog);
  const U = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(prog, k) });

  const mesh = [], idx = [];
  for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
    const b = mesh.length / 6, nn = [0, 0, 0]; nn[ax] = sg;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = sg / 2; p[(ax + 1) % 3] = i / 2; p[(ax + 2) % 3] = j / 2; mesh.push(...p, ...nn); }
    idx.push(...(sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(q => b + q));
  }
  const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const meshB = buf(new Float32Array(mesh)), idxB = buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  const attr = (b, loc, n, stride, off, div) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, div); };

  /* ---------- colour and position of each object ---------- */
  const CORAL = '#ff6a45', GOLD = '#f7b52c', VIOLET = '#6a5cf0', GREEN = '#25a06a', SKY = '#4fb8ec', INK = '#1d1b16', WHITE = '#fffdf7';
  let W = 1, H = 1, wide = true; // half the view's width and height at z = 0
  const side = (o, k = 1) => wide
    ? { x: W * .48, y: H * .04, s: Math.min(W * .9 / o.w, H * 1.5 / o.h) * k }
    : { x: 0, y: H * .56, s: Math.min(W * 1.4 / o.w, H * .5 / o.h) * k };
  const num = '900 expanded $px "Mona Sans"';
  const SHAPES = {
    screens: { make: screens, pal: pal(INK, CORAL, GOLD, VIOLET, GREEN, '#ffffff'), sway: .16, yaw: -.36, pitch: .2,
      at: o => wide ? { x: W * .47, y: H * .06, s: Math.min(W * .76 / o.w, H * 1.3 / o.h) } : { x: 0, y: H * .6, s: Math.min(W * 1.45 / o.w, H * .56 / o.h) } },
    books: { make: books, pal: pal(WHITE, GOLD, CORAL, '#7fd4a4', '#d8d2c0', INK), sway: .22, yaw: -.55, pitch: .6, at: o => side(o, wide ? .8 : .84) },
    dumbbell: { make: dumbbell, pal: pal('#fff3e2', INK, GOLD, SKY, GREEN, VIOLET), sway: .4, yaw: .35, roll: .42, pitch: .25, at: o => side(o, .95) },
    house: { make: house, pal: pal(WHITE, GOLD, CORAL, SKY, '#3fb27c', '#c9583c'), sway: .3, yaw: -.5, pitch: .34, at: o => side(o, wide ? .73 : .9) },
    loose: { make: loose, pal: pal(CORAL, GOLD, SKY, VIOLET, WHITE, GREEN), loose: 1, dim: .42, at: () => ({ x: 0, y: 0, s: 1 }) },
    apps: { make: apps, pal: pal(WHITE, GOLD, CORAL, SKY, GREEN, INK), sway: .3, yaw: -.4, pitch: .32, at: o => side(o, wide ? 1 : .98) },
    briefcase: { make: briefcase, pal: pal('#d9653f', GOLD, CORAL, VIOLET, GREEN, '#8f3a22'), sway: .3, yaw: -.42, pitch: .22, at: o => side(o, .88) },
    medal: { make: medal, pal: pal(WHITE, GOLD, CORAL, SKY, GREEN, '#c9851a'), sway: .38, yaw: -.25, pitch: .1, at: o => side(o, .98) },
    letter: { make: letter, pal: pal(WHITE, INK, CORAL, VIOLET, GREEN, SKY), sway: .24, yaw: -.3, pitch: .16, late: 1,
      at: o => wide ? { x: 0, y: H * .34, s: Math.min(W * .9 / o.w, H * .86 / o.h) } : { x: 0, y: H * .34, s: W * 1.3 / o.w } },
  };
  for (const y of ['2025', '2024', '2023', '2020']) SHAPES[y] = { make: () => text(y, num, small ? 62 : 84, 6, small ? 5 : 7), pal: pal(WHITE, CORAL, GOLD, VIOLET, GREEN, SKY), sway: .28, hot: 1, at: o => side({ w: 6.4, h: 3.4 }) };

  let every = [], stops = [], vaos = {}, N = 0, seedB, turnTo = null;
  const shown = () => every.filter(s => !s.el || !s.el.closest('[hidden]'));
  const boot = async () => {
    try { await document.fonts.load('900 expanded 40px "Mona Sans"', '2025'); } catch {}
    const made = {}, get = k => made[k] ??= { k, o: SHAPES[k].make(), ...SHAPES[k] };
    const els = [...document.querySelectorAll('[data-shape]')];
    every = [{ ...get('loose'), el: null }, ...els.map(el => ({ ...get(el.dataset.shape), el }))];
    N = Math.max(...Object.values(made).map(m => m.o.length));
    // Every object is padded to N cubes; the spare ones sit inside it with no size.
    for (const m of Object.values(made)) {
      const list = m.o, d = new Float32Array(N * 5), order = Array.from({ length: N }, (_, i) => i);
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      order.forEach((at, i) => { const c = list[i % list.length]; d.set(i < list.length ? c : [c[0], c[1], c[2], 0, c[4]], at * 5); });
      m.b = buf(d);
    }
    every.forEach(s => s.b = made[s.k].b); stops = shown();
    seedB = buf(Float32Array.from({ length: N * 4 }, Math.random));
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    for (const s of every) { const box = s.el?.querySelector('.side'); s.across = 0; if (box) box.addEventListener('scroll', () => s.across = box.scrollLeft / box.clientWidth, { passive: true }); }
    resize(); start = performance.now(); requestAnimationFrame(frame);
  };

  // One set of buffers for each pair of objects that follow each other, made when first needed.
  const pair = (a, b) => {
    const key = a.k + '>' + b.k; if (vaos[key]) return vaos[key];
    const vao = vaos[key] = gl.createVertexArray(); gl.bindVertexArray(vao); cur = null;
    attr(meshB, 0, 3, 24, 0, 0); attr(meshB, 1, 3, 24, 12, 0);
    attr(a.b, 2, 3, 20, 0, 1); attr(a.b, 3, 2, 20, 12, 1);
    attr(b.b, 4, 3, 20, 0, 1); attr(b.b, 5, 2, 20, 12, 1);
    attr(seedB, 6, 4, 16, 0, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxB);
    return vao;
  };

  const measure = () => stops.forEach(s => s.top = s.el ? s.el.getBoundingClientRect().top + scrollY : 0);
  let dpr = Math.min(devicePixelRatio || 1, 2);
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
    H = CAM * Math.tan(FOV / 2); W = H * w / h; wide = w > 860; measure();
  };
  const seen = new ResizeObserver(() => stops.length && resize()); seen.observe(canvas);
  const grow = new ResizeObserver(() => stops.length && measure()); grow.observe(document.body);

  const ptr = { x: 0, y: 0, on: 0, tx: 0, ty: 0, ton: 0 };
  if (!still) addEventListener('pointermove', e => {
    ptr.tx = (e.clientX / innerWidth * 2 - 1) * W; ptr.ty = -(e.clientY / innerHeight * 2 - 1) * H; ptr.ton = e.pointerType === 'touch' ? .5 : 1;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => ptr.ton = 0);

  let start = 0, last = 0, fall = 0, speed = 0, lastY = scrollY, slow = 16, cur = null, last2 = null, up = 0;
  const lift = new Float32Array(6);
  BLOCKS.kick = (v = 1) => { speed += v; };
  addEventListener('half', () => { if (every.length) { stops = shown(); measure(); } });
  BLOCKS.swap = () => { if (last2 && !still) turnTo = { from: last2, since: performance.now() }; measure(); };
  BLOCKS.lift = i => { up = i; };

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last, dt = Math.min(.05, raw / 1000 || .016); last = now;
    // Draw fewer pixels on a machine that can't keep up.
    if (raw < 400) { slow = slow * .95 + raw * .05; if (now - start > 3000 && slow > 26 && dpr > 1) { dpr = Math.max(1, dpr - .35); slow = 16; resize(); } }
    const time = still ? 0 : (now - start) / 1000, y = scrollY, vh = innerHeight;
    if (!still) {
      speed += Math.min(.25, Math.abs(y - lastY) * .0004); speed *= Math.pow(.18, dt); fall += (.035 + speed) * dt;
      ptr.x += (ptr.tx - ptr.x) * .14; ptr.y += (ptr.ty - ptr.y) * .14; ptr.on += (ptr.ton - ptr.on) * .08;
    }
    lastY = y;
    for (let i = 0; i < 6; i++) lift[i] += ((i === up ? 1 : 0) - lift[i]) * (still ? 1 : .12);
    let i = 0, t = still ? 1 : Math.min(1, time / 2.2);
    for (let j = 2; j < stops.length; j++) {
      const p = (y + vh * (stops[j].late ? .5 : .92) - stops[j].top) / (vh * (stops[j].late ? .46 : .72));
      if (p > 0) { i = j - 1; t = Math.min(1, p); }
    }
    let a = stops[i], b = stops[i + 1];
    if (turnTo) {
      const k = (now - turnTo.since) / 1300, end = t > .5 ? b : a;
      if (k < 1 && end !== turnTo.from) { a = turnTo.from; b = end; t = Math.max(0, k); } else turnTo = null;
    }
    last2 = t > .5 ? b : a;
    if (turnTo) last2 = turnTo.from;
    const place = (s, l, r, f) => {
      // An object belongs to its section and rides up with it as it scrolls away.
      const p = s.at(s.o), lean = still ? 0 : ptr.x / W * .25, gone = s.el && !(turnTo && s === turnTo.from) ? (y - s.top) / vh * 2 * H : 0;
      gl.uniform4f(l, p.x - (s.across || 0) * 2 * W, p.y + (gone > 0 ? gone : wide ? gone * .25 : gone), 0, p.s);
      gl.uniform4f(r, (s.yaw || 0) + (s.sway || 0) * Math.sin(time * .5) + lean, s.roll || 0, (s.pitch || 0) - (still ? 0 : ptr.y / H * .1), s.loose ? 1 : 0);
      gl.uniform3f(f, s.dim || 1, s.layers || 0, s.hot || 0);
    };
    place(a, U.la, U.ra, U.fa); place(b, U.lb, U.rb, U.fb);
    gl.uniform3fv(U.ca, a.pal); gl.uniform3fv(U.cb, b.pal); gl.uniform1fv(U.lift, lift);
    gl.uniform1f(U.t, t); gl.uniform1f(U.time, time); gl.uniform1f(U.aspect, W / H); gl.uniform1f(U.fall, fall);
    gl.uniform2f(U.view, W, H); gl.uniform1f(U.f, 1 / Math.tan(FOV / 2)); gl.uniform3f(U.ptr, ptr.x, ptr.y, ptr.on * .6);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const v = pair(a, b); if (cur !== v) { gl.bindVertexArray(v); cur = v; }
    gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, N);
  }
  boot();
})();
