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

// ---------- RepGrade: hvorfor (bare sanne påstander om RepGrade) ----------
// [fra, til, skjermbilde eller spesial, overskrift (*grønn*), undertekst]
const FEATS = [
  [10.38, 11.03, 'free', '*100%* free.', 'No paywall. No trial. No catch.'],
  [11.03, 11.66, 'level', 'A strength level for *every* lift.', 'From Newbie to the very top.'],
  [11.66, 12.28, 'challenge-bench', 'Challenge your *friends*.', 'First to 80 kg wins.'],
  [12.28, 12.91, 'feed-markus-fire', 'See every *set* they log.', 'Kudos included 🔥'],
  [12.91, 13.56, 'tab-top', 'Climb the *leaderboards*.', 'Global, or just your level.'],
  [13.56, 14.35, 'import', 'Switching? *Bring it all.*', 'Import from Hevy, Strong & Lyfto.'],
  [14.35, 15.07, 'home', 'Works *offline.*', 'Private by default. Bodyweight never shared.'],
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
const PHONES = {};
for (const name of ['home', 'level', 'challenge-bench', 'feed-markus-fire', 'tab-top', 'social-top']) {
  const ph = document.createElement('div');
  ph.className = 'phone';
  ph.innerHTML = `<div class="scr"><img src="shots/${name}.png"><i class="sweep"></i></div>`;
  $('phones').appendChild(ph);
  PHONES[name] = ph;
}
const CHIPS = ['Hevy', 'Strong', 'Lyfto'].map((n) => {
  const el = document.createElement('div');
  el.className = 'chip';
  el.textContent = n;
  $('chips').appendChild(el);
  return el;
});
function phone(name, o, { x = 260, y = 640, s = 1, r = 0, ry = 0, scroll = 0, sweep = -1, blur = 0 } = {}) {
  const el = PHONES[name];
  el.style.opacity = o;
  el.style.transform = `perspective(2400px) translate(${x}px, ${y}px) rotate(${r}deg) rotateY(${ry}deg) scale(${s})`;
  el.style.filter = blur > 0.3 ? `blur(${blur}px)` : 'none';
  el.querySelector('img').style.transform = `translateY(${-scroll}px)`;
  el.querySelector('.sweep').style.left = `${lerp(-300, 760, clamp(sweep))}px`;
}
const show = (id, o) => ($(id).style.opacity = o);
const setText = (el, html) => { if (el.innerHTML !== html) el.innerHTML = html; };
const letters = (s) => [...s].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
// Grønne ord: alt mellom * og *
function headWithAccent(s) {
  let on = false;
  return s.split(' ').map((w) => {
    const starts = w.startsWith('*');
    if (starts) on = true;
    const cls = on ? 'g' : '';
    if (w.replace(/[.!?]$/, '').endsWith('*')) on = false;
    return `<span class="w"><span class="${cls}">${w.replace(/\*/g, '')}</span></span>`;
  }).join(' ');
}

function flashAt(t, cuts, strength = 0.85, dur = 0.1) {
  return cuts.reduce((o, a) => (t >= a && t < a + dur ? Math.max(o, strength * (1 - p(t, a, a + dur))) : o), 0);
}

window.renderAt = function renderAt(t) {
  for (const id of ['card', 'dark', 'hero', 'feat', 'end']) show(id, 0);
  for (const n in PHONES) PHONES[n].style.opacity = 0;
  $('head').style.opacity = 0;
  $('sub').style.opacity = 0;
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
  // ===== RepGrade stiger fram =====
  else if (t < FEATS[0][0]) {
    show('hero', 1);
    clouds.forEach((c, i) => {
      const y = 200 + rnd(i + 5) * 1500 - (t - C.hero) * 400 * (0.5 + rnd(i));
      const x = ((rnd(i + 9) * 1600 + t * (30 + rnd(i) * 50)) % 1700) - 500;
      c.style.transform = `translate(${x}px, ${y}px)`;
    });
    if (t < C.word) {
      const v = out5(p(t, C.hero, C.word));
      phone('home', 1, { y: lerp(1700, 380, v), r: lerp(12, 2, v), s: lerp(0.85, 1, v), ry: lerp(-25, 0, v), sweep: p(t, C.hero + 0.2, C.word) });
    } else {
      // REPGRADE: bokstavene spres fra midten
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
      // Telefonen svever ut bak ordet
      const g = io(p(t, C.word, C.word + 0.3));
      phone('home', 1 - g, { y: lerp(380, 300, g), s: lerp(1, 0.9, g), blur: g * 12 });
    }
    $('flash').style.opacity = flashAt(t, [C.hero, C.word], 0.85);
  }
  // ===== Hvorfor RepGrade: én grunn per slag =====
  else if (t < C.end) {
    show('feat', 1);
    $('rays').style.transform = `rotate(${t * 6}deg)`;
    const f = FEATS.find(([a, b]) => t >= a && t < b);
    const [a, b, shot, head, sub] = f;
    const k = p(t, a, b);
    // Overskrift ord for ord
    setText($('head'), headWithAccent(head));
    $('head').style.opacity = 1;
    [...$('head').querySelectorAll('.w > span')].forEach((s, i) => {
      const v = out5(p(t, a + 0.03 + i * 0.045, a + 0.03 + i * 0.045 + 0.24));
      s.style.transform = `translateY(${(1 - v) * 110}%)`;
    });
    $('head').style.transform = `scale(${lerp(1.04, 1, out(p(t, a, a + 0.3)))})`;
    setText($('sub'), sub);
    $('sub').style.opacity = out(p(t, a + 0.18, a + 0.36));
    $('sub').style.transform = `translateY(${(1 - out5(p(t, a + 0.18, a + 0.36))) * 30}px)`;
    // Inn fra siden med sveip (annenhver vei), og en lysstripe over skjermen
    const dir = FEATS.indexOf(f) % 2 ? -1 : 1;
    const inn = out5(p(t, a, a + 0.28));
    const whip = (1 - inn) * dir;
    $('big0').style.opacity = 0;
    $('hub').style.opacity = 0;
    CHIPS.forEach((c) => (c.style.opacity = 0));
    if (shot === 'free') {
      const v = back(p(t, a + 0.05, a + 0.35));
      $('big0').style.opacity = clamp(v * 2);
      $('big0').style.transform = `scale(${lerp(2.2, 1, clamp(v, 0, 1.15))}) rotate(${(1 - clamp(v)) * -6}deg)`;
      shake = 10 * (1 - p(t, a + 0.15, a + 0.4)) * (t > a + 0.15 ? 1 : 0);
    } else if (shot === 'import') {
      // Navnene flyr inn i RepGrade-logoen
      const hub = back(p(t, a + 0.05, a + 0.3));
      $('hub').style.opacity = clamp(hub * 2);
      $('hub').style.transform = `scale(${clamp(hub, 0, 1.2) * (1 + 0.12 * (t > a + 0.62 ? 1 - p(t, a + 0.62, a + 0.75) : 0))})`;
      CHIPS.forEach((c, i) => {
        const start = [[-80, 760], [560, 640], [120, 1700]][i];
        const fly = io(p(t, a + 0.15 + i * 0.07, a + 0.6 + i * 0.05));
        const x = lerp(start[0], 540 - c.offsetWidth / 2, fly);
        const y = lerp(start[1], 1245, fly);
        c.style.opacity = (1 - p(t, a + 0.58 + i * 0.05, a + 0.66 + i * 0.05)) * out(p(t, a + 0.1, a + 0.25));
        c.style.transform = `translate(${x}px, ${y}px) scale(${lerp(1, 0.3, fly)}) rotate(${(i - 1) * 8 * (1 - fly)}deg)`;
      });
    } else {
      const drift = lerp(0, -40, k);
      const scroll = shot === 'level' ? lerp(0, 220, io(k)) : shot === 'tab-top' ? lerp(0, 160, io(k)) : 0;
      phone(shot, 1, { x: 260 + whip * 900, y: 640 + drift, s: lerp(1.02, 0.98, k), r: whip * 8, ry: whip * -30, scroll, sweep: p(t, a + 0.15, a + 0.55), blur: Math.abs(whip) * 16 });
      // Forrige telefon sveiper ut
      const prev = FEATS[FEATS.indexOf(f) - 1];
      if (prev && PHONES[prev[2]] && t < a + 0.2) {
        const o = out5(p(t, a, a + 0.2));
        phone(prev[2], 1 - o, { x: 260 - dir * o * 900, y: 600, r: -dir * o * 8, ry: dir * o * 30, blur: o * 16 });
      }
    }
    $('flash').style.opacity = flashAt(t, [a], 0.35, 0.08);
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
