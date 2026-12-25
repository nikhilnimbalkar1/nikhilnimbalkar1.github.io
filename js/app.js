const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const inr = (n, d = 0) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- one half at a time: personal or work ---------- */
const HALF = { personal: $('#personal'), work: $('#work') }, live = el => !el.closest('[hidden]');
let half = '';
const show = to => {
  half = to; for (const k in HALF) HALF[k].hidden = k !== to;
  const o = $('#other'), next = to === 'work' ? 'personal' : 'work'; o.href = '#' + next; o.textContent = next === 'work' ? 'See my work' : 'See my personal projects';
  dispatchEvent(new Event('half'));
};
const visit = (id, smooth = true) => {
  const el = document.getElementById(id) || $('header.hero'), to = el.closest('#personal, #work')?.id, y = scrollY;
  if (!to || to === half) return el.scrollIntoView({ behavior: smooth && !calm ? 'smooth' : 'instant' });
  if (y < innerHeight * .5 && smooth) { show(to); return el.scrollIntoView({ behavior: calm ? 'instant' : 'smooth' }); }
  // Deeper in the page the halves swap in place: the colour melts and the blocks rebuild.
  dispatchEvent(new Event('swap')); show(to); el.scrollIntoView({ behavior: 'instant' }); BLOCKS.swap(); dispatchEvent(new Event('scroll'));
  HALF[to].classList.remove('enter'); void HALF[to].offsetWidth; HALF[to].classList.add('enter');
};
{
  const at = document.getElementById(location.hash.slice(1))?.closest('#personal, #work')?.id;
  show(at || 'personal');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); const id = a.hash.slice(1); visit(id); if (location.hash !== a.hash) history.pushState(null, '', a.hash);
  });
  addEventListener('popstate', () => visit(location.hash.slice(1), false));
  if (location.hash) requestAnimationFrame(() => visit(location.hash.slice(1), false));
}

/* ---------- section dock, copy, screens ---------- */
{
  const links = $$('.dock a'), ids = links.map(a => a.hash.slice(1));
  let was = null;
  const mark = () => {
    let on = '';
    for (const id of ids) { const el = document.getElementById(id); if (live(el) && el.getBoundingClientRect().top < innerHeight * .55) on = id; }
    if (on === was) return; was = on;
    links.forEach(a => a.hash.slice(1) === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    const a = links.find(a => a.hash.slice(1) === on), bar = $('.dock'); bar.scrollTo({ left: a ? a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2 : 0, behavior: calm ? 'auto' : 'smooth' });
  };
  addEventListener('scroll', mark, { passive: true }); addEventListener('half', mark); mark();
  $('#copy').onclick = async e => {
    try { await navigator.clipboard.writeText('nsv.nimbalkar@gmail.com'); e.target.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren($('.mail')); e.target.textContent = 'Selected'; }
    setTimeout(() => e.target.textContent = 'Copy email', 1800);
  };
  $('#pick').onclick = e => { const b = e.target.closest('button'); if (!b) return; const all = $$('#pick button'), k = all.indexOf(b); all.forEach(x => x.setAttribute('aria-pressed', x === b)); $$('#shots img').forEach((m, i) => m.classList.toggle('on', i === k)); };
}

/* ---------- projects scroll sideways; one arrow walks through everything ---------- */
{
  const go = calm ? 'auto' : 'smooth', on = $('#on'), every = $$('header.hero, main section, footer.end');
  let stops = every.filter(live);
  const sides = new Map($$('.side').map(el => [el.closest('section'), { el, parts: [...el.children].filter(x => x.matches('.part')), tabs: [...el.closest('section').querySelectorAll('.parts button')], at: 0 }]));
  const fit = p => { if (live(p.el)) p.el.style.height = p.parts[p.at].offsetHeight + 'px'; };
  const slide = (sec, k, smooth = go) => {
    const p = sides.get(sec); p.el.scrollTo({ left: k * p.el.clientWidth, behavior: smooth });
    if (Math.abs(sec.getBoundingClientRect().top) > 4) sec.scrollIntoView({ behavior: smooth });
  };
  const here = () => { let k = 0; stops.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .5) k = i; }); return k; };
  const aim = () => {
    const k = here(), p = sides.get(stops[k]), end = k === stops.length - 1, more = p && p.at < p.parts.length - 1;
    on.dataset.way = end ? 'up' : more ? 'right' : 'down';
    on.setAttribute('aria-label', end ? 'Back to the top' : more ? 'Next: ' + p.tabs[p.at + 1].textContent : 'Next section');
  };
  for (const [sec, p] of sides) {
    p.el.addEventListener('scroll', () => {
      const k = Math.min(p.parts.length - 1, Math.max(0, Math.round(p.el.scrollLeft / p.el.clientWidth))); if (k === p.at) return;
      p.at = k; fit(p); p.tabs.forEach((t, i) => t.setAttribute('aria-pressed', i === k)); aim();
    }, { passive: true });
    sec.addEventListener('click', e => { const b = e.target.closest('[data-part]'); if (b) slide(sec, +b.dataset.part); });
    const size = new ResizeObserver(() => fit(p)); p.parts.forEach(x => size.observe(x)); fit(p);
    let w = p.el.clientWidth; const turn = new ResizeObserver(() => { if (p.el.clientWidth !== w) { w = p.el.clientWidth; p.el.scrollTo({ left: p.at * w, behavior: 'instant' }); } }); turn.observe(p.el);
  }
  on.onclick = () => {
    const k = here(), p = sides.get(stops[k]);
    if (k === stops.length - 1) return scrollTo({ top: 0, behavior: go });
    if (p && p.at < p.parts.length - 1) return slide(stops[k], p.at + 1);
    const next = sides.get(stops[k + 1]); if (next) next.el.scrollTo({ left: 0, behavior: 'instant' });
    stops[k + 1].scrollIntoView({ behavior: go });
  };
  addEventListener('scroll', aim, { passive: true }); aim();
  addEventListener('half', () => {
    stops = every.filter(live);
    for (const [sec, p] of sides) if (live(sec)) { p.at = 0; fit(p); p.el.scrollTo({ left: 0, behavior: 'instant' }); p.tabs.forEach((t, i) => t.setAttribute('aria-pressed', i === 0)); }
    aim();
  });
  addEventListener('beforeprint', () => $$('.job details').forEach(d => { d.dataset.was = d.open; d.open = true; }));
  addEventListener('afterprint', () => $$('.job details').forEach(d => { d.open = d.dataset.was === 'true'; }));
}

/* ---------- one ground colour, melting from section to section ---------- */
{
  // Mixed in OKLab, so the colours in between stay clean.
  const lin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)));
  const lab = ([r, g, b]) => { [r, g, b] = [r, g, b].map(lin); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const rgb = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(gam); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ease = t => t * t * (3 - 2 * t);
  const all = $$('header.hero, main section, footer.end').map(el => ({ el, c: lab(getComputedStyle(el).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number)) }));
  const root = document.documentElement, ground = $('#ground'), VIA = { 'hero>ink': [92, 76, 226], 'blue>end': [190, 62, 96], 'green>clay': [92, 28, 62], 'ink>end': [198, 78, 28], 'plum>end': [204, 74, 44] };
  const kind = el => ['hero', 'mint', 'green', 'clay', 'blue', 'plum', 'end'].find(k => el.classList.contains(k)) || 'ink';
  for (const k in VIA) VIA[k] = lab(VIA[k]);
  let was = '', parts = all.filter(p => live(p.el)), now = parts[0].c, old = null, since = 0, spot = 'hero', through = null;
  const paint = () => {
    const vh = innerHeight; let c = parts[0].c, near = 'hero';
    for (let i = 1; i < parts.length; i++) {
      const p = Math.min(1, (vh * .9 - parts[i].el.getBoundingClientRect().top) / (vh * .75)); if (p <= 0) break;
      if (p > .5) near = kind(parts[i].el);
      const t = ease(p), a = parts[i - 1].c, b = parts[i].c;
      // Some pairs would pass through grey or brown, so they go by way of a cleaner colour.
      const via = VIA[kind(parts[i - 1].el) + '>' + kind(parts[i].el)];
      c = via ? (t < .5 ? mix(a, via, t * 2) : mix(via, b, t * 2 - 1)) : mix(a, b, t);
    }
    // After a swap the colour melts from the one before.
    if (old) { const t = (performance.now() - since) / 900; if (t < 1) { const e = ease(t); through ??= [VIA['hero>ink'], spot === 'end' ? (near === 'mint' ? null : VIA['ink>end']) : 0].at(spot === 'end' ? 1 : 0); c = !through ? mix(old, c, e) : e < .5 ? mix(old, through, e * 2) : mix(through, c, e * 2 - 1); requestAnimationFrame(paint); } else old = null; }
    if (!old) spot = near;
    now = c;
    const v = rgb(c), css = `rgb(${v})`; if (css === was) return; was = css;
    const [R, G, B] = v.map(lin), dark = .2126 * R + .7152 * G + .0722 * B < .2;
    ground.style.background = css; root.style.background = css; root.style.setProperty('--ground', css);
    root.style.setProperty('--fg', dark ? '#fff' : '#15130c');
    root.style.setProperty('--hi', dark ? '#f7b52c' : '#15130c');
  };
  addEventListener('swap', () => { if (!calm) { old = now; through = undefined; since = performance.now(); } });
  addEventListener('half', () => { parts = all.filter(p => live(p.el)); paint(); });
  root.classList.add('flow');
  addEventListener('scroll', paint, { passive: true }); addEventListener('resize', paint);
  const tall = new ResizeObserver(paint); tall.observe(document.body); paint();
}

/* ---------- E-Adat: the auction ---------- */
{
  const T = {
    en: { ask: 'Three lots are waiting. Name a rate.', rate: 'Rate (₹ per quintal)', by: 'Bought by', sell: 'Sell', sold: 'Sold', bags: 'bags', kg: 'kg', no: 'Purchase No.', empty: 'Sell a lot and its bills land here.', purchase: 'Purchase bill', sale: 'Credit sale', supplier: 'Supplier', buyer: 'Buyer', goods: 'Goods', weight: 'Weight', r: 'Rate', amount: 'Amount', total: 'Sold today', again: 'Start again', err: 'Write the rate for this lot.' },
    mr: { ask: 'तीन लॉट थांबले आहेत. भाव सांगा.', rate: 'भाव (₹ प्रति क्विंटल)', by: 'कोणी घेतले', sell: 'विका', sold: 'विकले', bags: 'पोती', kg: 'किलो', no: 'खरेदी क्र.', empty: 'लॉट विका, त्याची बिले इथे येतील.', purchase: 'खरेदी बिल', sale: 'उधार विक्री', supplier: 'पुरवठादार', buyer: 'खरेदीदार', goods: 'माल', weight: 'वजन', r: 'भाव', amount: 'रक्कम', total: 'आजची विक्री', again: 'पुन्हा सुरू करा', err: 'या लॉटचा भाव लिहा.' },
  };
  const BUY = [{ en: 'Shree Traders', mr: 'श्री ट्रेडर्स' }, { en: 'Balaji Grains', mr: 'बालाजी ग्रेन्स' }, { en: 'Self', mr: 'स्वतः' }];
  const fresh = () => [
    { item: { en: 'Wheat', mr: 'गहू' }, who: { en: 'Ganesh More', mr: 'गणेश मोरे' }, bags: 25, kg: 1250, no: 3, rate: 2480, buyer: 0 },
    { item: { en: 'Jowar', mr: 'ज्वारी' }, who: { en: 'Vitthal Shinde', mr: 'विठ्ठल शिंदे' }, bags: 12, kg: 600, no: 4, rate: 3150, buyer: 1 },
    { item: { en: 'Rice', mr: 'तांदूळ' }, who: { en: 'Ramesh Patil', mr: 'रमेश पाटील' }, bags: 8, kg: 400, no: 5, rate: 4200, buyer: 0 },
  ];
  let L = 'en', lots = fresh(), open = 0, order = [], newest = -1;
  const amt = l => l.kg / 100 * (l.rate || 0), kg = n => n.toLocaleString('en-IN');

  const drawLots = () => {
    const t = T[L];
    $('#lots').lang = L;
    $('#lots').innerHTML = lots.map((l, i) => `<div class="lot ${i === open && !l.sold ? 'open' : ''}">
      <button data-open="${i}" aria-expanded="${i === open && !l.sold}" ${l.sold ? 'disabled' : ''}><b>${l.item[L]}</b><span>${l.who[L]}, ${l.bags} ${t.bags}, ${kg(l.kg)} ${t.kg}</span><i>${l.sold ? `${t.sold}<br>${inr(amt(l))}` : ''}</i></button>
      ${i === open && !l.sold ? `<div class="bid"><div><label for="rate">${t.rate}</label><div class="rate"><input id="rate" type="number" inputmode="numeric" min="1" step="10" value="${l.rate}"><output id="amt">${inr(amt(l))}</output></div><p class="err" id="err" role="alert"></p></div>
      <fieldset><legend>${t.by}</legend><div class="chips">${BUY.map((b, k) => `<button data-buyer="${k}" aria-pressed="${k === l.buyer}">${b[L]}</button>`).join('')}</div></fieldset>
      <button class="sell" id="sell">${t.sell}</button></div>` : ''}</div>`).join('');
  };
  const drawTray = () => {
    const t = T[L], tray = $('#tray'); tray.lang = L;
    if (!order.length) { tray.innerHTML = `<p>${t.empty}</p>`; return; }
    const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    const bill = (l, sale, z, isNew) => `<div class="bill" style="z-index:${z};--y:${sale ? 168 + (z % 3) * 7 : (z % 3) * 7}px;--r:${[-1.6, 1.3, -.5, 2, -2.2, .8][z % 6]}deg;${isNew ? `--d:${sale ? .22 : 0}s` : 'animation:none'}">
      <h4>${sale ? t.sale : t.purchase}</h4><p>${sale ? t.buyer : t.supplier}: ${sale ? BUY[l.buyer][L] : l.who[L]}</p>
      <table>${row(t.goods, `${l.item[L]}, ${l.bags} ${t.bags}`)}${row(t.weight, `${kg(l.kg)} ${t.kg}`)}${row(t.r, inr(l.rate))}${row(t.amount, inr(amt(l), 2))}</table></div>`;
    tray.innerHTML = `<div class="stack">${order.map((i, k) => bill(lots[i], 0, k * 2, i === newest) + bill(lots[i], 1, k * 2 + 1, i === newest)).join('')}</div>
      <div class="sum"><span>${t.total}</span><strong>${inr(order.reduce((s, i) => s + amt(lots[i]), 0))}</strong></div>
      ${order.length === lots.length ? `<button class="sell" id="again" style="margin-top:14px">${t.again}</button>` : ''}`;
  };
  $('#lots').addEventListener('input', e => { if (e.target.id === 'rate') { lots[open].rate = Math.max(0, +e.target.value || 0); $('#amt').textContent = inr(amt(lots[open])); $('#err').textContent = ''; } });
  const sell = () => {
    if (!lots[open].rate) { $('#err').textContent = T[L].err; $('#rate').focus(); return; }
    lots[open].sold = 1; order.push(open); newest = open; open = lots.findIndex(l => !l.sold);
    drawLots(); drawTray(); newest = -1; BLOCKS.kick(1.9);
  };
  $('#lots').addEventListener('keydown', e => { if (e.target.id === 'rate' && e.key === 'Enter') sell(); });
  $('#lots').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.open) { open = +b.dataset.open; drawLots(); $(`[data-open="${open}"]`).focus(); }
    else if (b.dataset.buyer) { lots[open].buyer = +b.dataset.buyer; $$('[data-buyer]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (b.id === 'sell') sell();
  });
  $('#tray').addEventListener('click', e => { if (e.target.id === 'again') { lots = fresh(); open = 0; order = []; drawLots(); drawTray(); } });
  $('#lang').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; L = b.dataset.l; $('#ask').textContent = T[L].ask; $('#ask').lang = L; $$('#lang button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawLots(); drawTray(); });
  drawLots(); drawTray();
}

/* ---------- FitTrack: the figure. Same bones, poses and tempo as the app ---------- */
{
  const B = { torso: 26, neck: 3, head: 6, upper: 14, fore: 13, thigh: 19, shin: 19, foot: 6 }, R = Math.PI / 180;
  const NEAR = '#33394b', FAR = '#9aa3b0', IRON = '#1f2530', PLATE = '#454c5e';
  const dir = a => [Math.cos(a * R), Math.sin(a * R)];
  const ik = (r, t, a, b, sign) => {
    const dx = t[0] - r[0], dy = t[1] - r[1], d = Math.min(a + b - .01, Math.max(Math.abs(a - b) + .01, Math.hypot(dx, dy)));
    const base = Math.atan2(dy, dx) / R, ang = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))) / R;
    const j = dir(base + sign * ang), e = dir(base), p = [r[0] + a * j[0], r[1] + a * j[1]];
    const q = [r[0] + d * e[0] - p[0], r[1] + d * e[1] - p[1]], l = Math.hypot(...q) || 1e-4;
    return [p, [p[0] + b * q[0] / l, p[1] + b * q[1] / l]];
  };
  const full = f => { const o = { head: 0, elbow: 1, knee: -1, toe: 0, ...f }; o.hand2 ??= o.hand; o.foot2 ??= o.foot; o.elbow2 ??= o.elbow; o.knee2 ??= o.knee; o.toe2 ??= o.toe; return o; };
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t; return o; };
  const bones = p => {
    const u = dir(p.torso), sh = [p.hip[0] + B.torso * u[0], p.hip[1] + B.torso * u[1]], h = dir(p.torso + p.head);
    const [k1, a1] = ik(p.hip, p.foot, B.thigh, B.shin, p.knee), [k2, a2] = ik(p.hip, p.foot2, B.thigh, B.shin, p.knee2);
    const [e1, w1] = ik(sh, p.hand, B.upper, B.fore, p.elbow), [e2, w2] = ik(sh, p.hand2, B.upper, B.fore, p.elbow2);
    const f1 = dir(p.toe), f2 = dir(p.toe2);
    return { hip: p.hip, t: p.torso, sh, head: [sh[0] + 9 * h[0], sh[1] + 9 * h[1]], k1, a1, k2, a2, e1, w1, e2, w2, t1: [a1[0] + 6 * f1[0], a1[1] + 6 * f1[1]], t2: [a2[0] + 6 * f2[0], a2[1] + 6 * f2[1]] };
  };
  MOVES.forEach(m => {
    m.frames = m.frames.map(full);
    const a = bones(m.frames[0]), b = bones(m.frames.at(-1));
    const rise = (a.w1[1] - b.w1[1]) * 5 + (a.sh[1] - b.sh[1]) + (a.hip[1] - b.hip[1]);
    m.lift = rise > 0; m.out = m.lift ? .36 : .64;
  });
  const cv = $('#fig'), c = cv.getContext('2d');
  let at = 0, u = 0, state = 'idle', done = 0, rep = 0, blend = null, seen = true;
  const val = { reps: 8, kg: 10 }, SETS = 4;

  const dot = (p, r, f) => { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = f; c.fill(); };
  const limb = (a, b, ra, rb, f) => {
    const an = Math.atan2(b[1] - a[1], b[0] - a[0]), off = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || .001))));
    c.beginPath(); c.arc(a[0], a[1], ra, an + off, an - off + 2 * Math.PI); c.arc(b[0], b[1], rb, an - off, an + off); c.closePath(); c.fillStyle = f; c.fill();
  };
  const blob = (pts, f) => {
    const n = pts.length, mid = pts.map((p, i) => [(p[0] + pts[(i + 1) % n][0]) / 2, (p[1] + pts[(i + 1) % n][1]) / 2]);
    c.beginPath(); c.moveTo(...mid[n - 1]); pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid[i])); c.closePath(); c.fillStyle = f; c.fill();
  };
  const bell = (s, m, near) => {
    if (m.goblet) { if (!near) return; const x = (s.w1[0] + s.w2[0]) / 2, y = (s.w1[1] + s.w2[1]) / 2; c.fillStyle = '#8c919e'; c.fillRect(x - .9, y - 6, 1.8, 12); c.fillStyle = IRON; for (const d of [-6.5, 6.5]) { c.beginPath(); c.roundRect(x - 4, y + d - 1.8, 8, 3.6, 1); c.fill(); } return; }
    const w = near ? s.w1 : s.w2; dot(w, 4.4, near ? IRON : '#7d8593'); dot(w, 2.9, near ? PLATE : '#a0a7b2'); dot(w, 1, '#c5c9d2');
  };
  const draw = (p, m, glow) => {
    const s = bones(p), lit = `rgb(${255} ${Math.round(130 - 45 * glow)} ${Math.round(70 - 45 * glow)})`, has = k => m.lit.includes(k);
    const k = cv.width / 134; c.setTransform(k, 0, 0, k, k * 17, k * 22); c.clearRect(-40, -40, 220, 220);
    c.fillStyle = '#c3d4bf'; c.beginPath(); c.ellipse(50, 92.4, 40, 3, 0, 0, 7); c.fill();
    c.lineCap = 'round';
    for (const q of m.props) { const [a, b, d, e] = q.p; if (q.t === 'leg') { c.strokeStyle = '#8f9a94'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.moveTo(d - 4, e); c.lineTo(d + 4, e); c.stroke(); } }
    for (const q of m.props) { const [a, b, d, e] = q.p; if (q.t === 'pad') { c.strokeStyle = '#1f5c38'; c.lineWidth = 5.5; c.beginPath(); c.moveTo(a, b + 2.8); c.lineTo(d, e + 2.8); c.stroke(); } }
    const leg = (k_, a, t, col) => { limb(s.hip, k_, 4.9, 3.6, has('quads') || has('hamstrings') ? (col === NEAR ? lit : '#e8b093') : col); limb(k_, a, 3.6, 2.4, col); limb(a, t, 2.2, 1.7, col); };
    const arm = (e, w, col) => { limb(s.sh, e, 3.4, 2.7, has('biceps') || has('triceps') ? (col === NEAR ? lit : '#e8b093') : col); limb(e, w, 2.7, 2, col); dot(w, 2.3, col); if (has('front_delt')) dot(s.sh, 3.7, col === NEAR ? lit : '#e8b093'); };
    leg(s.k2, s.a2, s.t2, FAR); arm(s.e2, s.w2, FAR); bell(s, m, false);
    const n = dir(s.t + 90), ax = [s.sh[0] - s.hip[0], s.sh[1] - s.hip[1]], pt = (f, w) => [s.hip[0] + ax[0] * f + n[0] * w, s.hip[1] + ax[1] * f + n[1] * w];
    blob([pt(-.02, 4.8), pt(.35, 4), pt(.7, 6.4), pt(1, 5), pt(1, -4.6), pt(.7, -5), pt(.35, -4), pt(-.02, -6)], NEAR);
    if (has('chest')) blob([pt(.52, .2), pt(.7, 6.4), pt(.98, 5), pt(.95, .2)], lit);
    limb(s.sh, s.head, 2.4, 2.4, NEAR); dot(s.head, 6, NEAR);
    leg(s.k1, s.a1, s.t1, NEAR); arm(s.e1, s.w1, NEAR); bell(s, m, true);
  };
  const pose = (m, w) => {
    const go = w < m.out, half = go ? w / m.out : 1 - (w - m.out) / (1 - m.out), h = Math.min(1, Math.max(0, (half - .12) / .76)), e = h * h * h * (h * (h * 6 - 15) + 10);
    const q = e * (m.frames.length - 1), i = Math.min(m.frames.length - 2, Math.floor(q));
    return { p: mix(m.frames[i], m.frames[i + 1], q - i), glow: go === m.lift ? 1 - (m.lift ? half : 1 - half) * .6 : .35 };
  };
  const arcs = () => {
    const n = SETS, gap = 10;
    $('#arcs').innerHTML = Array.from({ length: n }, (_, i) => {
      const a = -90 + i * 360 / n + gap / 2, b = a + 360 / n - gap, p = q => [50 + 47.5 * Math.cos(q * R), 50 + 47.5 * Math.sin(q * R)].map(v => v.toFixed(2)).join(' ');
      const share = i < done ? 1 : i === done && state === 'run' ? rep / val.reps : 0, L = 47.5 * (360 / n - gap) * R;
      const d = `M${p(a)}A47.5 47.5 0 0 1 ${p(b)}`;
      return `<path d="${d}"/>` + (share ? `<path class="${i < done ? 'done' : 'now'}" d="${d}" stroke-dasharray="${(L * share).toFixed(1)} 200"/>` : '');
    }).join('');
  };
  const label = () => { $('#set').textContent = state === 'run' ? `Rep ${Math.min(val.reps, rep + 1)} of ${val.reps}` : done === SETS ? 'All sets done. Go again' : `Start set ${done + 1}`; };
  $('#set').onclick = () => {
    if (state === 'run') { state = 'idle'; rep = 0; } else { if (done === SETS) done = 0; state = 'run'; rep = 0; u = 0; }
    arcs(); label();
  };
  $$('.step button').forEach(b => b.onclick = () => { const k = b.dataset.s; val[k] = Math.min(k === 'kg' ? 40 : 20, Math.max(k === 'kg' ? 2.5 : 1, val[k] + +b.dataset.d)); $('#' + k).textContent = val[k]; });
  $('#moves').innerHTML = MOVES.map((m, i) => `<button data-m="${i}" aria-pressed="${i === 0}">${m.name}</button>`).join('');
  $('#moves').onclick = e => { const b = e.target.closest('button'); if (!b) return; blend = null; at = +b.dataset.m; state = 'idle'; done = rep = u = 0; $$('#moves button').forEach(x => x.setAttribute('aria-pressed', x === b)); arcs(); label(); paint(); };
  const paint = () => { const o = pose(MOVES[at], u); draw(o.p, MOVES[at], o.glow); };
  const size = new ResizeObserver(() => { cv.width = cv.height = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)); paint(); }); size.observe(cv);
  const eye = new IntersectionObserver(e => seen = e[0].isIntersecting); eye.observe(cv);
  let last = 0;
  const tick = now => {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!seen || (calm && state !== 'run')) return;
    u += dt / (state === 'run' ? 1.5 : 2.6);
    if (u >= 1) { u -= 1; if (state === 'run') { rep++; BLOCKS.kick(.35); if (rep >= val.reps) { state = 'idle'; done++; rep = 0; BLOCKS.kick(1.6); } arcs(); label(); } }
    paint();
  };
  arcs(); label(); requestAnimationFrame(tick);
}

/* ---------- FitTrack: reading a meal. Ported from the app's own parser ---------- */
{
  const one = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 4 && /(ches|shes|sses|xes|oes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
  const words = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean).map(one);
  const FILL = new Set('homemade home made fresh hot cold plain some desi simple cooked style indian my the of little bit freshly'.split(' '));
  const names = FOODS.map(f => [f, [f.n, ...(f.a || [])].map(words).filter(x => x.length)]);
  const score = (q, n) => {
    const a = q.join(' '), b = n.join(' ');
    if (!q.length) return 0; if (a === b) return 100;
    if (n.length > q.length && n.slice(0, q.length).join(' ') === a) return 85 - (n.length - q.length);
    if (q.every(w => n.some(x => x.startsWith(w)))) return 70 - Math.max(0, n.length - q.length);
    if (n.every(w => q.includes(w)) && q.every(w => n.includes(w) || FILL.has(w))) return 60 + n.length * 2 - (q.length - n.length);
    return 0;
  };
  const best = s => { const q = words(s); let top = null, hi = 57; for (const [f, ns] of names) { const v = Math.max(...ns.map(n => score(q, n))); if (v > hi || (v === hi && top && f.n.length < top.n.length)) { hi = v; top = f; } } return top; };
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: .5, quarter: .25, dozen: 12, couple: 2, few: 3 };
  const SIZE = { small: .7, medium: 1, large: 1.3, big: 1.3 }, SPOON = { tsp: 1, teaspoon: 1, tbsp: 3, tablespoon: 3 };
  const UNIT = /^(bowls?|katoris?|cups?|plates?|glass(?:es)?|pieces?|pcs|slices?|tbsps?|tablespoons?|tsps?|teaspoons?|spoons?|scoops?|g|gm|gms|grams?|ml|small|medium|large|big|cans?|bottles?|packs?|packets?|handful|servings?)\b\s*(of\s+)?/;
  const part = s => {
    let rest = s, q = null, unit = null, size = 1, m;
    if (m = rest.match(/^(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?|ml)\b\s*(of\s+)?/)) { q = +m[1]; unit = 'g'; rest = rest.slice(m[0].length); }
    else if ((m = rest.match(/^(\d+)\s*\/\s*(\d+)\s*/)) && +m[2]) { q = m[1] / m[2]; rest = rest.slice(m[0].length); }
    else if (m = rest.match(/^(\d+(?:\.\d+)?)\s*(x\s+)?/)) { q = +m[1]; rest = rest.slice(m[0].length); }
    else if ((m = rest.match(/^([a-z]+)\s+(of\s+)?/)) && Object.hasOwn(NUM, m[1])) { q = NUM[m[1]]; rest = rest.slice(m[0].length); }
    for (let i = 0; i < 2; i++) if (m = rest.match(UNIT)) { if (SIZE[m[1]]) size = SIZE[m[1]]; else unit ??= /^(g|gm|gms|grams?|ml)$/.test(m[1]) ? 'g' : one(m[1]); rest = rest.slice(m[0].length); }
    const f = rest.trim() && best(rest.trim()); if (!f) return null;
    const U = f.u ?? 1, fu = f.unit || 'serving', G = f.g ?? 100, loose = fu === 'g' || fu === 'ml';
    const x = (unit === 'g' ? (q ?? G) / G : q === null ? 1 : loose ? (q <= 5 ? q : q / G) : SPOON[unit] && SPOON[fu] ? q * SPOON[unit] / (SPOON[fu] * U) : !unit || unit === fu || /^(piece|pc)/.test(unit) || one(fu) === unit ? q / U : q) * size;
    return { f, x: Math.min(30, Math.max(.05, Math.round(x * 100) / 100)) };
  };
  const show = () => {
    const parts = $('#food').value.toLowerCase().replace(/\s+(and|with|plus|&)\s+/g, ',').split(/[,;+\n]/).map(s => s.trim().replace(/\.$/, '')).filter(Boolean).slice(0, 8);
    const got = parts.map(s => [s, part(s)]), sum = k => Math.round(got.reduce((t, [, g]) => t + (g ? (g.f[k] || 0) * g.x : 0), 0));
    $('#ate').innerHTML = got.map(([s, g]) => g ? `<li>${esc(g.f.n)}<span>${Math.round((g.f.g ?? 100) * g.x)} ${g.f.unit === 'ml' || g.f.s.includes(' ml') ? 'ml' : 'g'}</span><output>${Math.round(g.f.k * g.x)}</output></li>` : `<li class="no">${esc(s)}<span>Not in the food list</span></li>`).join('');
    $('#kcal').textContent = sum('k'); $('#macro').innerHTML = [['Protein', 'p'], ['Carbs', 'cb'], ['Fat', 'f']].map(([n, k]) => `<div><dt>${n}</dt><dd>${sum(k)} g</dd></div>`).join('');
  };
  $('#food').oninput = show;
  $('#meals').innerHTML = ['Poha and masala chai', '3 idlis with sambar', '2 vada pav', '200 g paneer'].map(m => `<button>${m}</button>`).join('');
  $('#meals').onclick = e => { const b = e.target.closest('button'); if (b) { $('#food').value = b.textContent; show(); } };
  show();
}

/* ---------- Loanly: the curve ---------- */
{
  const K = [['P', 'Loan', 1e6, 1.5e7, 1e5, 5e6, v => inr(v / 1e5) + ' lakh'], ['r', 'Interest rate', 6, 14, .1, 8.5, v => v.toFixed(1) + '%'], ['y', 'Years', 5, 30, 1, 20, v => v + ' years'], ['x', 'Extra each month', 0, 5e4, 500, 1e4, v => inr(v)]];
  const S = Object.fromEntries(K.map(k => [k[0], k[5]]));
  $('#knobs').innerHTML = K.map(k => `<div><label for="k-${k[0]}">${k[1]}<output id="o-${k[0]}"></output></label><input type="range" id="k-${k[0]}" min="${k[2]}" max="${k[3]}" step="${k[4]}" value="${k[5]}"></div>`).join('');
  const svg = $('#curve'), emiOf = (P, r, n) => P * r / (1 - (1 + r) ** -n);
  const run = pay => { const r = S.r / 1200, b = [S.P]; let i = 0, v = S.P; while (v > .5 && b.length < 400) { const q = v * r; i += q; v = Math.max(0, v + q - pay); b.push(v); } return { b, i }; };
  const X0 = 8, X1 = 26, Y0 = 26, Y1 = 40;
  const draw = () => {
    const n = S.y * 12, emi = emiOf(S.P, S.r / 1200, n), a = run(emi), b = run(emi + S.x), W = svg.clientWidth, H = svg.clientHeight, mo = n - (b.b.length - 1);
    const x = m => X0 + m / n * (W - X0 - X1), y = v => Y0 + (1 - v / S.P) * (H - Y0 - Y1), line = o => o.b.map((v, m) => `${x(m).toFixed(1)},${y(v).toFixed(1)}`);
    const la = line(a), lb = line(b), end = b.b.length - 1, f = H - Y1;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const yr = m => { const y_ = Math.floor(m / 12), q = m % 12; return [y_ && `${y_} yr`, q && `${q} mo`].filter(Boolean).join(' ') || '0 mo'; };
    const ma = Math.round(n * .55), mb = Math.round(end * .34), clash = x(n) - x(end) < 120;
    svg.innerHTML = `<polygon points="${la.join(' ')} ${[...lb].reverse().join(' ')}" fill="#f7b52c"/><path d="M${X0} ${f}H${W - X1}" stroke="#cfcbe4" stroke-width="2"/>
      <polygon points="${lb.join(' ')} ${x(0)},${f}" fill="#322c9c"/><polyline points="${la.join(' ')}" fill="none" stroke="#15130c" stroke-width="3.5" stroke-linejoin="round"/>
      <text x="${x(ma) + 12}" y="${y(a.b[ma]) - 10}" fill="#15130c">EMI ${inr(emi)}</text>
      ${W > 520 || end > n * .5 ? `<text x="${x(0) + 20}" y="${f - 20}" fill="#fff">You still owe this</text>` : ''}
      ${clash ? '' : `<text x="${x(n)}" y="${f + 32}" text-anchor="end" fill="#15130c">${S.y} yr</text>`}
      <text x="${Math.max(40, x(end))}" y="${f + 32}" text-anchor="${clash ? 'end' : 'middle'}" fill="#322c9c">${yr(end)}</text>
      <g id="dot" role="slider" tabindex="0" aria-label="End of the loan" aria-valuemin="6" aria-valuemax="${n}" aria-valuenow="${end}" aria-valuetext="${yr(end)}"><circle cx="${x(end)}" cy="${f}" r="30" fill="transparent"/><circle cx="${x(end)}" cy="${f}" r="17" fill="#322c9c" stroke="#fff" stroke-width="5"/><path d="M${x(end) - 3} ${f - 5}l-5 5 5 5m6-10l5 5-5 5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    $('#sooner').textContent = yr(Math.max(0, mo)); const s = Math.max(0, a.i - b.i); $('#saved').textContent = s >= 1e7 ? `₹${(s / 1e7).toFixed(2)} crore` : `₹${(s / 1e5).toFixed(1)} lakh`;
    for (const k of K) { const e = $('#k-' + k[0]); e.value = S[k[0]]; e.style.setProperty('--p', (S[k[0]] - k[2]) / (k[3] - k[2]) * 100 + '%'); $('#o-' + k[0]).textContent = k[6](S[k[0]]); }
    svg._to = m => { const t = Math.min(n, Math.max(6, m)); S.x = Math.min(5e4, Math.max(0, Math.round((emiOf(S.P, S.r / 1200, t) - emi) / 100) * 100)); draw(); };
    svg._m = px => (px - X0) / (W - X0 - X1) * n; svg._end = end;
  };
  $('#knobs').oninput = e => { S[e.target.id.slice(2)] = +e.target.value; draw(); };
  let drag = false;
  svg.addEventListener('pointerdown', e => { if (e.target.closest('#dot')) { drag = true; svg.setPointerCapture(e.pointerId); e.preventDefault(); } });
  svg.addEventListener('touchstart', e => { if (e.target.closest('#dot')) e.preventDefault(); }, { passive: false });
  svg.addEventListener('pointermove', e => { if (drag) svg._to(svg._m(e.clientX - svg.getBoundingClientRect().left)); });
  for (const k of ['pointerup', 'pointercancel']) svg.addEventListener(k, () => drag = false);
  svg.addEventListener('keydown', e => { const d = { ArrowLeft: -3, ArrowRight: 3 }[e.key]; if (d) { e.preventDefault(); svg._to(svg._end + d); $('#dot').focus(); } });
  const wide = new ResizeObserver(draw); wide.observe(svg);
}
