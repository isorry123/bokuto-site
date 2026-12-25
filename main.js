// Bokuto's page: the street at the top, the price tag, the sounds and the film loops.

// The trailer: a YouTube link such as 'https://youtu.be/...', or a film of our own such as 'media/trailer.mp4'.
// While this is empty, the page doesn't mention a trailer at all.
const TRAILER = 'https://youtu.be/NHNmvW4t9Fw';

// The buy button: the full address of the store page. While the link is empty, nothing on the page offers the game for sale.
// The price may stay empty. With one, the button shows it after the words.
const BUY = { link: 'https://isorry123.itch.io/bokuto', words: 'Buy the game', price: '$15' };

const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

// ---------- sounds: loaded on the first swing, because browsers stay silent until somebody does something ----------
const NAMES = ['hit1', 'hit2', 'swing', 'launch', 'metal', 'wood', 'land', 'meow', 'slam', 'yelp1', 'yelp2', 'ting', 'boing'];
let soundOn = store.get('bokuto-sound') !== '0', ear = null; const sounds = {};
function wakeSound() {
  if (ear) { if (ear.state === 'suspended') ear.resume(); return; }
  const Ear = window.AudioContext || window.webkitAudioContext; if (!Ear) return;
  ear = new Ear();
  for (const n of NAMES) fetch(`sound/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ear.decodeAudioData(b)).then((b) => { sounds[n] = b; }).catch(() => {});
}
function play(name, loud = 1) {
  if (!soundOn || !ear || !sounds[name]) return;
  const s = ear.createBufferSource(), g = ear.createGain(); s.buffer = sounds[name]; s.playbackRate.value = .94 + Math.random() * .12; g.gain.value = loud * .55; s.connect(g).connect(ear.destination); s.start();
}
const soundBtn = $('#sound');
const showSound = () => { soundBtn.setAttribute('aria-pressed', String(soundOn)); soundBtn.textContent = soundOn ? 'Sound on' : 'Sound off'; };
soundBtn.addEventListener('click', () => { soundOn = !soundOn; store.set('bokuto-sound', soundOn ? '1' : '0'); showSound(); if (soundOn) wakeSound(); });
showSound();

// ---------- the price tag ----------
const tag = $('#tag'), yenEl = $('#yen'), chainEl = $('#chain'), words = $('#words'), pad = $('#pad'), hint = $('#hint');
let yen = 0, shown = 0, counting = false, played = false;
function count() { shown += Math.max(1, Math.ceil((yen - shown) * .16)); if (shown >= yen) { shown = yen; counting = false; } yenEl.textContent = '¥' + shown.toLocaleString('en-US'); if (counting) requestAnimationFrame(count); }
function word(text, at, cls = '') {
  const w = document.createElement('span'); w.className = 'word ' + cls; w.textContent = text;
  const r = words.getBoundingClientRect(); w.style.left = Math.max(70, Math.min(r.width - 70, at.x)) + 'px'; w.style.top = Math.max(95, Math.min(r.height - 40, at.y)) + 'px'; w.style.setProperty('--tilt', (Math.random() * 14 - 7).toFixed(1) + 'deg');
  w.addEventListener('animationend', () => w.remove()); words.append(w);
}
const page = {
  word, sound: play,
  money(amount, chain, at) {
    yen += amount * chain; if (!counting) { counting = true; requestAnimationFrame(count); }
    word(`¥${amount.toLocaleString('en-US')}${chain > 1 ? ' x' + chain : ''}`, { x: at.x, y: at.y - 46 }, 'yen');
    if (!still) tag.animate([{ transform: 'rotate(-3deg) scale(1)' }, { transform: 'rotate(4deg) scale(1.12)' }, { transform: 'rotate(-3deg) scale(1)' }], { duration: 260, easing: 'ease-out' });
    this.chain(chain);
  },
  chain(n) { chainEl.textContent = n > 1 ? `x${n}!` : ''; },
  swing(dir) {
    if (!played) { played = true; document.body.classList.add('played'); }
    const b = pad.querySelector(`[data-dir="${dir}"]`); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 260);
  },
  lookUp(yes) { document.body.classList.toggle('lookup', yes); },
  star() { hint.textContent = 'That one left town. Now try the cat.'; hint.classList.add('back'); setTimeout(() => hint.classList.remove('back'), 6000); },
  place(at) { pad.style.left = at.x + 'px'; pad.style.top = at.y + 'px'; hint.style.left = at.x + 'px'; },
};

// ---------- the street ----------
let street = null;
const swing = (dir) => { wakeSound(); if (street) street.swing(dir); };
pad.addEventListener('click', (e) => { const b = e.target.closest('[data-dir]'); if (b) swing(b.dataset.dir); });
$('#street').addEventListener('pointerdown', wakeSound);
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
addEventListener('keydown', (e) => {
  const dir = KEYS[e.key] || KEYS[e.key.toLowerCase()];
  if (!dir || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|VIDEO)$/.test(e.target.tagName) || scrollY > innerHeight * .45) return;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { if (!played) return; e.preventDefault(); } // up and down scroll the page until somebody has started fighting
  swing(dir);
});
(async () => {
  try {
    await Promise.race([document.fonts.load('40px "Dela Gothic One"', 'しょうてんがいラーメンおちゃさかなくすりとこやおもちゃまねききっさはなや'), new Promise((r) => setTimeout(r, 1500))]);
    const { createStreet } = await import('./street.js');
    street = createStreet($('#street'), page); window.street = street;
    document.body.classList.add('ready');
  } catch (err) { console.warn('The street needs WebGL:', err); document.body.classList.add('flatstreet'); }
})();

// ---------- the trailer ----------
if (TRAILER) {
  document.querySelectorAll('[data-trailer]').forEach((e) => { e.hidden = false; });
  document.querySelectorAll('[data-notrailer]').forEach((e) => { e.hidden = true; });
  const id = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/.exec(TRAILER)?.[1], film = document.createElement(id ? 'iframe' : 'video');
  if (id) Object.assign(film, { src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: 'The Bokuto trailer', allow: 'encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, loading: 'lazy' });
  else { Object.assign(film, { src: TRAILER, controls: true, playsInline: true, preload: 'none', poster: 'media/trailer.webp' }); film.setAttribute('aria-label', 'The Bokuto trailer, 51 seconds, with music'); }
  $('#film').append(film);
}

// ---------- the buy button ----------
if (BUY.link) {
  const words = BUY.price ? `${BUY.words}, ${BUY.price}` : BUY.words;
  document.querySelectorAll('[data-buy=words]').forEach((e) => { e.textContent = words; });
  document.querySelectorAll('[data-buy=link]').forEach((a) => { a.href = BUY.link; a.hidden = false; });
  document.querySelectorAll('[data-nobuy]').forEach((e) => { e.hidden = true; });
}

// ---------- film loops only run while somebody can see them ----------
const loops = document.querySelectorAll('video.loop');
if (still) loops.forEach((v) => { v.controls = true; });
else { const io = new IntersectionObserver((list) => list.forEach(({ target: v, isIntersecting: here }) => { if (here) v.play().catch(() => {}); else v.pause(); }), { threshold: .35 }); loops.forEach((v) => io.observe(v)); }

// ---------- the row of films ----------
const row = $('#films'), move = (by) => row.scrollBy({ left: by * row.firstElementChild.getBoundingClientRect().width * 1.03, behavior: still ? 'auto' : 'smooth' });
$('#back').addEventListener('click', () => move(-1)); $('#next').addEventListener('click', () => move(1));
row.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); move(e.key === 'ArrowLeft' ? -1 : 1); } });
