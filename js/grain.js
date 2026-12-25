// The grain: thousands of 3D kernels that rearrange themselves as the page scrolls.
// Each section names a shape in data-shape; the kernels travel from one shape to the next on the GPU.
(() => {
  const canvas = document.getElementById('grain');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.GRAIN = { kick() {} };
  if (!gl) { document.documentElement.classList.add('nogl'); return; }

  const small = Math.min(innerWidth, innerHeight) < 600;
  const N = small ? 9000 : 18000;
  const CAM = 14, FOV = 35 * Math.PI / 180;
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

  /* ---------- shapes: each returns [x, y, z, dx, dy, dz] per kernel ---------- */
  const fromSampler = f => {
    const o = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) o.set(f(i), i * 6);
    return o;
  };

  // Any text, filled with kernels, `w` units wide.
  const text = (str, font, w, depth) => {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    const S = 260;
    x.font = font.replace('$', S);
    const m = x.measureText(str);
    c.width = Math.ceil(m.width + S * .4); c.height = Math.ceil(S * 1.7);
    x.font = font.replace('$', S); x.letterSpacing = S * .035 + 'px'; x.textBaseline = 'middle'; x.textAlign = 'center';
    x.fillText(str, c.width / 2, c.height / 2);
    const d = x.getImageData(0, 0, c.width, c.height).data, pts = [];
    let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
    for (let j = 0; j < c.height; j += 2) for (let i = 0; i < c.width; i += 2) if (d[(j * c.width + i) * 4 + 3] > 140) {
      pts.push(i, j); if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
    }
    const k = w / (x1 - x0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, n = pts.length / 2;
    const out = fromSampler(() => {
      const q = Math.floor(rnd(n)) * 2, a = rnd(6.283);
      return [(pts[q] + rnd(2) - cx) * k, -(pts[q + 1] + rnd(2) - cy) * k, rnd(-1, 1) * depth, Math.cos(a), Math.sin(a), rnd(-.5, .5)];
    });
    out.h = (y1 - y0) * k;
    return out;
  };

  // Two ears of wheat with stalks, leaves and long awns.
  const wheat = () => {
    const spine = (t, e) => e ? [1.35 + .75 * t * t + .1, -3.6 + 5.4 * t, -.5] : [-.55 + 1.1 * t * t - .25 * t, -3.9 + 7.0 * t, 0];
    const tan = (t, e) => { const a = spine(t - .01, e), b = spine(t + .01, e); return norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
    return fromSampler(() => {
      const r = Math.random(), e = Math.random() < .36 ? 1 : 0, sc = e ? .8 : 1;
      if (r < .62) { // kernels, in rows of four around the spine
        const row = Math.floor(rnd(15)), col = Math.floor(rnd(4));
        const t = .52 + row / 15 * .43, p = spine(t, e), u = tan(t, e);
        const a = col * Math.PI / 2 + (row % 2) * Math.PI / 4 + .4, fat = Math.sin(Math.PI * (.16 + .8 * row / 15)) * .9 + .25;
        const side = [Math.cos(a), 0, Math.sin(a)], ax = norm([u[0] + side[0] * .55, u[1] - .1, u[2] + side[2] * .55]);
        const h = rnd(-1, 1), ring = Math.sqrt(1 - h * h) * .17 * sc * (1 - .25 * h), b = rnd(6.283);
        const n1 = norm([ax[1], -ax[0], 0]), n2 = [ax[1] * n1[2] - ax[2] * n1[1], ax[2] * n1[0] - ax[0] * n1[2], ax[0] * n1[1] - ax[1] * n1[0]];
        return [0, 1, 2].map(i => p[i] + side[i] * .3 * fat * sc + ax[i] * h * .36 * sc + (n1[i] * Math.cos(b) + n2[i] * Math.sin(b)) * ring).concat(ax);
      }
      if (r < .80) { // awns
        const row = Math.floor(rnd(15)), a = Math.floor(rnd(4)) * Math.PI / 2 + (row % 2) * .78 + .4, t = .52 + row / 15 * .43;
        const p = spine(t, e), u = tan(t, e), d = norm([u[0] + Math.cos(a) * .42, u[1], u[2] + Math.sin(a) * .42]), l = rnd(.3, 1.9) * sc;
        return [p[0] + d[0] * l + Math.cos(a) * .2, p[1] + d[1] * l, p[2] + d[2] * l + Math.sin(a) * .2, ...d];
      }
      if (r < .90) { // stalk
        const t = rnd(0, .55), p = spine(t, e), u = tan(t, e), a = rnd(6.283);
        return [p[0] + Math.cos(a) * .06, p[1], p[2] + Math.sin(a) * .06, ...u];
      }
      const t = rnd(), s = e ? 1 : -1, b = spine(.18, e), w = Math.sin(Math.PI * Math.min(1, t * .95 + .05)) * .2 * rnd(-1, 1); // leaves
      return [b[0] + s * t * 1.9, b[1] + 1.9 * t - 1.9 * t * t * t + w, b[2] + .5 * t, ...norm([s * 1.2, 1.6 - 4 * t * t, .3])];
    });
  };

  // A hex dumbbell.
  const dumbbell = () => {
    const hex = (cx, r, half) => {
      if (Math.random() < .42) { // end faces
        let y, z; do { y = rnd(-1, 1); z = rnd(-1, 1); } while (Math.max(Math.abs(y) * .866 + Math.abs(z) * .5, Math.abs(z)) > .866);
        const a = rnd(6.283), s = Math.random() < .5 ? -1 : 1, in_ = Math.hypot(y, z) < .5 ? -.13 : 0;
        return [cx + s * (half + in_), y * r, z * r, 0, Math.cos(a), Math.sin(a)];
      }
      const f = Math.floor(rnd(6)), a0 = f * Math.PI / 3, a1 = a0 + Math.PI / 3, t = rnd();
      return [cx + rnd(-half, half), (Math.cos(a0) * (1 - t) + Math.cos(a1) * t) * r, (Math.sin(a0) * (1 - t) + Math.sin(a1) * t) * r, 1, rnd(-.3, .3), rnd(-.3, .3)];
    };
    return fromSampler(() => {
      const r = Math.random();
      if (r < .43) return hex(-2.15, 1.35, .62);
      if (r < .86) return hex(2.15, 1.35, .62);
      const a = rnd(6.283), x = rnd(-1.6, 1.6), R = .27 + .07 * Math.cos(x * 1.5);
      return [x, Math.cos(a) * R, Math.sin(a) * R, .3, -Math.sin(a), Math.cos(a)];
    });
  };

  // Loose grain falling behind the content. Positions are in screen fractions, spread out in the shader.
  const loose = () => fromSampler(() => [rnd(-1, 1), rnd(-1, 1), rnd(-9, -2), ...norm([gauss(), gauss(), gauss()])]);

  /* ---------- program ---------- */
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 v; layout(location=1) in vec3 vn;
  layout(location=2) in vec3 pa; layout(location=3) in vec3 da;
  layout(location=4) in vec3 pb; layout(location=5) in vec3 db;
  layout(location=6) in vec4 s;
  uniform float t, time, aspect, fall, size, ba, bb; uniform vec2 view; uniform vec3 ptr;
  uniform vec4 la, lb; uniform vec4 ra, rb; // place xyz + scale; rotation y, rotation z, loose, dim
  uniform float f;
  out vec3 n; out vec3 col; out float dim; out float ao;
  uniform vec3 ca, cb;
  vec3 ry(vec3 p, float a){ float c=cos(a), q=sin(a); return vec3(c*p.x+q*p.z, p.y, c*p.z-q*p.x); }
  vec3 rz(vec3 p, float a){ float c=cos(a), q=sin(a); return vec3(c*p.x-q*p.y, q*p.x+c*p.y, p.z); }
  vec3 put(vec3 p, vec4 l, vec4 r){
    vec3 a = ry(rz(p, r.y), r.x) * l.w + l.xyz;
    float deep = (${CAM.toFixed(1)} - p.z) / ${CAM.toFixed(1)};
    float y = mod(p.y * 1.2 - fall * (.55 + s.y) + 1.2, 2.4) - 1.2;
    vec3 b = vec3((p.x * 1.15 + .02 * sin(time * .6 + s.x * 40.)) * view.x * deep, y * view.y * deep, p.z);
    return mix(a, b, r.z);
  }
  void main(){
    float k = clamp(t * 1.55 - s.x * .55, 0., 1.); k = k*k*k*(k*(k*6.-15.)+10.);
    float air = sin(3.14159 * k);
    vec3 p = mix(put(pa, la, ra), put(pb, lb, rb), k);
    p += air * (vec3(s.y - .5, s.z - .5, s.w - .3) * vec3(5., 4., 5.) + .5 * vec3(sin(s.w*30.+k*5.), cos(s.y*30.+k*5.), 0.));
    p += .018 * vec3(sin(time*1.1 + s.x*60.), cos(time*.9 + s.y*60.), sin(time + s.z*60.));
    vec2 q = p.xy - ptr.xy; float g = exp(-dot(q,q) * 1.6) * ptr.z;
    p.xy += normalize(q + .0001) * g * (.5 + s.z); p.z += g * 1.6 * (s.w - .2);
    vec3 d = normalize(mix(ry(rz(da, ra.y), ra.x), ry(rz(db, rb.y), rb.x), k) + .0001);
    float spin = air * 7. * (s.z - .5) + g * 3. + mix(ra.z, rb.z, k) * (time * (.4 + s.y) + s.w * 6.);
    d = normalize(ry(rz(d, spin), spin * .7));
    vec3 u = normalize(cross(d, abs(d.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))); vec3 w = cross(d, u);
    float z = size * (.75 + .5 * s.w) * mix(mix(la.w * ba, 1.7, ra.z), mix(lb.w * bb, 1.7, rb.z), k);
    vec3 o = (u * v.x + d * v.y + w * v.z) * z;
    n = u * vn.x + d * vn.y + w * vn.z;
    vec3 e = p + o; e.z -= ${CAM.toFixed(1)};
    col = mix(ca, cb, smoothstep(.35, .75, t)) * (.8 + .4 * s.y);
    dim = mix(ra.w, rb.w, k);
    ao = smoothstep(-1.3, 1.1, e.z + ${CAM.toFixed(1)} - mix(la.z, lb.z, k));
    ao = mix(ao, 1., mix(ra.z, rb.z, k)) * (.62 + .38 * abs(v.x * 2.4 + .25));
    gl_Position = vec4(e.x * f / aspect, e.y * f, -1.0253 * e.z - 1.0127, -e.z);
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in vec3 n; in vec3 col; in float dim; in float ao; out vec4 o;
  void main(){
    vec3 m = normalize(n), l = normalize(vec3(-.45, .75, .6));
    float d = max(dot(m, l), 0.), r = pow(1. - max(m.z, 0.), 3.), h = pow(max(dot(m, normalize(l + vec3(0,0,1))), 0.), 28.);
    vec3 c = col * (.42 + .85 * d) * (.5 + .5 * ao) + col * r * .3 + vec3(1.,.95,.85) * h * .3 * min(1., col.r * 1.4);
    o = vec4(c * dim, dim);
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

  // One kernel: a pointed ellipsoid.
  const mesh = [], idx = [], A = 6, B = 5;
  for (let i = 0; i <= B; i++) for (let j = 0; j < A; j++) {
    const h = -Math.cos(Math.PI * i / B), r = Math.sin(Math.PI * i / B) * (.40 - .06 * h), a = j / A * 6.2832;
    mesh.push(Math.cos(a) * r, h, Math.sin(a) * r * .85, ...norm([Math.cos(a), h * .55, Math.sin(a)]));
    if (i < B) { const p = i * A + j, q = i * A + (j + 1) % A; idx.push(p, p + A, q, q, p + A, q + A); }
  }
  const buf = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const meshB = buf(new Float32Array(mesh)), idxB = buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  const seedB = buf(Float32Array.from({ length: N * 4 }, Math.random));
  const attr = (b, loc, n, stride, off, div) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, div); };

  /* ---------- where each shape sits ---------- */
  const GOLD = [.98, .70, .16], CREAM = [1, .90, .74], INK = [.13, .11, .07];
  let W = 1, H = 1, wide = true; // half-extents of the view at z = 0
  const side = (w, turn = .45) => o => wide
    ? { x: W * .47, y: H * .04, s: Math.min(1.15, W * .92 / w, H * 1.66 / (o.tall || 3)) }
    : { x: 0, y: H * .64, s: Math.min(W * 1.6 / w, H * .6 / (o.tall || 3)) };
  const SHAPES = {
    name: { make: () => text('Nikhil', '900 expanded $px "Mona Sans"', 10, .32), col: GOLD, sway: .06,
      at: o => wide ? { x: 0, y: H * .34, s: Math.min(W * 1.76 / 10, H * .98 / o.h) } : { x: 0, y: H * .46, s: W * 1.80 / 10 } },
    wheat: { make: () => Object.assign(wheat(), { tall: 9.2 }), col: GOLD, sway: .5, at: side(5.2) },
    dumbbell: { make: () => Object.assign(dumbbell(), { tall: 3.4 }), col: CREAM, sway: .62, tilt: .5, big: 1.3, at: side(6.6) },
    rupee: { make: () => { const o = text('₹', '800 $px "Baloo 2"', 3.6, .5); o.tall = o.h * 1.2; return o; }, col: GOLD, sway: .6, at: side(4.4) },
    loose: { make: loose, col: GOLD, loose: 1, dim: .5, at: () => ({ x: 0, y: 0, s: 1 }) },
    hello: { make: () => text('नमस्कार', '800 $px "Baloo 2"', 9, .28), col: INK, sway: .06, late: 1, big: small ? .72 : .9,
      at: o => wide ? { x: 0, y: H * .34, s: Math.min(W * 1.5 / 9, H * .9 / o.h) } : { x: 0, y: H * .42, s: W * 1.76 / 9 } },
  };
  for (const y of ['2025', '2024', '2023', '2020']) SHAPES[y] = { make: () => { const o = text(y, '900 expanded $px "Mona Sans"', 6, .34); o.tall = 3.4; return o; }, col: CREAM, sway: .25, at: side(6.6) };

  let stops = [], vaos = [];
  const boot = async () => {
    try { await Promise.all([document.fonts.load('900 expanded 40px "Mona Sans"', 'Nikhil'), document.fonts.load('800 40px "Baloo 2"', 'नमस्कार'), document.fonts.load('800 40px "Baloo 2"', '₹')]); } catch {}
    const made = {};
    const get = k => made[k] ??= (() => { const d = SHAPES[k].make(); return { k, d, b: buf(d), ...SHAPES[k] }; })();
    const els = [...document.querySelectorAll('[data-shape]')];
    stops = [{ ...get('loose'), el: null }, ...els.map(el => ({ ...get(el.dataset.shape), el }))];
    for (let i = 0; i < stops.length - 1; i++) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      attr(meshB, 0, 3, 24, 0, 0); attr(meshB, 1, 3, 24, 12, 0);
      attr(stops[i].b, 2, 3, 24, 0, 1); attr(stops[i].b, 3, 3, 24, 12, 1);
      attr(stops[i + 1].b, 4, 3, 24, 0, 1); attr(stops[i + 1].b, 5, 3, 24, 12, 1);
      attr(seedB, 6, 4, 16, 0, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxB);
      vaos.push(vao);
    }
    resize(); start = performance.now(); requestAnimationFrame(frame);
  };

  let dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75), count = N, tops = [];
  const measure = () => { tops = stops.map(s => s.top = s.el ? s.el.getBoundingClientRect().top + scrollY : 0); };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
    H = CAM * Math.tan(FOV / 2); W = H * w / h; wide = w > 860;
    measure();
  };
  const watch = new ResizeObserver(() => stops.length && resize()); watch.observe(canvas);
  const grow = new ResizeObserver(() => stops.length && measure()); grow.observe(document.body);

  const ptr = { x: 0, y: 0, on: 0, tx: 0, ty: 0, ton: 0 };
  if (!still) addEventListener('pointermove', e => {
    ptr.tx = (e.clientX / innerWidth * 2 - 1) * W; ptr.ty = -(e.clientY / innerHeight * 2 - 1) * H; ptr.ton = e.pointerType === 'touch' ? .5 : 1;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => ptr.ton = 0);

  let start = 0, last = 0, fall = 0, speed = 0, lastY = scrollY, slow = 0, cur = -1;
  GRAIN.kick = (v = 1) => { speed += v; };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || .016), raw = now - last; last = now;
    // Drop kernels on a machine that can't keep up.
    if (raw < 400) { slow = slow * .95 + raw * .05; if (now - start > 3000 && slow > 26 && count > N * .35) { count = Math.floor(count * .85); slow = 16; } }
    const time = still ? 0 : (now - start) / 1000, y = scrollY, vh = innerHeight;
    if (!still) {
      speed += Math.min(.25, Math.abs(y - lastY) * .0004); speed *= Math.pow(.18, dt); fall += (.035 + speed) * dt;
      ptr.x += (ptr.tx - ptr.x) * .14; ptr.y += (ptr.ty - ptr.y) * .14; ptr.on += (ptr.ton - ptr.on) * .08;
    }
    lastY = y;
    // Find the pair of shapes for this scroll position.
    let i = 0, t = still ? 1 : Math.min(1, time / 2.4);
    for (let j = 2; j < stops.length; j++) {
      const p = (y + vh * (stops[j].late ? .5 : .92) - tops[j]) / (vh * (stops[j].late ? .46 : .72));
      if (p > 0) { i = j - 1; t = Math.min(1, p); }
    }
    const a = stops[i], b = stops[i + 1]; if (!b) return;
    const place = (s, la, ra) => {
      // Shapes belong to their section: they ride up with it as it scrolls away.
      const p = s.at(s.d), lean = still ? 0 : ptr.x / W * .22, gone = s.el ? (y - s.top) / vh * 2 * H : 0;
      gl.uniform4f(la, p.x, p.y + (gone > 0 ? gone : wide ? gone * .25 : gone), 0, p.s);
      gl.uniform4f(ra, (s.sway || 0) * Math.sin(time * .5) + lean, s.tilt || 0, s.loose ? 1 : 0, s.dim || 1);
    };
    place(a, U.la, U.ra); place(b, U.lb, U.rb);
    gl.uniform1f(U.ba, a.big || 1); gl.uniform1f(U.bb, b.big || 1); gl.uniform3fv(U.ca, a.col); gl.uniform3fv(U.cb, b.col);
    gl.uniform1f(U.t, t); gl.uniform1f(U.time, time); gl.uniform1f(U.aspect, W / H); gl.uniform1f(U.fall, fall);
    gl.uniform1f(U.size, small ? .096 : .078); gl.uniform2f(U.view, W, H); gl.uniform1f(U.f, 1 / Math.tan(FOV / 2));
    gl.uniform3f(U.ptr, ptr.x, ptr.y, ptr.on * .55);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    if (cur !== i) { gl.bindVertexArray(vaos[i]); cur = i; }
    // Loose grain needs far fewer kernels than a solid shape.
    const few = small ? .05 : .06;
    const share = a.loose && b.loose ? few : a.loose ? few + (1 - few) * Math.min(1, t * 2.2) : b.loose ? 1 - (1 - few) * Math.max(0, (t - .45) / .55) : 1;
    gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, Math.floor(count * share));
  }
  boot();
})();
