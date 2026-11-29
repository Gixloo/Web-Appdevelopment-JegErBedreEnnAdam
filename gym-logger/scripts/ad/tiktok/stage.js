// TikTok-reklamen: ekte skjermbilder fra appen, animert etter ordene i voiceoveren (words.js fra words.txt).
// Alt regnes ut fra tiden t (sekunder), så hvert bilde blir likt hver gang (render.mjs tar bilde for bilde).
/* global shots, WORDS */

const K = 640 / 390; // CSS-piksler i appen → piksler på telefonskjermen
const SCREEN_H = 1385;
const VIEW_H = SCREEN_H / K; // synlig høyde i app-piksler (844)
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const p = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const out = (x) => 1 - Math.pow(1 - x, 3);
const back = (x) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const win = (t, a, b, d = 0.3) => Math.min(p(t, a, a + d), 1 - p(t, b, b + d));
const rnd = (i) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const W = (word, n = 1) => {
  let k = 0;
  for (const w of WORDS) if (w.w === word && ++k === n) return w.t;
  throw new Error(`ord mangler: ${word} #${n}`);
};

// ---------- Skjermbilder ----------
const SHOTS = [
  'home',
  'workout-empty',
  'workout-1',
  'workout-2',
  'workout-3',
  'level',
  'level-full',
  'social-top',
  'feed-markus',
  'person',
  'tab-challenges',
  'sheet-bench',
  'challenge-bench',
  'progress',
];
const layers = {};
const screen = $('screen');
const addLayer = (key, src, clip) => {
  const img = document.createElement('img');
  img.className = 'layer';
  img.src = `shots/${src}.png`;
  if (clip) img.style.clipPath = clip;
  screen.insertBefore(img, $('scan'));
  layers[key] = img;
};
for (const name of SHOTS) addLayer(name, name);
// Fast topp og bunnmeny over nivåsiden når den ruller
addLayer('lvHead', 'level', `inset(0 0 ${SCREEN_H - 50 * K}px 0)`);
addLayer('lvNav', 'level', `inset(${SCREEN_H - 96 * K}px 0 0 0)`);

function setLayer(name, opacity, { y = 0, x = 0, scale = 1 } = {}) {
  const el = layers[name];
  el.style.opacity = opacity;
  el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}
const RIPPLES = [];
const tap = (at, pt) => RIPPLES.push({ at, pt });
function ripples(t) {
  const r = $('ripple');
  r.style.opacity = 0;
  for (const { at, pt } of RIPPLES) {
    const v = p(t, at, at + 0.45);
    if (t < at || v >= 1) continue;
    r.style.left = `${pt.x * K}px`;
    r.style.top = `${pt.y * K}px`;
    r.style.opacity = 1 - v;
    r.style.transform = `scale(${0.4 + v * 1.1})`;
  }
}

// ---------- Tider fra voiceoveren ----------
const T = {
  promise1: W('promise', 1),
  promise2: W('promise', 2),
  promise3: W('promise', 3),
  but: W('but'),
  twenty: W('twenty'),
  meToo: W('me'),
  lifter: W('lifter'),
  repgrade1: W('repgrade', 1),
  meet: W('meet'),
  free1: W('free', 1),
  no: W('no'),
  free2: W('free', 2),
  completely2: W('completely', 2),
  as: W('as'),
  algorithm: W('algorithm'),
  determines: W('determines', 1),
  result: W('result'),
  all: W('all', 2),
  newbie: W('newbie'),
  olympia: W('olympia'),
  best: W('best'),
  muscle: W('muscle'),
  exercises: W('exercises'),
  we: W('we'),
  socials1: W('socials', 1),
  friends1: W('friends', 1),
  others: W('others'),
  socials2: W('socials', 2),
  workouts: W('workouts'),
  levels: W('levels'),
  challenge1: W('challenge', 1),
  always: W('always'),
  eighty: W('eighty'),
  first: W('first'),
  let2: W('let', 2),
  im: W("i'm"),
  developer: W('developer'),
  beside: W('beside'),
  journey: W('journey'),
  join: W('join'),
  elevate: W('elevate'),
  repgradeEnd: W('repgrade', 4),
  log: W('log'),
  eat: W('eat'),
  gain: W('gain'),
};
const END = T.repgradeEnd - 0.1;

// ---------- Tekst: ord for ord ----------
const SHOW = {
  twenty: '$20',
  i: 'I',
  "i'm": "I'm",
  repgrade: 'RepGrade',
  eighty: '80',
  kg: 'kg',
  olympia: 'Olympia',
  newbie: 'Newbie',
  socials: 'Socials',
};
const KEY = new Set([
  'repgrade',
  'free',
  'socials',
  'olympia',
  'newbie',
  'eighty',
  'kg',
  'twenty',
  'challenge',
  'strength',
  'level',
  'levels',
]);
const chunks = [];
WORDS.forEach((w, i) => {
  const prev = WORDS[i - 1];
  const cur = chunks[chunks.length - 1];
  const gap = prev ? w.t - prev.t : 9;
  if (!cur || cur.words.length >= 3 || gap > 0.62 || /[.?!,]$/.test(prev?.raw ?? '')) chunks.push({ t: w.t, words: [w] });
  else cur.words.push(w);
});
chunks.forEach((c, i) => (c.end = chunks[i + 1] ? chunks[i + 1].t : END));
let shownChunk = -1;
function captions(t) {
  const el = $('caps');
  const i = chunks.findIndex((c) => t >= c.t - 0.04 && t < c.end);
  if (t >= END || i < 0) {
    el.style.opacity = 0;
    return;
  }
  const c = chunks[i];
  if (shownChunk !== i) {
    el.innerHTML = c.words.map((w) => `<span>${SHOW[w.w] ?? w.w}</span>`).join('');
    shownChunk = i;
  }
  el.style.opacity = 1;
  const pop = back(p(t, c.t - 0.04, c.t + 0.18));
  el.style.transform = `scale(${lerp(0.82, 1, clamp(pop, 0, 1.2))})`;
  [...el.children].forEach((s, k) => {
    const w = c.words[k];
    const on = t >= w.t - 0.02;
    const now = on && (k === c.words.length - 1 || t < c.words[k + 1].t);
    s.className = now ? 'on' : KEY.has(w.w) ? 'key' : '';
    s.style.opacity = on ? 1 : 0.35;
    s.style.transform = now ? `translateY(${lerp(-12, -4, p(t, w.t, w.t + 0.2))}px)` : 'none';
  });
}

// ---------- Elementer ----------
const PROMISES = ['Track every lift', 'Smart progress', 'Reach your goals'].map((txt, i) => {
  const el = document.createElement('div');
  el.className = 'abs promise';
  el.style.top = `${560 + i * 160}px`;
  el.innerHTML = `<b>✓</b><span>${txt}</span>`;
  $('promises').appendChild(el);
  return el;
});
const PILLS = ['✕  No subscription', '✕  No paywall', '✕  No free trial trap'].map((txt, i) => {
  const el = document.createElement('div');
  el.className = 'abs pill';
  el.style.left = '50%';
  el.style.top = `${1180 + i * 140}px`;
  el.textContent = txt;
  $('pills').appendChild(el);
  return el;
});
const AVATARS = [
  ['M', '#4d9bf0', 70, 760],
  ['S', '#ec6fa8', 860, 640],
  ['J', '#f08a3c', 880, 1120],
  ['Y', '#9b87f5', 60, 1230],
  ['L', '#ef5f5f', 470, 1560],
].map(([l, c, x, y]) => {
  const el = document.createElement('div');
  el.className = 'abs avatar';
  el.style.background = c;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.textContent = l;
  $('avatars').appendChild(el);
  return el;
});
const sticker = (txt, x, y) => {
  const el = document.createElement('div');
  el.className = 'abs sticker';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.innerHTML = txt;
  $('stickers').appendChild(el);
  return el;
};
const S_LIFTER = sticker('🏋️ Made by a lifter', 420, 540);
const S_NEW = sticker('✨ NEW', 760, 520);
const S_TOGO = sticker('0.7 kg to go 👀', 520, 980);
const S_DEV = sticker('👋 Built by one person', 250, 540);
const S_LINK = sticker('Free · Link in bio 👆', 300, 1240);
const MINIS = [
  ['home', 'Track'],
  ['level', 'Level'],
  ['person', 'Friends'],
  ['challenge-bench', 'Challenge'],
].map(([shot, label]) => {
  const el = document.createElement('div');
  el.className = 'abs mini';
  el.innerHTML = `<img src="shots/${shot}.png"><div class="label">${label}</div>`;
  $('minis').appendChild(el);
  return el;
});
const STREAKS = Array.from({ length: 16 }, (_, i) => {
  const el = document.createElement('div');
  el.className = 'streak';
  el.style.left = `${rnd(i + 5) * 1080}px`;
  $('streaks').appendChild(el);
  return el;
});
const confetti = Array.from({ length: 90 }, (_, i) => {
  const el = document.createElement('div');
  el.className = 'bit';
  el.style.background = ['#34c56a', '#7dd89e', '#f2f5f3', '#e8c547', '#4d9bf0'][i % 5];
  $('confetti').appendChild(el);
  return el;
});
const emojis = Array.from({ length: 10 }, (_, i) => {
  const el = document.createElement('div');
  el.className = 'em';
  el.textContent = ['🔥', '💪', '👏', '🔥', '🏆', '💪', '🔥', '👏', '💪', '🔥'][i];
  $('emoji').appendChild(el);
  return el;
});
function popStick(el, t, a, b, rot = -4) {
  const v = back(p(t, a, a + 0.35));
  el.style.opacity = t < a ? 0 : 1 - p(t, b, b + 0.25);
  el.style.transform = `rotate(${rot}deg) scale(${lerp(0.3, 1, clamp(v, 0, 1.3))})`;
}

// ---------- Tidslinjen ----------
const lf = shots.levelSections;
const rows = shots.levelRows;
const cat = shots.categoriesCard;
const SOCIAL_TAB = { x: 117, y: 806 };
tap(T.as + 0.35, shots.complete1);
tap(T.as + 0.95, shots.complete2);
tap(T.determines + 0.05, shots.complete3);
tap(T.we + 0.6, SOCIAL_TAB);
tap(T.challenge1 + 0.3, shots.newChallenge);

window.renderAt = function renderAt(t) {
  // Bakgrunn
  $('glowA').style.transform =
    `translate(${lerp(-300, 200, (Math.sin(t * 0.25) + 1) / 2)}px, ${lerp(-200, 300, (Math.cos(t * 0.2) + 1) / 2)}px)`;
  $('glowB').style.transform =
    `translate(${lerp(400, 600, (Math.cos(t * 0.3) + 1) / 2)}px, ${lerp(1100, 1400, (Math.sin(t * 0.22) + 1) / 2)}px)`;
  $('grid').style.transform = `translateY(${(t * 14) % 72}px)`;
  const speed = 1 + 5 * win(t, T.elevate - 0.2, END - 0.3, 0.4);
  STREAKS.forEach((el, i) => {
    const cycle = 3 + rnd(i) * 3;
    const ph = ((t * speed) / cycle + rnd(i + 9)) % 1;
    el.style.top = `${lerp(2100, -300, ph)}px`;
    el.style.opacity = 0.25 + 0.5 * win(t, T.elevate - 0.2, END - 0.3, 0.4);
  });

  for (const name in layers) layers[name].style.opacity = 0;
  const phone = $('phone');
  let ph = { x: 0, y: 0, s: 1, r: 0, o: 1, ox: 50, oy: 50, blur: 0 };
  $('hl').style.opacity = 0;
  $('scan').style.opacity = 0;

  // ===== 1: «Lei av apper som lover…» (0 – me too) =====
  if (t < T.meToo + 0.9) {
    // Appen ligger uskarpt bak, og blir skarp når RepGrade kommer
    const sharp = io(p(t, T.meToo + 0.5, T.meToo + 1.2));
    ph = { ...ph, blur: lerp(14, 0, sharp), o: lerp(0.4, 1, sharp), y: lerp(260, 0, out(p(t, 0, 1.2)) * 0.2 + sharp * 0.8), s: 0.94 };
    setLayer('home', 1);
  }
  // ===== 2: «…derfor laget jeg RepGrade» =====
  else if (t < T.meet) {
    const c = io(p(t, T.meToo + 0.9, T.meToo + 1.3));
    setLayer('home', 1 - c);
    setLayer('workout-empty', c, { y: (1 - c) * 120 });
    ph = { ...ph, s: lerp(0.94, 1, c) };
    // RepGrade-logoen: telefonen trekker seg litt tilbake
    const lg = win(t, T.repgrade1 - 0.05, T.meet - 0.35, 0.3);
    ph = { ...ph, s: ph.s * (1 - lg * 0.12), o: 1 - lg * 0.55, blur: lg * 6 };
  }
  // ===== 3: «Helt gratis» =====
  else if (t < T.as - 0.05) {
    const c = io(p(t, T.meet - 0.1, T.meet + 0.3));
    setLayer('workout-empty', 1 - c);
    setLayer('home', c);
    const z = io(p(t, T.meet + 0.4, T.meet + 1.2)) * (1 - io(p(t, T.free1 - 0.4, T.free1)));
    const away = win(t, T.free1 - 0.05, T.as - 0.6, 0.3);
    ph = { ...ph, s: (1 + z * 0.22) * (1 - away * 0.08), ox: 50, oy: 14, o: 1 - away * 0.5, blur: away * 5 };
  }
  // ===== 4: Økt og algoritmen =====
  else if (t < T.result) {
    const c = io(p(t, T.as - 0.05, T.as + 0.3));
    setLayer('home', 1 - c, { x: -c * 300 });
    setLayer('workout-empty', c, { x: (1 - c) * 300 });
    if (t > T.as + 0.5) (setLayer('workout-1', 1), setLayer('workout-empty', 0));
    if (t > T.as + 1.1) (setLayer('workout-2', 1), setLayer('workout-1', 0));
    if (t > T.determines + 0.2)
      (setLayer('workout-3', io(p(t, T.determines + 0.2, T.determines + 0.4))), t > T.determines + 0.4 && setLayer('workout-2', 0));
    // Skanning (algoritmen)
    const sc = p(t, T.algorithm - 0.05, T.algorithm + 0.9);
    if (sc > 0 && sc < 1) {
      $('scan').style.opacity = Math.sin(sc * Math.PI);
      $('scan').style.top = `${lerp(-220, SCREEN_H, sc)}px`;
    }
    // Zoom inn på rekorden (nivå og poeng)
    const z = io(p(t, T.determines + 0.5, T.determines + 1.1)) * (1 - io(p(t, T.result - 0.4, T.result)));
    ph = { ...ph, s: 1 + z * 0.38, ox: 50, oy: 6 };
  }
  // ===== 5: Nivået, fra Nybegynner til Olympia =====
  else if (t < T.best - 0.1) {
    const c = io(p(t, T.result - 0.05, T.result + 0.3));
    setLayer('workout-3', 1 - c);
    // Toppen av nivåsiden, så rull ned til nivåene
    const target = (rows[0].y + rows[rows.length - 1].y + rows[rows.length - 1].h) / 2 - VIEW_H / 2 + 20;
    const scroll = io(p(t, T.all - 0.2, T.newbie - 0.05)) * target;
    setLayer('level-full', c, { y: -scroll * K });
    setLayer('lvHead', c);
    setLayer('lvNav', c);
    const ez = io(p(t, T.result + 0.1, T.result + 0.5)) * (1 - io(p(t, T.all - 0.3, T.all)));
    ph = { ...ph, s: 1 + ez * 0.3, ox: 50, oy: 14 };
    // Markering fra Newbie opp til Olympia
    const climb = io(p(t, T.newbie, T.olympia + 0.15));
    if (t > T.newbie - 0.1) {
      const idx = lerp(rows.length - 1, 0, climb);
      const lo = Math.floor(idx),
        hi = Math.ceil(idx),
        f = idx - lo;
      const y = lerp(rows[lo].y, rows[hi].y, f);
      const hl = $('hl');
      hl.style.opacity = p(t, T.newbie - 0.1, T.newbie + 0.1) * (1 - p(t, T.best - 0.4, T.best - 0.1));
      hl.style.top = `${(y - scroll) * K}px`;
      hl.style.height = `${rows[0].h * K}px`;
    }
    const pulse = win(t, T.olympia + 0.1, T.best - 0.4, 0.15);
    ph = { ...ph, s: ph.s * (1 + pulse * 0.06), oy: 60 };
  }
  // ===== 6: Per muskelgruppe og per øvelse =====
  else if (t < T.we - 0.05) {
    const startScroll = (rows[0].y + rows[rows.length - 1].y + rows[rows.length - 1].h) / 2 - VIEW_H / 2 + 20;
    const catScroll = cat.y + cat.h / 2 - VIEW_H / 2;
    const liftScroll = lf.lifts - 70;
    const a = io(p(t, T.best + 0.2, T.best + 0.9));
    const b = io(p(t, T.exercises - 0.45, T.exercises + 0.1));
    const scroll = lerp(lerp(startScroll, catScroll, a), liftScroll, b);
    setLayer('level-full', 1, { y: -scroll * K });
    setLayer('lvHead', 1);
    setLayer('lvNav', 1);
    const hl = $('hl');
    if (t < T.exercises - 0.45) {
      hl.style.opacity = win(t, T.muscle - 0.6, T.exercises - 0.7, 0.25);
      hl.style.top = `${(cat.y - 8 - scroll) * K}px`;
      hl.style.height = `${(cat.h + 16) * K}px`;
    } else {
      hl.style.opacity = win(t, T.exercises + 0.1, T.we - 0.4, 0.25);
      hl.style.top = `${(lf.lifts + 26 - scroll) * K}px`;
      hl.style.height = `${76 * 3 * K}px`;
    }
    const z = io(p(t, T.muscle - 0.5, T.muscle + 0.2)) * (1 - io(p(t, T.exercises - 0.5, T.exercises)));
    ph = { ...ph, s: 1 + z * 0.18 };
  }
  // ===== 7: Sosialt =====
  else if (t < T.socials2 + 0.4) {
    const c = io(p(t, T.we - 0.05, T.we + 0.35));
    setLayer('level-full', 1 - c, { y: -(lf.lifts - 70) * K });
    setLayer('lvHead', 1 - c);
    setLayer('lvNav', 1 - c);
    setLayer('home', c);
    const s = io(p(t, T.we + 0.75, T.we + 1.05));
    setLayer('social-top', s, { y: (1 - s) * 200 });
    if (s >= 1) setLayer('home', 0);
    // Til feeden
    const f = io(p(t, T.socials2 - 0.1, T.socials2 + 0.4));
    if (f > 0) (setLayer('social-top', 1 - f, { y: -f * 300 }), setLayer('feed-markus', f, { y: (1 - f) * 300 }));
    const z = win(t, T.socials1, T.friends1 - 0.2, 0.4);
    const friends = win(t, T.friends1 - 0.1, T.socials2 - 0.2, 0.3);
    ph = { ...ph, s: (1 + z * 0.08) * (1 - friends * 0.12) };
  }
  // ===== 8: Se økter, nivå og utfordre =====
  else if (t < T.always - 0.1) {
    setLayer('feed-markus', 1);
    const zw = io(p(t, T.workouts - 0.1, T.workouts + 0.4)) * (1 - io(p(t, T.levels - 0.4, T.levels - 0.1)));
    const pp = io(p(t, T.levels - 0.25, T.levels + 0.1));
    if (pp > 0) (setLayer('feed-markus', 1 - pp, { x: -pp * 300 }), setLayer('person', pp, { x: (1 - pp) * 300 }));
    const zl = io(p(t, T.levels + 0.15, T.levels + 0.6)) * (1 - io(p(t, T.challenge1 - 0.35, T.challenge1 - 0.05)));
    const ch = io(p(t, T.challenge1 - 0.2, T.challenge1 + 0.15));
    if (ch > 0) (setLayer('person', 1 - ch), setLayer('tab-challenges', ch));
    ph = { ...ph, s: 1 + zw * 0.32 + zl * 0.35, ox: 50, oy: zw > 0 ? 62 : 46 };
  }
  // ===== 9: Først til 80 kg benk =====
  else if (t < T.im - 0.05) {
    setLayer('tab-challenges', 1);
    const sh = out(p(t, T.always - 0.1, T.always + 0.35));
    setLayer('sheet-bench', clamp(p(t, T.always - 0.1, T.always + 0.02)), { y: (1 - sh) * 900 });
    const z = io(p(t, T.eighty - 0.3, T.eighty + 0.2)) * (1 - io(p(t, T.let2 - 0.5, T.let2 - 0.15)));
    const cb = io(p(t, T.let2 - 0.25, T.let2 + 0.15));
    if (cb > 0) (setLayer('sheet-bench', 1 - cb, { y: cb * 500 }), setLayer('challenge-bench', cb), setLayer('tab-challenges', 1 - cb));
    const zs = io(p(t, T.let2 + 0.25, T.let2 + 0.75));
    ph = { ...ph, s: 1 + z * 0.4 + zs * 0.3, ox: 50, oy: cb > 0.5 ? 33 : 55 };
  }
  // ===== 10: Én utvikler =====
  else if (t < T.join - 0.05) {
    const away = io(p(t, T.im - 0.05, T.im + 0.4));
    const comeBack = io(p(t, T.beside - 0.1, T.beside + 0.4));
    setLayer('challenge-bench', 1 - comeBack);
    setLayer('progress', comeBack);
    ph = { ...ph, o: lerp(1 - away, 1, comeBack), s: lerp(1 - away * 0.35, 1, comeBack), y: (1 - comeBack) * away * 250 };
    const z = io(p(t, T.journey - 0.1, T.journey + 0.4));
    ph = { ...ph, s: ph.s * (1 + z * 0.2), ox: 50, oy: 30 };
  }
  // ===== 11: Bli med =====
  else if (t < END + 0.6) {
    const c = io(p(t, T.join - 0.05, T.join + 0.3));
    setLayer('progress', 1 - c);
    setLayer('home', c);
    const up = io(p(t, T.elevate - 0.1, T.elevate + 0.6));
    const gone = io(p(t, END - 0.3, END + 0.3));
    ph = { ...ph, s: lerp(1.2, 1, c) * (1 - gone * 0.3), y: -up * 90 + gone * 200, o: 1 - gone, oy: 40 };
  } else ph.o = 0;

  phone.style.opacity = ph.o;
  phone.style.filter = ph.blur > 0.2 ? `blur(${ph.blur}px)` : 'none';
  phone.style.transformOrigin = `${ph.ox}% ${ph.oy}%`;
  phone.style.transform = `translate(${ph.x}px, ${ph.y}px) rotate(${ph.r}deg) scale(${ph.s})`;
  ripples(t);

  // ----- Løftene og prislappen -----
  PROMISES.forEach((el, i) => {
    const a = [T.promise1, T.promise2, T.promise3][i] - 0.05;
    const v = out(p(t, a, a + 0.3));
    const fall = p(t, T.but - 0.05, T.but + 0.6 + i * 0.08);
    el.style.opacity = t < a ? 0 : v * (1 - fall);
    el.style.transform = `translate(${(1 - v) * (i % 2 ? 300 : -300)}px, ${fall * fall * 700}px) rotate(${fall * (i % 2 ? 18 : -14)}deg)`;
    el.style.filter = `grayscale(${fall})`;
  });
  {
    const pr = $('price');
    const v = back(p(t, T.twenty - 0.15, T.twenty + 0.2));
    const shake = t > T.twenty && t < T.twenty + 0.5 ? Math.sin(t * 90) * 10 * (1 - p(t, T.twenty, T.twenty + 0.5)) : 0;
    const fall = io(p(t, T.meToo + 0.55, T.meToo + 1.0));
    pr.style.opacity = t < T.twenty - 0.15 ? 0 : 1 - fall;
    pr.style.transform = `translate(${shake}px, ${fall * 500}px) rotate(${fall * 10}deg) scale(${lerp(1.8, 1, clamp(v, 0, 1.2))})`;
    const sl = $('slash');
    const sv = io(p(t, T.meToo - 0.05, T.meToo + 0.25));
    sl.style.opacity = t < T.meToo - 0.05 ? 0 : 1 - fall;
    sl.style.transform = `translate(0, ${fall * 500}px) rotate(${-14 + fall * 10}deg) scaleX(${sv})`;
  }
  // ----- Laget av en løfter, og logoen -----
  popStick(S_LIFTER, t, T.lifter - 0.05, T.repgrade1 - 0.2, -5);
  {
    const lg = $('logoPop');
    const v = back(p(t, T.repgrade1 - 0.05, T.repgrade1 + 0.35));
    const o = t < T.repgrade1 - 0.05 ? 0 : 1 - p(t, T.meet - 0.35, T.meet - 0.05);
    lg.style.opacity = o;
    lg.style.transform = `scale(${lerp(0.3, 1, clamp(v, 0, 1.25))}) translateY(${-p(t, T.meet - 0.35, T.meet - 0.05) * 200}px)`;
  }
  // ----- GRATIS -----
  {
    const v = back(p(t, T.free1 - 0.05, T.free1 + 0.3));
    $('stamp').style.opacity = t < T.free1 - 0.05 ? 0 : 1 - p(t, T.no - 0.25, T.no);
    $('stamp').style.transform = `rotate(-7deg) scale(${lerp(2.4, 1, clamp(v, 0, 2))})`;
  }
  PILLS.forEach((el, i) => {
    const a = T.no + 0.05 + i * 0.3;
    const v = back(p(t, a, a + 0.35));
    el.style.opacity = t < a ? 0 : 1 - p(t, T.completely2 - 0.3, T.completely2);
    el.style.transform = `translateX(-50%) translateX(${(1 - clamp(v, 0, 1.2)) * (i % 2 ? 500 : -500)}px)`;
  });
  {
    const z = $('zero');
    const v = back(p(t, T.completely2 - 0.1, T.completely2 + 0.25));
    const count = p(t, T.completely2, T.free2 + 0.1);
    z.style.opacity = t < T.completely2 - 0.1 ? 0 : 1 - p(t, T.as - 0.4, T.as - 0.1);
    z.style.transform = `scale(${lerp(0.4, 1, clamp(v, 0, 1.2)) * (1 + win(t, T.free2, T.free2 + 0.2, 0.12) * 0.08)})`;
    const amt = count >= 1 ? '0' : (19.99 * (1 - io(count))).toFixed(2);
    const html = `$${amt}<small>/mo</small>`;
    const el = z.querySelector('.amt');
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  // ----- Sosialt: venner rundt telefonen -----
  popStick(S_NEW, t, T.socials1 - 0.05, T.friends1 - 0.3, 6);
  AVATARS.forEach((el, i) => {
    const a = i < 3 ? T.friends1 - 0.1 + i * 0.12 : T.others - 0.1 + (i - 3) * 0.12;
    const v = back(p(t, a, a + 0.35));
    const o = t < a ? 0 : 1 - p(t, T.socials2 - 0.3, T.socials2);
    el.style.opacity = o;
    el.style.transform = `scale(${clamp(v, 0, 1.2)}) translateY(${Math.sin(t * 2 + i) * 12}px)`;
  });
  popStick(S_TOGO, t, T.let2 + 0.7, T.im - 0.3, -4);
  popStick(S_DEV, t, T.developer - 0.1, T.beside - 0.2, -3);
  popStick(S_LINK, t, T.join + 0.4, END - 0.3, -3);
  // ----- Fire små telefoner (alt én person har laget) -----
  MINIS.forEach((el, i) => {
    const a = T.im + 0.1 + i * 0.22;
    const v = out(p(t, a, a + 0.5));
    const leave = io(p(t, T.beside - 0.3, T.beside + 0.15));
    const x = -30 + i * 255;
    const y = 640 + Math.abs(i - 1.5) * 70;
    el.style.opacity = t < a ? 0 : v * (1 - leave);
    el.style.transform = `translate(${x}px, ${y + (1 - v) * 700 + leave * 400}px) rotate(${(i - 1.5) * 9}deg) scale(0.88)`;
  });

  // ----- Emoji og konfetti -----
  const bursts = [
    [T.socials1, 540, 1100],
    [T.olympia + 0.1, 540, 900],
  ];
  emojis.forEach((el, i) => {
    let shown = false;
    for (const [at, sx, sy] of bursts) {
      const a = at + i * 0.04;
      const v = p(t, a, a + 1.1);
      if (t < a || v >= 1) continue;
      shown = true;
      el.style.opacity = 1 - v * v;
      el.style.left = `${sx - 48 + (rnd(i) - 0.5) * 520 * v}px`;
      el.style.top = `${sy - out(v) * (420 + rnd(i + 7) * 300)}px`;
      el.style.transform = `scale(${0.6 + out(p(t, a, a + 0.3)) * 0.6}) rotate(${(rnd(i + 3) - 0.5) * 50 * v}deg)`;
    }
    if (!shown) el.style.opacity = 0;
  });
  confetti.forEach((el, i) => {
    let shown = false;
    for (const at of [T.free1, T.log]) {
      const a = at + rnd(i) * 0.15;
      const v = p(t, a, a + 2.2);
      if (t < a || v >= 1) continue;
      shown = true;
      el.style.opacity = 1 - Math.pow(v, 3);
      const tt = v * 2.2;
      el.style.left = `${rnd(i + 11) * 1080 + Math.sin(tt * 3 + i) * 40}px`;
      el.style.top = `${-60 - rnd(i + 21) * 400 + (500 + rnd(i + 41) * 500) * tt}px`;
      el.style.transform = `rotate(${rnd(i + 31) * 720 * tt}deg)`;
    }
    if (!shown) el.style.opacity = 0;
  });

  // ----- Slutt: logo og Log. Eat. Gain. -----
  {
    const v = out(p(t, END, END + 0.6));
    $('end').style.opacity = v;
    $('end').style.transform = `scale(${lerp(0.85, 1, v)})`;
    const words = $('end').querySelectorAll('.words span');
    [T.log, T.eat, T.gain].forEach((at, i) => {
      const w = back(p(t, at - 0.05, at + 0.3));
      words[i].style.opacity = clamp(w);
      words[i].style.transform = `translateY(${(1 - clamp(w)) * 40}px) scale(${lerp(0.6, 1, w)})`;
    });
    $('end').querySelector('.free').style.opacity = p(t, T.gain + 0.3, T.gain + 0.7);
  }

  captions(t);
};

window.ready = Promise.all(
  [...document.images].map((im) => (im.complete ? Promise.resolve() : new Promise((r) => (im.onload = im.onerror = r)))),
).then(() => document.fonts.ready);
