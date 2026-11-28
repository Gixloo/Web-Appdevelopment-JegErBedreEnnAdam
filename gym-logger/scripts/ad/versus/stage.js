// «Talk-talk, but you won't beat me»: konkurrentene (bare navnet, i vår skrift), så RepGrade.
// Klippene følger lyden i referansen (ca. 96 BPM). Alt regnes fra tiden t, så hvert bilde blir likt hver gang.
/* global shots */
const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const p = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const out = (x) => 1 - Math.pow(1 - x, 3);
const back = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const rnd = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// Klippene (sekunder), hentet fra referansen
const C = { s1: 2.33, s2: 2.97, f1: 3.33, f2: 3.5, f3: 3.7, s4: 3.87, s5: 5.0, pill: 6.2, talk: 7.06, but: 7.52, me1: 8.01, me2: 8.48,
  hero: 9.03, word: 9.93, lvl: 10.33, ch: 11.07, feed: 12.6, end: 14.3, stop: 16.3 };

// Konkurrentene: bare navnet i vår skrift, og et vennlig kallenavn (ingen logoer, farger eller skjermbilder)
const CARDS = [
  [0, C.s1, 'Hevy', '“The social one”'],
  [C.s1, C.f1, 'Strong', '“The classic”'],
  [C.f1, C.f2, 'Lyfto', ''],
  [C.f2, C.f3, 'Hevy', ''],
  [C.f3, C.s4, 'Strong', ''],
  [C.s4, C.s5, 'Lyfto', '“Clean & simple”'],
];

// Skyer og stråler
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
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    s += `<path d="M0 0 L${Math.cos(a - 0.07) * 290} ${Math.sin(a - 0.07) * 290} L${Math.cos(a + 0.07) * 290} ${Math.sin(a + 0.07) * 290} Z" fill="#34c56a"/>`;
  }
  $('burst').innerHTML = `${s}<circle r="70" fill="#7dd89e"/>`;
}
// Telefoner med ekte skjermbilder
const PHONES = {};
for (const name of ['home', 'level', 'challenge-bench', 'feed-markus-fire', 'social-top']) {
  const ph = document.createElement('div');
  ph.className = 'phone';
  ph.innerHTML = `<div class="scr"><img src="shots/${name}.png"></div>`;
  $('phones').appendChild(ph);
  PHONES[name] = ph;
}
function phone(name, o, { x = 260, y = 370, s = 1, r = 0, scroll = 0 } = {}) {
  const el = PHONES[name];
  el.style.opacity = o;
  el.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
  el.querySelector('img').style.transform = `translateY(${-scroll}px)`;
}
const show = (id, o) => ($(id).style.opacity = o);

window.renderAt = function renderAt(t) {
  for (const id of ['white', 'dark', 'hero', 'end']) show(id, 0);
  for (const n in PHONES) PHONES[n].style.opacity = 0;
  $('flash').style.opacity = 0;

  // ---------- Konkurrentene ----------
  if (t < C.pill) {
    show('white', 1);
    const card = CARDS.find(([a, b]) => t >= a && t < b);
    const name = $('name');
    const row = $('row');
    if (card) {
      const [a, b, n, label] = card;
      name.style.display = 'block';
      row.style.opacity = 0;
      if (name.textContent !== n) name.textContent = n;
      const k = p(t, a, b);
      const blur = (1 - out(p(t, a, a + 0.25))) * 18;
      name.style.filter = `blur(${blur}px)`;
      name.style.transform = `scale(${lerp(1.0, 1.12, k)}) translateY(${(1 - out(p(t, a, a + 0.3))) * 40}px)`;
      $('label').style.opacity = label ? out(p(t, a + 0.15, a + 0.35)) : 0;
      if (label && $('label').textContent !== label) $('label').textContent = label;
      // Hvitt blink ved hvert klipp
      $('flash').style.opacity = (1 - p(t, a, a + 0.12)) * (a > 0 ? 0.9 : 0);
    } else {
      // Alle tre på rad, glir sidelengs («søkefelt»)
      name.style.display = 'none';
      row.style.opacity = out(p(t, C.s5, C.s5 + 0.3));
      row.style.transform = `translateX(${lerp(260, -260, io(p(t, C.s5, C.pill)))}px) scale(${lerp(1.15, 1, out(p(t, C.s5, C.s5 + 0.5)))})`;
      $('label').style.opacity = out(p(t, C.s5 + 0.2, C.s5 + 0.45));
      if ($('label').textContent !== '“Everyone’s go-to”') $('label').textContent = '“Everyone’s go-to”';
      $('flash').style.opacity = (1 - p(t, C.s5, C.s5 + 0.12)) * 0.9;
    }
  }
  // ---------- «Talk-talk … Me» ----------
  else if (t < C.hero) {
    show('dark', 1);
    const names = ['Hevy', 'Strong', 'Lyfto'];
    const idx = Math.floor(p(t, C.pill, C.talk) * 6) % 3;
    const txt = t < C.talk ? names[idx] : names[2];
    if ($('pillText').textContent !== txt) $('pillText').textContent = txt;
    const pillIn = out(p(t, C.pill, C.pill + 0.3));
    $('pill').style.opacity = pillIn * (1 - p(t, C.me1 - 0.1, C.me1));
    $('pill').style.transform = `scale(${lerp(0.9, 1, pillIn)})`;
    const words = t < C.talk ? '' : t < C.but ? 'Talk-talk' : t < C.me1 ? "But you won't beat" : 'Me';
    if ($('words').textContent !== words) $('words').textContent = words;
    const wa = t < C.but ? C.talk : t < C.me1 ? C.but : t < C.me2 ? C.me1 : C.me2;
    $('words').style.opacity = words ? 1 : 0;
    $('words').style.transform = `scale(${lerp(1.25, 1, out(p(t, wa, wa + 0.15)))})`;
    // Den grønne «stjerna» vokser fram over «But you won't beat», og logoen slår inn på «Me»
    const b = $('burst');
    const grow = io(p(t, C.but, C.me1));
    const hit = t >= C.me2 ? 1.25 : 1;
    b.style.opacity = grow;
    b.style.transform = `rotate(${t * 40}deg) scale(${lerp(0.2, 1, grow) * hit * (1 + 0.06 * Math.sin(t * 20))})`;
    const me = $('me');
    const m = back(p(t, C.me1, C.me1 + 0.25));
    me.style.opacity = t < C.me1 ? 0 : 1;
    me.style.transform = `scale(${clamp(m, 0, 1.3) * (t >= C.me2 ? lerp(1.35, 1.15, p(t, C.me2, C.me2 + 0.3)) : 1)})`;
    if (t >= C.me1 && t < C.me1 + 0.1) $('flash').style.opacity = 0.7 * (1 - p(t, C.me1, C.me1 + 0.1));
  }
  // ---------- RepGrade ----------
  else if (t < C.end + 0.4) {
    show('hero', 1);
    clouds.forEach((c, i) => {
      const y = 200 + rnd(i + 5) * 1500;
      const x = ((rnd(i + 9) * 1600 + t * (30 + rnd(i) * 50)) % 1700) - 500;
      c.style.transform = `translate(${x}px, ${y}px)`;
    });
    // Mørkere og mer dramatisk mot slutten
    $('hero').style.filter = `brightness(${lerp(1, 0.55, p(t, C.feed, C.end))})`;
    $('flash').style.opacity = [C.hero, C.word, C.lvl, C.ch, C.feed].reduce((o, a) => (t >= a && t < a + 0.12 ? 0.85 * (1 - p(t, a, a + 0.12)) : o), 0);
    const word = $('word');
    word.style.opacity = t >= C.word && t < C.lvl ? 1 : 0;
    word.style.transform = `scale(${lerp(1.08, 1, p(t, C.word, C.lvl))})`;
    if (t < C.word) {
      // Telefonen stiger opp gjennom skyene
      const v = out(p(t, C.hero, C.word));
      phone('home', 1, { y: lerp(1500, 420, v), r: lerp(10, 2, v), s: lerp(0.9, 1, v) });
    } else if (t >= C.lvl && t < C.ch) {
      const v = p(t, C.lvl, C.ch);
      phone('level', 1, { y: 370, s: lerp(1.35, 1.2, io(v)), x: 260 });
    } else if (t >= C.ch && t < C.feed) {
      const v = p(t, C.ch, C.feed);
      phone('challenge-bench', 1, { y: lerp(420, 300, io(v)), s: lerp(1, 1.18, io(v)), r: lerp(-4, 0, v) });
    } else if (t >= C.feed) {
      const v = p(t, C.feed, C.end);
      phone('social-top', 0.9, { x: lerp(-60, -20, v), y: 520, s: 0.8, r: -9 });
      phone('feed-markus-fire', 1, { x: lerp(520, 470, v), y: lerp(360, 300, v), s: 0.88, r: 7 });
    }
  }
  // ---------- Slutt ----------
  {
    const v = out(p(t, C.end, C.end + 0.6));
    show('end', v);
    $('end').style.transform = `scale(${lerp(1.08, 1, v)})`;
  }
  // Vignett bare i de mørke scenene (de hvite kortene skal være rene)
  $('vignette').style.opacity = t < C.pill ? 0 : 1;
  $('grain').style.transform = `translate(${(rnd(Math.floor(t * 24)) - 0.5) * 30}px, ${(rnd(Math.floor(t * 24) + 1) - 0.5) * 30}px)`;
};

window.ready = Promise.all([...document.images].map((im) => (im.complete ? Promise.resolve() : new Promise((r) => (im.onload = im.onerror = r))))).then(() => document.fonts.ready);
