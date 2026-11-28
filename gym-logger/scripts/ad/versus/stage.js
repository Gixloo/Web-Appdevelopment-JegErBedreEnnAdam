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
const CLABELS = [[0.15, 1.53, '“The social one”'], [1.66, 2.81, '“The classic”'], [3.85, 5.32, '“Clean & simple”'], [5.45, C.pill, '“Everyone’s go-to”']];
// Merkelapp som glir opp og blir stående til den byttes
function labelAt(t, list, cls, top) {
  const label = $('label');
  const l = list.find(([a, b]) => t >= a && t < b);
  if (!l) { label.style.opacity = 0; return; }
  const [a, b, txt] = l;
  label.className = cls;
  label.style.top = `${top}px`;
  setText(label, txt);
  const v = out5(p(t, a, a + 0.3));
  label.style.opacity = v * (1 - p(t, b - 0.08, b));
  label.style.transform = `translateX(-50%) translateY(${(1 - v) * 36}px)`;
}

// ---------- RepGrade: én sveip, så klipp på slagene; hver tekst står i ca. to slag så den rekker å leses ----------
const POSE_REST = { x: 0, y: 0, z: 0, rx: 6, ry: -10, rz: 0, s: 0.86 };
const SLIDE_END = 10.38;
// [fra, skjermbilde, vinkel, rulling (fra, til) i skjermpiksler]
const CUTS = [
  [10.38, 'home', { rx: 6, ry: -10 }],
  [11.03, 'level', { rx: 4, ry: 10 }],
  [11.66, 'level-full', { rx: 8, ry: -8 }, [300, 430]],
  [12.28, 'challenge-bench', { rx: 5, ry: 9 }],
  [12.91, 'feed-markus-fire', { rx: 7, ry: -9 }],
  [13.56, 'home', { rx: 5, ry: 8 }],
];
const HLABELS = [
  [9.6, 11.03, '“Free by design”'],
  [11.03, 12.28, '“A level for every lift”'],
  [12.28, 13.56, '“Challenge your friends”'],
  [13.56, 15.07, '“Imports from Hevy, Strong & Lyfto”'],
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
for (const name of ['home', 'level', 'level-full', 'challenge-bench', 'feed-markus-fire', 'tab-top', 'social-top']) {
  const img = document.createElement('img');
  img.src = `shots/${name}.png`;
  $('p3scr').insertBefore(img, $('glare'));
  SCREENS[name] = img;
}
function p3(o, shot, q, blur = 0, scroll = 0) {
  const el = $('p3');
  el.style.opacity = o;
  el.style.transform = `translate3d(${q.x ?? 0}px, ${q.y ?? 0}px, ${q.z ?? 0}px) rotateX(${q.rx ?? 0}deg) rotateY(${q.ry ?? 0}deg) rotateZ(${q.rz ?? 0}deg) scale(${q.s ?? 1})`;
  el.style.filter = blur > 0.3 ? `blur(${blur}px)` : 'none';
  for (const n in SCREENS) {
    SCREENS[n].style.opacity = n === shot ? 1 : 0;
    SCREENS[n].style.transform = n === shot ? `translateY(${-scroll}px)` : 'none';
  }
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
      void lab;
      labelAt(t, CLABELS, style === 'i' ? 'abs inv' : 'abs', 1290);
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
      labelAt(t, CLABELS, 'abs', 1290);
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
  // ===== RepGrade: én sveip fra bunnkanten (USB-C) over til skjermen, så vanlige klipp av appen =====
  else if (t < C.end) {
    show('studio', 1);
    let shot = 'home';
    let q;
    let scroll = 0;
    if (t < SLIDE_END) {
      const e = io(p(t, C.hero, SLIDE_END));
      q = mix({ rx: 76, ry: 0, rz: 0, s: 1.3, y: 140 }, { rx: 6, ry: -10, s: 0.86 }, e);
    } else {
      const ci = CUTS.findIndex(([a], j) => t >= a && (j === CUTS.length - 1 || t < CUTS[j + 1][0]));
      const [a, name, pose, sc] = CUTS[ci];
      const b = ci < CUTS.length - 1 ? CUTS[ci + 1][0] : C.end;
      const k = p(t, a, b);
      shot = name;
      q = { ...POSE_REST, ...pose };
      q.s *= lerp(1, 1.05, k);
      q.ry += lerp(0, ci % 2 ? 4 : -4, k);
      scroll = sc ? lerp(sc[0], sc[1], io(k)) : 0;
      $('flash').style.opacity = flashAt(t, [a], 0.22, 0.06);
    }
    p3(1, shot, q, 0, scroll);
    labelAt(t, HLABELS, 'abs inv', 1500);
    // Import: navnene flyr inn i skjermen
    CHIPS.forEach((c) => (c.style.opacity = 0));
    const imp = HLABELS[3];
    if (t >= imp[0]) {
      show('feat', 1);
      $('feat').style.background = 'transparent';
      $('rays').style.opacity = 0;
      $('big0').style.opacity = 0;
      $('hub').style.opacity = 0;
      CHIPS.forEach((c, j) => {
        const start = [[-120, 380], [620, 300], [700, 1300]][j];
        const fly = io(p(t, imp[0] + 0.25 + j * 0.12, imp[0] + 0.85 + j * 0.1));
        const x = lerp(start[0], 540 - c.offsetWidth / 2, fly);
        const y = lerp(start[1], 820, fly);
        c.style.opacity = (1 - p(t, imp[0] + 0.8 + j * 0.1, imp[0] + 0.9 + j * 0.1)) * out(p(t, imp[0] + 0.2, imp[0] + 0.35));
        c.style.transform = `translate(${x}px, ${y}px) scale(${lerp(1, 0.25, fly)}) rotate(${(j - 1) * 10 * (1 - fly)}deg)`;
      });
    }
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
