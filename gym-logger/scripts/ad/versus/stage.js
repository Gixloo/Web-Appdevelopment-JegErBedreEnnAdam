// «Talk-talk, but you won't beat me»: konkurrentene (bare navnet, i vår skrift), så RepGrade og hvorfor.
// Klippene følger lyden i referansen (ca. 96 BPM, slag hvert 0,63 s). Alt regnes fra tiden t.
/* global shots */
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const p = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const out = (x) => 1 - Math.pow(1 - x, 3);
const out5 = (x) => 1 - Math.pow(1 - x, 5);
const back = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const rnd = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// Slagene i lyden (librosa) og de harde klippene i referansen
const B = [0.28, 0.91, 1.53, 2.18, 2.81, 3.44, 4.06, 4.69, 5.32, 5.94, 6.57, 7.22, 7.85, 8.48, 9.1, 9.73, 10.38, 11.03, 11.66, 12.28, 12.91, 13.56, 14.35, 15.07, 15.72];
const C = { pill: 6.2, talk: 7.06, but: 7.52, me1: 8.01, me2: 8.48, hero: 9.03, word: 9.73, end: 15.07, stop: 16.3 };

// ---------- Konkurrentene: et nytt kort på hvert slag ----------
// [fra, til, navn, kallenavn, stil] – stil: 'w' hvit, 'i' invertert, 'z' stor beskåret
const CARDS = [
  [0, 0.91, 'Hevy', '“The social one”', 'w'],
  [0.91, 1.53, 'Hevy', '', 'z'],
  [1.53, 2.18, 'Strong', '“The classic”', 'w'],
  [2.18, 2.81, 'Strong', '', 'i'],
  [2.81, 3.12, 'Lyfto', '', 'z'],
  [3.12, 3.44, 'Hevy', '', 'i'],
  [3.44, 3.75, 'Strong', '', 'z'],
  [3.75, 4.69, 'Lyfto', '“Clean & simple”', 'w'],
  [4.69, 5.32, 'Lyfto', '', 'i'],
];
const ROW = [5.32, C.pill];

// ---------- RepGrade: hvorfor (bare sanne påstander om RepGrade), med samme merkelapp som konkurrentene ----------
// Kamera: hver scene starter fra en skarp vinkel (kanten med USB-C, siden, toppen, baksiden eller tett over skjermen)
// og sveiper raskt over til skjermen. [fra, til, skjermbilde, merkelapp, startvinkel]
const POSE_REST = { x: 0, y: 0, z: 0, rx: 6, ry: -10, rz: 0, s: 0.86 };
const FEATS = [
  [10.38, 11.03, 'home', '“Free by design”', { rx: 84, ry: 0, rz: 0, s: 1.25, y: 260 }],
  [11.03, 11.66, 'level', '“A level for every lift”', { rx: 6, ry: -84, rz: -8, s: 1.2, x: -260 }],
  [11.66, 12.28, 'challenge-bench', '“Challenge your friends”', { rx: 30, ry: 6, rz: 0, s: 2.4, y: 650 }],
  [12.28, 12.91, 'feed-markus-fire', '“See every set”', { rx: -82, ry: 8, rz: 0, s: 1.25, y: -240 }],
  [12.91, 13.56, 'tab-top', '“Global leaderboards”', { rx: 80, ry: 0, rz: 90, s: 1.2, y: 200 }],
  [13.56, 14.35, 'home', '“Imports from Hevy, Strong & Lyfto”', { rx: 10, ry: 180, rz: -6, s: 0.95 }],
  [14.35, 15.07, 'social-top', '“Works offline”', { rx: 4, ry: 84, rz: 8, s: 1.2, x: 260 }],
];
const REST = [
  { rx: 8, ry: -12 }, { rx: 4, ry: 12 }, { rx: 10, ry: -6 }, { rx: -6, ry: 10 }, { rx: 6, ry: -14 }, { rx: 8, ry: 8 }, { rx: 5, ry: -10 },
];

// ---------- Elementer ----------
for (let i = 0; i < 9; i++) {
  const c = document.createElement('div');
  c.className = 'cloud';
  c.style.width = `${500 + rnd(i) * 600}px`;
  c.style.height = `${220 + rnd(i + 3) * 200}px`;
  $('clouds').appendChild(c);
}
const clouds = [...document.querySelectorAll('.cloud')];
{
  let s = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    s += `<path d="M0 0 L${Math.cos(a - 0.06) * 295} ${Math.sin(a - 0.06) * 295} L${Math.cos(a + 0.06) * 295} ${Math.sin(a + 0.06) * 295} Z" fill="#34c56a"/>`;
  }
  $('burst').innerHTML = `${s}<circle r="70" fill="#7dd89e"/>`;
}
// 3D-telefonen: sidene settes på plass rundt midten (dybde 70 px)
{
  const f = (sel, tr) => (document.querySelector(sel).style.transform = tr);
  f('.f-front', 'translateZ(35px)');
  f('.f-back', 'rotateY(180deg) translateZ(35px)');
  f('.f-top', 'rotateX(90deg) translateZ(592.5px)');
  f('.f-bottom', 'rotateX(-90deg) translateZ(592.5px)');
  f('.f-left', 'rotateY(-90deg) translateZ(280px)');
  f('.f-right', 'rotateY(90deg) translateZ(280px)');
}
const SCREENS = {};
for (const name of ['home', 'level', 'challenge-bench', 'feed-markus-fire', 'tab-top', 'social-top']) {
  const img = document.createElement('img');
  img.src = `shots/${name}.png`;
  $('p3scr').insertBefore(img, $('glare'));
  SCREENS[name] = img;
}
function p3(o, shot, q, blur = 0) {
  const el = $('p3');
  el.style.opacity = o;
  el.style.transform = `translate3d(${q.x ?? 0}px, ${q.y ?? 0}px, ${q.z ?? 0}px) rotateX(${q.rx ?? 0}deg) rotateY(${q.ry ?? 0}deg) rotateZ(${q.rz ?? 0}deg) scale(${q.s ?? 1})`;
  el.style.filter = blur > 0.3 ? `blur(${blur}px)` : 'none';
  for (const n in SCREENS) SCREENS[n].style.opacity = n === shot ? 1 : 0;
  // Glansen flytter seg med vinkelen
  $('glare').style.transform = `translateX(${((q.ry ?? 0) + (q.rx ?? 0)) * 6}px)`;
}
const mix = (a, b, e) => { const r = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) r[k] = lerp(a[k] ?? POSE_REST[k] ?? 0, b[k] ?? POSE_REST[k] ?? 0, e); return r; };

const CHIPS = ['Hevy', 'Strong', 'Lyfto'].map((n) => {
  const el = document.createElement('div');
  el.className = 'chip';
  el.textContent = n;
  $('chips').appendChild(el);
  return el;
});
const show = (id, o) => ($(id).style.opacity = o);
const setText = (el, html) => { if (el.innerHTML !== html) el.innerHTML = html; };
const letters = (s) => [...s].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
function flashAt(t, cuts, strength = 0.85, dur = 0.1) {
  return cuts.reduce((o, a) => (t >= a && t < a + dur ? Math.max(o, strength * (1 - p(t, a, a + dur))) : o), 0);
}

window.renderAt = function renderAt(t) {
  for (const id of ['card', 'dark', 'hero', 'feat', 'end', 'studio']) show(id, 0);
  $('p3').style.opacity = 0;
  $('label').style.opacity = 0;
  $('flash').style.opacity = 0;
  $('vignette').style.opacity = 1;
  let shake = 0;

  // ===== Konkurrentene =====
  if (t < C.pill) {
    show('card', 1);
    const card = CARDS.find(([a, b]) => t >= a && t < b);
    const name = $('name');
    const row = $('row');
    const label = $('label');
    if (card) {
      const [a, b, n, lab, style] = card;
      $('card').className = `abs layer${style === 'i' ? ' inv' : ''}`;
      $('vignette').style.opacity = style === 'i' ? 1 : 0;
      name.style.display = 'block';
      row.style.opacity = 0;
      setText(name, letters(n));
      const k = p(t, a, b);
      // Bokstavene slår inn én og én med uskarphet; «z» er en stor, beskåret nærbilde-versjon
      [...name.children].forEach((ch, i) => {
        const v = out5(p(t, a + i * 0.025, a + i * 0.025 + 0.22));
        ch.style.transform = `translateY(${(1 - v) * 120}px)`;
        ch.style.filter = `blur(${(1 - v) * 14}px)`;
        ch.style.opacity = v;
      });
      const base = style === 'z' ? 2.6 : 1;
      name.style.transform = `scale(${base * lerp(1, style === 'z' ? 1.18 : 1.1, k)}) translateX(${style === 'z' ? lerp(60, -60, k) : 0}px)`;
      label.className = style === 'i' ? 'abs inv' : 'abs';
      label.style.top = '1290px';
      label.style.opacity = lab ? out(p(t, a + 0.12, a + 0.3)) : 0;
      label.style.transform = `translateX(-50%) translateY(${(1 - out5(p(t, a + 0.12, a + 0.3))) * 40}px)`;
      setText(label, lab);
      $('flash').style.opacity = a > 0 ? (1 - p(t, a, a + 0.09)) * (style === 'i' ? 0.25 : 0.8) : 0;
    } else {
      $('card').className = 'abs layer';
      $('vignette').style.opacity = 0;
      name.style.display = 'none';
      row.style.opacity = out(p(t, ROW[0], ROW[0] + 0.25));
      row.style.transform = `translateX(${lerp(300, -300, io(p(t, ROW[0], ROW[1])))}px) scale(${lerp(1.2, 1, out5(p(t, ROW[0], ROW[0] + 0.4)))})`;
      // De tre navnene slår på hvert sitt slag
      [...row.children].forEach((ch, i) => {
        const v = out5(p(t, B[8] + i * 0.2, B[8] + i * 0.2 + 0.2));
        ch.style.opacity = v;
        ch.style.transform = `translateY(${(1 - v) * 80}px)`;
      });
      label.className = 'abs';
      label.style.top = '1290px';
      label.style.opacity = out(p(t, B[9], B[9] + 0.2));
      label.style.transform = 'translateX(-50%)';
      setText(label, '“Everyone’s go-to”');
      $('flash').style.opacity = (1 - p(t, ROW[0], ROW[0] + 0.09)) * 0.8;
    }
  }
  // ===== «Talk-talk … Me» =====
  else if (t < C.hero) {
    show('dark', 1);
    // Søkefeltet skriver navnene, ett per halvslag
    const names = ['Hevy', 'Strong', 'Lyfto'];
    const step = Math.floor((t - C.pill) / 0.31);
    const word = t < C.talk ? names[step % 3] : 'Lyfto';
    const typed = t < C.talk ? word.slice(0, Math.max(1, Math.ceil(((t - C.pill) % 0.31) / 0.05))) : word;
    setText($('pillText'), typed);
    $('caret').style.opacity = Math.floor(t * 4) % 2 ? 1 : 0;
    const pillIn = out5(p(t, C.pill, C.pill + 0.3));
    $('pill').style.opacity = pillIn * (1 - p(t, C.me1 - 0.08, C.me1));
    $('pill').style.transform = `translateY(${(1 - pillIn) * 60}px) scale(${lerp(0.9, 1, pillIn)})`;
    const words = t < C.talk ? '' : t < C.but ? 'Talk-talk' : t < C.me1 ? "But you won't beat" : 'Me';
    setText($('words'), words);
    const wa = t < C.but ? C.talk : t < C.me1 ? C.but : t < C.me2 ? C.me1 : C.me2;
    $('words').style.opacity = words ? 1 : 0;
    $('words').style.transform = `scale(${lerp(1.35, 1, out5(p(t, wa, wa + 0.15)))})`;
    const b = $('burst');
    const grow = io(p(t, C.but, C.me1));
    b.style.opacity = grow;
    b.style.transform = `rotate(${t * 55}deg) scale(${lerp(0.2, 1, grow) * (t >= C.me2 ? 1.3 : 1) * (1 + 0.06 * Math.sin(t * 20))})`;
    const me = $('me');
    const m = back(p(t, C.me1, C.me1 + 0.22));
    me.style.opacity = t < C.me1 ? 0 : 1;
    me.style.transform = `scale(${clamp(m, 0, 1.3) * (t >= C.me2 ? lerp(1.4, 1.15, out(p(t, C.me2, C.me2 + 0.3))) : 1)})`;
    // Sjokkbølge og risting på «Me»
    const ring = $('ring');
    const ra = t >= C.me2 ? C.me2 : C.me1;
    const rv = p(t, ra, ra + 0.45);
    ring.style.opacity = t >= C.me1 && rv < 1 ? 1 - rv : 0;
    const size = 300 + out(rv) * 1500;
    ring.style.width = ring.style.height = `${size}px`;
    ring.style.left = `${540 - size / 2}px`;
    ring.style.top = `${860 - size / 2}px`;
    if (t >= C.me1) shake = 14 * (1 - p(t, ra, ra + 0.25));
    $('flash').style.opacity = flashAt(t, [C.talk, C.but], 0.18) + flashAt(t, [C.me1, C.me2], 0.7);
  }
  // ===== RepGrade: telefonen sett fra kanten (som et produktbilde), så REPGRADE =====
  else if (t < FEATS[0][0]) {
    if (t < C.word) {
      show('studio', 1);
      // Starter rett på bunnkanten (USB-C og høyttalere), roterer fort opp til skjermen
      const e = out5(p(t, C.hero + 0.18, C.word - 0.02));
      const q = mix({ rx: 74, ry: 0, rz: 0, s: 1.35, y: 120 }, { rx: 8, ry: -14, s: 0.86 }, e);
      q.s *= lerp(1, 1.05, p(t, C.hero, C.hero + 0.18));
      p3(1, 'home', q, t > C.hero + 0.18 ? (1 - out(p(t, C.hero + 0.18, C.hero + 0.4))) * 6 : 0);
    } else {
      show('hero', 1);
      clouds.forEach((c, i) => {
        const y = 200 + rnd(i + 5) * 1500 - (t - C.hero) * 400 * (0.5 + rnd(i));
        const x = ((rnd(i + 9) * 1600 + t * (30 + rnd(i) * 50)) % 1700) - 500;
        c.style.transform = `translate(${x}px, ${y}px)`;
      });
      const w = $('word');
      setText(w, letters('REPGRADE'));
      w.style.opacity = 1;
      [...w.children].forEach((ch, i) => {
        const v = out5(p(t, C.word + Math.abs(i - 3.5) * 0.025, C.word + Math.abs(i - 3.5) * 0.025 + 0.25));
        ch.style.opacity = v;
        ch.style.transform = `translateX(${(i - 3.5) * (1 - v) * -40}px) scale(${lerp(1.6, 1, v)})`;
        ch.style.filter = `blur(${(1 - v) * 10}px)`;
      });
      w.style.letterSpacing = `${lerp(0.02, 0.1, p(t, C.word, FEATS[0][0]))}em`;
      $('p3').style.opacity = 0;
    }
    $('flash').style.opacity = flashAt(t, [C.hero, C.word], 0.85);
  }
  // ===== Hvorfor RepGrade: én grunn per slag, kameraet sveiper inn fra en ny vinkel hver gang =====
  else if (t < C.end) {
    show('studio', 1);
    const i = FEATS.findIndex(([a, b]) => t >= a && t < b);
    const [a, b, shot, lab, from] = FEATS[i];
    // Holder den skarpe vinkelen et øyeblikk (og skyver litt inn), så sveiper den over til skjermen
    const e = out5(p(t, a + 0.1, a + 0.45));
    const rest = { ...POSE_REST, ...REST[i] };
    const k = p(t, a + 0.45, b);
    const q = mix(from, rest, e);
    q.s *= lerp(1, 1.06, p(t, a, a + 0.1)) * (e > 0 ? 1 : 1);
    q.ry += lerp(0, i % 2 ? 6 : -6, k);
    q.s *= lerp(1, 1.04, k);
    const speed = t > a + 0.1 ? 1 - out(p(t, a + 0.1, a + 0.32)) : 0;
    p3(1, shot, q, speed * 7);
    $('floor').style.opacity = lerp(0.3, 1, e);
    // Merkelappen, som hos konkurrentene (hvit på mørk bakgrunn)
    const label = $('label');
    label.className = 'abs inv';
    setText(label, lab);
    label.style.top = '1500px';
    label.style.opacity = out(p(t, a + 0.12, a + 0.28));
    label.style.transform = `translateX(-50%) translateY(${(1 - out5(p(t, a + 0.12, a + 0.3))) * 40}px)`;
    // Import: navnene flyr inn i skjermen
    CHIPS.forEach((c) => (c.style.opacity = 0));
    if (lab.includes('Imports')) {
      show('feat', 1);
      $('feat').style.background = 'transparent';
      $('rays').style.opacity = 0;
      $('big0').style.opacity = 0;
      $('hub').style.opacity = 0;
      CHIPS.forEach((c, j) => {
        const start = [[-120, 380], [620, 300], [700, 1300]][j];
        const fly = io(p(t, a + 0.2 + j * 0.08, a + 0.62 + j * 0.05));
        const x = lerp(start[0], 540 - c.offsetWidth / 2, fly);
        const y = lerp(start[1], 820, fly);
        c.style.opacity = (1 - p(t, a + 0.58 + j * 0.05, a + 0.66 + j * 0.05)) * out(p(t, a + 0.15, a + 0.3));
        c.style.transform = `translate(${x}px, ${y}px) scale(${lerp(1, 0.25, fly)}) rotate(${(j - 1) * 10 * (1 - fly)}deg)`;
      });
    }
    $('flash').style.opacity = flashAt(t, [a], 0.3, 0.07);
  }
  // ===== Slutt: RepGrade – Free by design =====
  {
    const v = out5(p(t, C.end, C.end + 0.45));
    show('end', v);
    const end = $('end');
    end.style.transform = `scale(${lerp(1.15, 1, v)})`;
    const parts = end.children;
    [0, 1, 2, 3].forEach((i) => {
      const w = out5(p(t, C.end + 0.05 + i * 0.12, C.end + 0.35 + i * 0.12));
      parts[i].style.opacity = w;
      parts[i].style.transform = `translateY(${(1 - w) * 50}px)`;
    });
    if (t >= C.end) $('flash').style.opacity = flashAt(t, [C.end], 0.6, 0.1);
  }

  const sx = (rnd(Math.floor(t * 60)) - 0.5) * 2 * shake;
  const sy = (rnd(Math.floor(t * 60) + 7) - 0.5) * 2 * shake;
  $('stage').style.transform = shake > 0.5 ? `translate(${sx}px, ${sy}px)` : 'none';
  $('grain').style.transform = `translate(${(rnd(Math.floor(t * 24)) - 0.5) * 30}px, ${(rnd(Math.floor(t * 24) + 1) - 0.5) * 30}px)`;
};

window.ready = Promise.all([...document.images].map((im) => (im.complete ? Promise.resolve() : new Promise((r) => (im.onload = im.onerror = r))))).then(() => document.fonts.ready);
