// The street at the top of the page: one samurai, a queue of thugs, and four ways to send them off.
// Every shape in here is made by this file. The game's bought models may not be handed out, so none of them are used.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const INK = 0x2b2a33, RED = 0xe8483b, TEAL = 0x1fa7a0, YELLOW = 0xffc933, PAPER = 0xfff6e0;
const JP = '"Dela Gothic One", "Hiragino Sans", "Yu Gothic", sans-serif';
const GRAVITY = 14;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function createStreet(box, on) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  box.appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = picture(8, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#1277ee'); g.addColorStop(.55, '#3f9dfb'); g.addColorStop(1, '#a9dcff');
    c.fillStyle = g; c.fillRect(0, 0, 8, 512);
  });
  scene.fog = new THREE.Fog(0xa9d4fb, 24, 95);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 220);

  // ---------- the look: two flat tones and an ink line ----------
  const steps = new THREE.DataTexture(new Uint8Array([120, 120, 255, 255]), 4, 1, THREE.RedFormat);
  steps.needsUpdate = true;
  const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
  const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  const toonMap = (map) => new THREE.MeshToonMaterial({ map, gradientMap: steps });

  scene.add(new THREE.HemisphereLight(0xdfe4ff, 0xd9b6e0, 1.75));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.3);
  sun.position.set(7, 13, 7); sun.target.position.set(0, 0, -5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -14, near: 1, far: 45 });
  scene.add(sun, sun.target);

  function picture(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function paint(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  const block = (w, h, d, color, ...at) => paint(new THREE.BoxGeometry(w, h, d), color, ...at);
  const rod = (top, bottom, h, color, ...at) => paint(new THREE.CylinderGeometry(top, bottom, h, 10), color, ...at);
  const ball = (r, color, sx, sy, sz, ...at) => { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(sx, sy, sz); return paint(g, color, ...at); };

  // An ink line is the same shape, a little fatter and inside out. Corners share one normal, so the line never tears.
  function fatter(geo, w) {
    const p = geo.attributes.position, n = geo.attributes.normal, sums = new Map(), key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let i = 0; i < p.count; i++) {
      const k = key(i), s = sums.get(k) || V(0, 0, 0);
      s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); sums.set(k, s);
    }
    for (const s of sums.values()) s.normalize();
    const out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const s = sums.get(key(i));
      out[i * 3] = p.getX(i) + s.x * w; out[i * 3 + 1] = p.getY(i) + s.y * w; out[i * 3 + 2] = p.getZ(i) + s.z * w;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); return g;
  }
  function solid(parts, line = .018, material = toon) {
    const geo = Array.isArray(parts) ? mergeGeometries(parts) : parts, m = new THREE.Mesh(geo, material);
    m.castShadow = m.receiveShadow = true;
    if (line) m.add(new THREE.Mesh(fatter(geo, line), inkMat));
    return m;
  }

  // ---------- the street ----------
  const stat = [];
  {
    const tiles = ['#f3cf9c', '#f7dbb0', '#eec08d', '#f1c9a6', '#e9c3b4'];
    const ground = picture(1024, 1024, (c) => {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = tiles[(x * 3 + y * 5 + ((x * y) % 3)) % 5]; c.fillRect(x * 128, y * 128, 128, 128); }
      c.strokeStyle = 'rgba(120,70,80,.28)'; c.lineWidth = 3;
      for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 1024); c.moveTo(0, i * 128); c.lineTo(1024, i * 128); c.stroke(); }
    });
    ground.wrapS = ground.wrapT = THREE.RepeatWrapping; ground.repeat.set(5, 5);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), toonMap(ground));
    g.rotation.set(-Math.PI / 2, 0, Math.PI / 4); g.position.z = -18; g.receiveShadow = true; scene.add(g);
  }
  const signs = [];
  function house(side, z, w, h, wall, roof, awning, words, signColor) {
    const parts = [], d = 5, f = d / 2;
    parts.push(block(w, h, d, wall, 0, h / 2, 0), block(w + .5, .28, d + .5, roof, 0, h + .14, 0));
    parts.push(block(w - .8, 2.2, .12, 0x4a4258, 0, 1.1, f), block(.14, 2.2, .16, PAPER, -w / 6, 1.1, f + .03), block(.14, 2.2, .16, PAPER, w / 6, 1.1, f + .03));
    for (let i = 0; i < 8; i++) { const sw = (w - .4) / 8; parts.push(block(sw, .07, 1.3, i % 2 ? PAPER : awning, -w / 2 + .2 + sw * (i + .5), 2.55, f + .55, .38)); }
    for (const x of [-w / 4, w / 4]) parts.push(block(w / 3.6, 1.05, .1, 0x7fb4dd, x, h - 1.05, f), block(w / 3.6 + .16, .12, .3, PAPER, x, h - 1.62, f + .06), block(.08, 1.05, .14, PAPER, x, h - 1.05, f));
    parts.push(block(.8, .55, .4, 0xe8e4ee, w / 2 - .6, h + .55, 0));
    const m = new THREE.Matrix4().makeRotationY(side < 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(side * (5.6 + d / 2), 0, z);
    parts.forEach((p) => stat.push(p.applyMatrix4(m)));
    const sign = new THREE.Mesh(new THREE.BoxGeometry(w * .72, .8, .14), toonMap(picture(512, 128, (c) => {
      c.fillStyle = signColor; c.fillRect(0, 0, 512, 128); c.fillStyle = '#fff6e0'; c.font = `84px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(words, 256, 68, 470);
    })));
    sign.position.set(0, 3.1, f + .12); sign.applyMatrix4(m); signs.push(sign); scene.add(sign);
  }
  house(-1, -2.4, 6, 5.2, 0xf0d9b5, 0x47506e, RED, 'ラーメン', '#d8392c');
  house(-1, -8.8, 6, 6.4, 0xd9a68a, 0x5b4a62, TEAL, 'おちゃ', '#1c8f89');
  house(-1, -15.4, 6.4, 5.4, 0xf2e4cf, 0x47506e, YELLOW, 'さかな', '#3c78c4');
  house(1, -2.9, 6, 5.8, 0xc9a5a0, 0x47506e, 0x3f9a6a, 'くすり', '#2f8f5b');
  house(1, -9.4, 6, 5, 0xf0d9b5, 0x5b4a62, RED, 'とこや', '#e08a1e');
  house(1, -16, 6.4, 6.6, 0xe3c0a4, 0x47506e, 0x4a90d9, 'おもちゃ', '#d8392c');
  house(-1, -22, 6.4, 6.2, 0xc9a5a0, 0x47506e, 0x4a90d9, 'きっさ', '#7d4bb0');
  house(1, -22.6, 6.4, 5.2, 0xf2e4cf, 0x5b4a62, RED, 'はなや', '#2f8f5b');
  // the red gate and its sign
  for (const x of [-4.1, 4.1]) stat.push(rod(.24, .28, 5.4, RED, x, 2.7, -21), rod(.36, .38, .6, INK, x, .3, -21));
  stat.push(block(10, .42, .5, RED, 0, 5.5, -21), block(9, .3, .4, RED, 0, 4.5, -21), block(10.6, .16, .7, INK, 0, 5.78, -21));
  {
    const s = new THREE.Mesh(new THREE.BoxGeometry(4.6, .86, .3), toonMap(picture(768, 144, (c) => {
      c.fillStyle = '#fff6e0'; c.fillRect(0, 0, 768, 144); c.strokeStyle = '#d8392c'; c.lineWidth = 14; c.strokeRect(12, 12, 744, 120);
      c.fillStyle = '#d8392c'; c.font = `80px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('しょうてんがい', 384, 76, 680);
    }))); s.position.set(0, 5, -20.7); scene.add(s);
  }
  // paper lanterns on three strings
  const lamps = [];
  for (const [z, y] of [[-2.6, 5.55], [-16.5, 6.6], [-19, 6.4]]) for (let i = 0; i < 11; i++) {
    const t = i / 10, x = -5.4 + 10.8 * t, dip = Math.sin(Math.PI * t) * 1.05;
    lamps.push(ball(.21, i % 2 ? PAPER : RED, 1, 1.12, 1, x, y - dip - .24, z), rod(.09, .09, .07, INK, x, y - dip - .01, z));
    if (i < 10) { const t2 = (i + 1) / 10, y2 = y - Math.sin(Math.PI * t2) * 1.05, y1 = y - dip; lamps.push(block(Math.hypot(1.08, y2 - y1), .025, .025, INK, x + .54, (y1 + y2) / 2 + .03, z, 0, 0, Math.atan2(y2 - y1, 1.08))); }
  }
  scene.add(solid(stat, .035), solid(lamps, .02));
  // the town behind, pale, and clouds
  {
    const far = [], win = [];
    let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 17; i++) {
      const x = -44 + i * 5.5, h = 8 + r() * 9, z = -40 - r() * 10; far.push(block(5.2, h, 5, i % 2 ? 0xb9c4e2 : 0xc9d2ea, x, h / 2, z));
      for (let yy = 2; yy < h - 1; yy += 1.7) for (let k = -1.5; k < 2; k++) win.push(block(.75, .8, .05, 0x94a8d6, x + k * 1.2, yy, z + 2.52));
    }
    const basic = new THREE.MeshBasicMaterial({ vertexColors: true });
    scene.add(new THREE.Mesh(mergeGeometries([...far, ...win]), basic));
    const puffs = [];
    for (const [x, y, s] of [[-34, 26, 1.2], [-9, 37, .8], [22, 29, 1.4], [44, 20, 1.1], [-56, 17, 1.2], [4, 20, 1]]) for (const [dx, dy, rr] of [[0, 0, 4], [-4.4, -1.2, 2.9], [4.5, -1, 3.1], [1.6, 2.4, 2.8], [-7.6, -2, 1.8], [7.7, -2, 1.9]])
      puffs.push(ball(rr * s, 0xffffff, 1, .78, .5, x + dx * s, y + dy * s, -88));
    const cloud = new THREE.Mesh(mergeGeometries(puffs), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); scene.add(cloud);
  }

  // ---------- the lucky cat ----------
  const cat = new THREE.Group(); cat.position.set(2.1, 0, -12.6); cat.scale.setScalar(.86); cat.rotation.y = -.12; scene.add(cat);
  const FUR = 0xfffaf2, GINGER = 0xf59a3c;
  const catBody = new THREE.Group(); cat.add(catBody);
  cat.add(solid([rod(2.5, 2.7, .9, RED, 0, .45, 0), rod(2.62, 2.62, .16, YELLOW, 0, .92, 0)], .04));
  catBody.add(solid([
    ball(1.9, FUR, 1, 1.15, .92, 0, 2.9, 0), ball(.8, FUR, 1, .62, 1.25, -1.05, 1.35, 1.25), ball(.8, FUR, 1, .62, 1.25, 1.05, 1.35, 1.25),
    ball(1.62, FUR, 1.14, .94, .96, 0, 6, .1), ball(.55, FUR, 1, 1.7, 1, -1.5, 3.6, 1.05, .5, 0, .5), ball(.4, GINGER, 1.5, 1.3, 1, 1.35, 3.6, -1.1),
    ball(.62, GINGER, 1.1, .8, .5, 1.02, 7.02, .72), paint(new THREE.ConeGeometry(.6, 1.15, 4), INK, -1.12, 7.55, 0, 0, .78, .3), paint(new THREE.ConeGeometry(.6, 1.15, 4), GINGER, 1.12, 7.55, 0, 0, .78, -.3),
    paint(new THREE.TorusGeometry(1.42, .17, 8, 24), RED, 0, 4.78, .1, Math.PI / 2), ball(.3, YELLOW, 1, 1, 1, 0, 4.5, 1.6),
  ], .045));
  catBody.add(solid([ // the face
    ball(.36, YELLOW, 1, 1.12, .4, -.62, 6.2, 1.5), ball(.36, YELLOW, 1, 1.12, .4, .62, 6.2, 1.5), ball(.17, INK, 1, 1.35, .5, -.56, 6.2, 1.66), ball(.17, INK, 1, 1.35, .5, .56, 6.2, 1.66),
    ball(.15, 0xf08a9a, 1.3, .8, .7, 0, 5.82, 1.72), ...[-1, 1].map((k) => paint(new THREE.TorusGeometry(.2, .035, 6, 12, Math.PI), INK, k * .2, 5.64, 1.68, Math.PI)), ball(.26, 0xf7a9b0, 1.2, .7, .4, -1.15, 5.68, 1.3), ball(.26, 0xf7a9b0, 1.2, .7, .4, 1.15, 5.68, 1.3),
    ...[-1, 1].flatMap((s) => [[.12], [-.06]].map(([t]) => block(1.05, .035, .035, INK, s * 1.7, 5.8 + t * 1.4, 1.2, 0, -s * .5, s * t))),
  ], .02));
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(.82, .82, .16, 28), [new THREE.MeshToonMaterial({ color: 0xe0a21c, gradientMap: steps }), toonMap(picture(256, 256, (c) => {
    c.fillStyle = '#ffc933'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#b87a10'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke();
    c.fillStyle = '#6b4310'; c.font = `62px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(128, 128); c.rotate(-Math.PI / 2); [...'まねき'].forEach((ch, i) => c.fillText(ch, 0, (i - 1) * 62 + 4));
  })), new THREE.MeshToonMaterial({ color: YELLOW, gradientMap: steps })]);
  coin.scale.z = 1.35; coin.rotation.set(Math.PI / 2 - .12, 0, 0); coin.position.set(-.15, 3.1, 1.95); catBody.add(coin);
  const paw = new THREE.Group(); paw.position.set(1.55, 4.3, .5); catBody.add(paw);
  paw.add(solid([rod(.5, .62, 2.6, FUR, 0, 1.25, 0), rod(.56, .56, .4, GINGER, 0, 1.5, 0), ball(.72, FUR, 1, .92, .9, 0, 2.75, .05), ball(.24, 0xf7a9b0, 1, .8, .5, 0, 2.62, .62), ...[-.36, 0, .36].map((x) => ball(.13, 0xf7a9b0, 1, 1, .6, x, 3.02, .58))], .045));
  const catHit = new THREE.Mesh(new THREE.BoxGeometry(5, 8.6, 4.5)); catHit.position.y = 4.2; catHit.visible = false; cat.add(catHit);
  let catT = 9, pawT = 9;

  // ---------- things to fly into ----------
  const vending = new THREE.Group(); vending.position.set(3, 0, -2.9); vending.rotation.y = -.5; scene.add(vending);
  vending.add(solid([
    block(1.15, 1.95, .8, 0x2f9e68, 0, .98, 0), block(.95, .95, .06, 0xdff3ff, 0, 1.36, .4), block(1.17, .16, .82, PAPER, 0, 1.9, 0), block(.5, .2, .06, INK, -.12, .3, .4), block(.16, .3, .06, YELLOW, .4, .7, .4),
    ...[0, 1].flatMap((r) => [0, 1, 2, 3, 4].map((i) => rod(.065, .065, .24, [RED, YELLOW, 0x4a90d9, 0xf08a9a, TEAL][(i + r * 2) % 5], -.36 + i * .18, 1.14 + r * .42, .44))),
  ], .025));
  let vendT = 9;
  const crates = [[-3, .3, -4.6], [-2.3, .3, -4.4], [-2.8, .9, -4.6], [-2.15, .9, -4.5], [-2.5, 1.5, -4.5]].map(([x, y, z], i) => {
    const m = solid([block(.64, .56, .5, i % 2 ? 0xf2b233 : 0xd8392c), block(.5, .12, .52, PAPER, 0, .05, 0), ...[-.2, 0, .2].map((bx) => rod(.05, .05, .2, 0x6b4a2a, bx, .34, 0))], .018);
    m.position.set(x, y, z); m.rotation.y = rand(-.3, .3); m.userData = { home: m.position.clone(), turn: m.rotation.y, v: V(0, 0, 0), t: 9 }; scene.add(m); return m;
  });

  // ---------- people ----------
  const shirt = (base, spot, dots) => picture(256, 256, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      const x = r() * 256, y = r() * 256, q = dots ? 7 + r() * 5 : 12 + r() * 8;
      c.fillStyle = spot; for (let k = 0; k < (dots ? 1 : 5); k++) { c.beginPath(); c.arc(x + (dots ? 0 : Math.cos(k * 1.257) * q), y + (dots ? 0 : Math.sin(k * 1.257) * q), dots ? q : q * .55, 0, 7); c.fill(); }
      c.fillStyle = dots ? '#7a4a1c' : '#ffd85a'; c.beginPath(); c.arc(x, y, q * .45, 0, 7); c.fill();
    }
  });
  const shirts = [[toonMap(shirt('#eeb14e', '#3a2a22', true)), 0xeeb14e, 0x2d2b36], [toonMap(shirt('#d8392c', '#fff6e0')), 0xd8392c, 0xf4eee6], [toonMap(shirt('#7d4bb0', '#ffb7d2')), 0x7d4bb0, 0xf4eee6], [toonMap(shirt('#3c78c4', '#ffffff')), 0x3c78c4, 0xf4eee6]];
  const skins = [0xf0bd93, 0xd79a6c, 0xb47747];

  function limb(parts, x, y) { const g = new THREE.Group(); g.position.set(x, y, 0); g.add(solid(parts, .016)); return g; }
  function makeThug(i) {
    const [cloth, sleeve, trousers] = shirts[i % shirts.length], skin = skins[i % 3], g = new THREE.Group();
    const chest = new THREE.CylinderGeometry(.27, .2, .58, 12); chest.scale(1, 1, .72); chest.translate(0, .33, 0);
    g.add(solid(chest, .016, cloth));
    g.add(solid([
      ball(.19, trousers, 1, .7, .8, 0, .02, 0), rod(.07, .08, .14, skin, 0, .66, 0), ball(.165, skin, .95, 1.15, 1, 0, .84, .01), ball(.045, skin, 1, .8, 1, 0, .82, .18),
      ball(.18, INK, 1, .75, 1.02, 0, .95, -.03), i % 2 ? ball(.12, INK, 1.25, .75, 1.5, 0, 1.04, .1) : ball(.13, INK, 1, .6, 1, 0, 1.05, 0), block(.29, .075, .05, INK, 0, .87, .155), block(.12, .025, .03, INK, 0, .755, .165),
    ], .016));
    const arm = () => [rod(.085, .1, .24, sleeve, 0, -.1, 0), rod(.055, .05, .34, skin, 0, -.36, 0), ball(.07, skin, 1, 1, 1, 0, -.56, 0)];
    const leg = () => [rod(.1, .085, .8, trousers, 0, -.4, 0), block(.13, .09, .28, INK, 0, -.85, .05)];
    const man = { g, armL: limb(arm(), -.3, .53), armR: limb(arm(), .3, .53), legL: limb(leg(), -.11, -.02), legR: limb(leg(), .11, -.02), state: 'gone', t: 0, v: V(0, 0, 0), spin: V(0, 0, 0), beat: rand(0, 6), slot: 0 };
    const broom = new THREE.Group(); broom.add(solid([rod(.022, .022, 1.35, 0x9a6a3a, 0, .1, 0), paint(new THREE.CylinderGeometry(.05, .19, .5, 7), 0xd9a441, 0, -.75, 0), rod(.07, .07, .06, RED, 0, -.52, 0)], .012));
    broom.position.set(0, -.56, .05); broom.rotation.x = 2.5; man.armR.add(broom); man.broom = broom;
    g.add(man.armL, man.armR, man.legL, man.legR); g.visible = false; scene.add(g); return man;
  }
  const men = Array.from({ length: 8 }, (_, i) => makeThug(i));
  const slots = [V(0, 0, -1.75), V(-.75, 0, -5.6), V(1.35, 0, -5.2), V(.35, 0, -7.2)];
  const line = [];
  function enter(at) {
    const m = men.find((x) => x.state === 'gone' && !line.includes(x)); if (!m) return;
    m.g.visible = true; m.g.scale.set(1, 1, 1); m.g.quaternion.identity(); m.broom.visible = true; m.state = 'stand'; m.t = 0;
    m.g.position.copy(at || V(Math.random() < .5 ? -4.6 : 4.6, 0, -7)); line.push(m);
  }
  slots.forEach((s) => enter(s.clone()));

  // the hero, seen from behind
  const hero = new THREE.Group(); scene.add(hero);
  const trunk = new THREE.Group(); trunk.position.y = .9; hero.add(trunk);
  const robe = new THREE.CylinderGeometry(.27, .22, .6, 12); robe.scale(1, 1, .74);
  const skirt = new THREE.CylinderGeometry(.23, .34, .58, 12); skirt.scale(1, 1, .82);
  trunk.add(solid([
    paint(robe, TEAL, 0, .34, 0), paint(skirt, TEAL, 0, -.2, 0), paint(new THREE.TorusGeometry(.225, .04, 8, 18).scale(1, .8, 1), 0xd9b070, 0, .06, 0, Math.PI / 2), block(.05, .3, .04, 0xd9b070, .12, -.1, .23, .1, 0, .15),
    block(.15, .14, .02, 0x3c6fae, -.09, .42, .195, .03, 0, .1), block(.17, .15, .02, 0x167f7a, .1, -.27, .265, -.12, 0, -.12),
    rod(.07, .08, .14, 0xf0bd93, 0, .68, 0), ball(.17, 0xf0bd93, .95, 1.12, 1, 0, .87, -.01), ball(.19, 0x24222c, 1, .95, 1.02, 0, .93, .025), ball(.05, 0xf0bd93, .6, 1, .8, -.175, .86, 0), ball(.05, 0xf0bd93, .6, 1, .8, .175, .86, 0),
    rod(.045, .06, .12, 0x24222c, 0, 1.13, .05), ball(.1, 0x24222c, .8, 1.1, 1, 0, 1.24, .1, -.6), ball(.05, PAPER, 1.1, .5, 1.1, 0, 1.15, .05),
  ], .02));
  const bare = () => [rod(.075, .06, .5, 0xf0bd93, 0, -.25, 0), block(.12, .07, .27, 0xc89055, 0, -.52, -.05)];
  const heroL = limb(bare(), -.14, .55), heroR = limb(bare(), .14, .55); hero.add(heroL, heroR);
  heroL.position.z = -.16; heroR.position.z = .14; heroL.rotation.y = .2; heroR.rotation.y = -.4;
  const arms = new THREE.Group(); arms.position.y = .5; arms.rotation.order = 'YXZ'; trunk.add(arms);
  const sleeve = (s) => { const g = [rod(.1, .13, .3, TEAL, s * .2, -.01, -.13, 1.35, 0, s * .5), rod(.06, .05, .3, 0xf0bd93, s * .1, -.05, -.36, 1.4, 0, s * .45), ball(.07, 0xf0bd93, 1, 1, 1, s * .02, -.06, -.5 - (s > 0 ? .06 : 0))]; return g; };
  const wood = [0, 1, 2, 3, 4, 5].map((i) => block(.042 - i * .003, .062 - i * .004, .24, i ? 0xb5743a : 0x8a5528, 0, -.06 + i * i * .0065, -.42 - i * .22, i * .055));
  arms.add(solid([...sleeve(-1), ...sleeve(1), ...wood], .016));

  // the white sweep behind the blade
  const sweepMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const rimMat = sweepMat.clone(); rimMat.color.set(YELLOW);
  const sweep = new THREE.Group(); sweep.add(new THREE.Mesh(new THREE.RingGeometry(1.1, 1.72, 40, 1, 0, 2.7), sweepMat), new THREE.Mesh(new THREE.RingGeometry(1.72, 1.84, 40, 1, 0, 2.7), rimMat));
  sweep.position.y = 1.32; sweep.visible = false; scene.add(sweep); let sweepT = 9;

  // ---------- bits: dust, cans and stars ----------
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .45 : 1; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: .25, bevelEnabled: false });
  const kinds = {
    dust: () => solid([paint(new THREE.IcosahedronGeometry(.2, 1), 0xfff3dc)], .02), star: () => solid(paint(starGeo.clone().scale(.12, .12, .12), YELLOW), .018),
    can: () => solid([rod(.06, .06, .2, pick([RED, YELLOW, 0x4a90d9, TEAL])), rod(.05, .05, .21, 0xe8e4ee)], .012),
  };
  const bits = [];
  for (const [k, n] of [['dust', 16], ['star', 12], ['can', 14]]) for (let i = 0; i < n; i++) { const m = kinds[k](); m.visible = false; scene.add(m); bits.push({ k, m, t: 9, life: 1, v: V(0, 0, 0), s: 1 }); }
  function burst(k, at, n, speed, up = 2, dir = V(0, 0, 0)) {
    for (const b of bits) {
      if (n <= 0) break; if (b.k !== k || b.t < b.life) continue; n--;
      b.t = 0; b.life = k === 'dust' ? rand(.35, .6) : k === 'can' ? 1.9 : rand(.5, .8); b.s = rand(.7, 1.3); b.m.visible = true;
      b.m.position.copy(at); b.v.set(rand(-1, 1) * speed + dir.x, rand(.3, 1) * up, rand(-1, 1) * speed + dir.z); b.m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
    }
  }
  const twinkleShape = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? .16 : 1; twinkleShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const twinkle = new THREE.Mesh(new THREE.ShapeGeometry(twinkleShape), new THREE.MeshBasicMaterial({ color: 0xfff7c9, fog: false })); twinkle.visible = false; scene.add(twinkle); let twinkleT = 9;

  // ---------- words, money and sounds go to the page ----------
  const seen = V(0, 0, 0);
  function onScreen(p) { seen.copy(p).project(camera); return { x: (seen.x + 1) / 2 * W, y: (1 - seen.y) / 2 * H }; }
  const say = (word, p, cls) => on.word(word, onScreen(p), cls);
  let chain = 0, chainT = 0, launches = 0;
  const pay = (yen, p) => on.money(yen, Math.max(1, chain), onScreen(p));

  // ---------- fighting ----------
  const REST = { yaw: .3, pitch: .62 };
  const MOVES = { // where the blade starts and ends
    right: [{ yaw: 1.9, pitch: .1 }, { yaw: -1.8, pitch: 0 }], left: [{ yaw: -1.9, pitch: .1 }, { yaw: 1.8, pitch: 0 }],
    down: [{ yaw: 0, pitch: 2.35 }, { yaw: 0, pitch: -.75 }], up: [{ yaw: .1, pitch: -1.15 }, { yaw: 0, pitch: 2 }],
  };
  const WIND = .12, CUT = .1, HOLD = .12, BACK = .26;
  let move = null, moveT = 0, landed = true, next = null, from = { ...REST }, pose = { ...REST }, freeze = 0, shake = 0, watch = null, watchK = 0, up = false;

  function swing(dir) {
    if (move && moveT < WIND + CUT + .06) { next = dir; return; }
    move = dir; moveT = 0; landed = false; from = { ...pose }; on.swing(dir);
  }
  function strike(dir) {
    on.sound('swing', .5);
    sweepT = 0; sweep.visible = true; sweep.rotation.set(0, 0, 0);
    if (dir === 'left' || dir === 'right') sweep.rotation.set(-Math.PI / 2, 0, .22); else sweep.rotation.set(0, Math.PI / 2, dir === 'up' ? -.95 : -.8);
    const m = line[0]; if (!m || m.g.position.z < -3.7) { on.word('スカッ', onScreen(V(0, 2, -1.6)), 'small'); return; }
    line.shift(); setTimeout(() => enter(), 250);
    chain = chainT > 0 ? chain + 1 : 1; chainT = 3.2;
    const at = m.g.position.clone(); at.y = 1.35;
    freeze = .075; shake = still ? 0 : .16;
    on.sound(pick(['hit1', 'hit2']), 1); burst('star', at, 5, 3, 4); burst('dust', at, 3, 2, 2);
    m.t = 0; m.goal = null; m.broom.visible = false; m.g.position.y = .92;
    if (dir === 'down') {
      m.state = 'flat'; m.g.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); m.g.position.y = .1; m.g.position.z += .25;
      say('ペシャッ', V(at.x, 1.9, at.z), ''); pay(600, at); setTimeout(() => { on.sound('slam', .8); burst('dust', V(at.x, .15, at.z), 7, 3.5, 1); }, 70); return;
    }
    launches++; on.sound('launch', .7); setTimeout(() => on.sound(pick(['yelp1', 'yelp2']), .5), 90);
    const side = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
    m.spin.set(side ? rand(-3, 3) : -9, rand(-3, 3), side * -11);
    say('ドカーン', V(at.x, 2.25, at.z), '');
    if (launches % 4 === 0) { m.state = 'star'; m.p0 = m.g.position.clone(); m.p1 = V(side * 20 + (side ? 0 : 5), 44, -84); watch = m; return; }
    m.state = 'fly'; pay(900, at);
    if (dir === 'right') aim(m, V(2.75, 1.3, -2.55), .36, V(-2.2, 3.4, 1.2), hitVending);
    else if (dir === 'left') aim(m, V(-2.3, 1.15, -4.2), .42, V(-.8, 3, .8), hitCrates);
    else aim(m, V(1.9, 4.2, -10.4), 1.15, V(-2.4, 1.5, 2.6), hitCat);
  }
  function aim(m, target, time, after, fn) {
    m.v.copy(target).sub(m.g.position).divideScalar(time); m.v.y += GRAVITY * time / 2; m.goal = { time, after, fn };
  }
  function hitVending(p) { vendT = 0; shake = still ? 0 : .22; on.sound('metal', 1); say('ガシャーン', p, 'red'); burst('can', V(2.8, 1.1, -2.3), 9, 2.2, 5, V(-1, 0, 1.6)); burst('star', p, 4, 3, 3); pay(2500, p); }
  function hitCrates(p) {
    shake = still ? 0 : .18; on.sound('wood', 1); say('バキッ', p, 'teal'); burst('dust', p, 5, 2, 2); pay(1200, p);
    for (const c of crates) { c.userData.t = 0; c.userData.v.set(rand(-3, .5), rand(3, 6), rand(-2, 2)); c.userData.w = V(rand(-7, 7), rand(-7, 7), rand(-7, 7)); }
  }
  function hitCat(p) { catT = 0; on.sound('boing', .7); setTimeout(() => on.sound('meow', .6), 120); say('ボヨヨン', p, 'yellow'); burst('star', p, 6, 4, 3); pay(3000, p); }
  function slamPaw() {
    if (pawT < 1.6) return; pawT = 0; on.sound('meow', .8);
    setTimeout(() => {
      shake = still ? 0 : .4; on.sound('slam', 1); say('ドスーン', V(2.4, 3, -8), 'red'); burst('dust', V(3, .3, -9), 12, 6, 2);
      const hit = line.splice(1); chain = chainT > 0 ? chain + hit.length : hit.length; chainT = 3.2;
      hit.forEach((m, i) => { m.state = 'fly'; m.t = 0; m.goal = null; m.broom.visible = false; m.g.position.y = .95; m.v.set(rand(-3, 3), rand(7, 10), rand(.5, 2)); m.spin.set(rand(-9, 9), 2, rand(-9, 9)); pay(900, m.g.position.clone().setY(1.5)); setTimeout(() => enter(), 700 + i * 350); });
    }, 330);
  }

  const lying = new THREE.Quaternion(), euler = new THREE.Euler(), dq = new THREE.Quaternion();
  function flail(m, k) { const t = m.t * 17 + m.beat; m.armL.rotation.set(Math.sin(t) * 1.3 * k, 0, (-1.7 + Math.sin(t * .7) * .6) * k); m.armR.rotation.set(Math.cos(t) * 1.3 * k, 0, (1.7 + Math.cos(t * .8) * .6) * k); m.legL.rotation.set(Math.sin(t + 1) * .9 * k, 0, -.35 * k); m.legR.rotation.set(-Math.sin(t + 1) * .9 * k, 0, .35 * k); }
  function leave(m) { m.state = 'gone'; m.g.visible = false; burst('dust', V(m.g.position.x, .3, m.g.position.z), 5, 1.4, 1.6); }
  function moveMan(m, dt) {
    const g = m.g; m.t += dt;
    if (m.state === 'stand') {
      const goal = slots[Math.max(0, line.indexOf(m))], dx = goal.x - g.position.x, dz = goal.z - g.position.z, d = Math.hypot(dx, dz), first = m === line[0], speed = first ? 7 : 4;
      const run = d > .06; if (run) { const s = Math.min(d, speed * dt) / d; g.position.x += dx * s; g.position.z += dz * s; }
      const t = m.t * (run ? 15 : 3) + m.beat, k = run ? .85 : .04;
      g.position.y = .92 + (run ? Math.abs(Math.sin(t)) * .07 : Math.sin(t) * .008); g.rotation.set(run ? .15 : 0, Math.atan2(-g.position.x, 3 - g.position.z) * .7, 0);
      m.legL.rotation.set(Math.sin(t) * k, 0, -.06); m.legR.rotation.set(-Math.sin(t) * k, 0, .06);
      m.armL.rotation.set(run ? -Math.sin(t) * .8 : -.35, 0, -.25); m.armR.rotation.set(first ? -1.75 + Math.sin(m.t * 5) * .13 : -.5, 0, .2);
    } else if (m.state === 'fly') {
      m.v.y -= GRAVITY * dt; g.position.addScaledVector(m.v, dt);
      euler.set(m.spin.x * dt, m.spin.y * dt, m.spin.z * dt); g.quaternion.premultiply(dq.setFromEuler(euler)); flail(m, 1);
      if (m.goal && m.t >= m.goal.time) { const o = m.goal; m.goal = null; o.fn(g.position.clone()); m.v.copy(o.after); m.spin.multiplyScalar(-.45); }
      if (Math.abs(g.position.x) > 4.9 && !m.goal) { g.position.x = Math.sign(g.position.x) * 4.9; m.v.x *= -.4; }
      if (g.position.y < .22 && m.v.y < 0) {
        g.position.y = .22; on.sound('land', Math.min(1, -m.v.y / 9)); burst('dust', g.position, 3, 1.6, 1.2);
        if (m.v.y < -4) { m.v.y *= -.34; m.v.x *= .6; m.v.z *= .6; m.spin.multiplyScalar(.5); }
        else { m.state = 'lie'; m.t = 0; const f = V(0, 1, 0).applyQuaternion(g.quaternion); lying.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.atan2(-f.x, -f.z), 'YXZ')); m.rest = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, f.z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)); }
      }
    } else if (m.state === 'lie') {
      g.position.x += m.v.x * dt; g.position.z += m.v.z * dt; m.v.multiplyScalar(Math.max(0, 1 - 6 * dt)); g.quaternion.slerp(m.rest, Math.min(1, dt * 12)); g.position.y += (.17 - g.position.y) * Math.min(1, dt * 12);
      flail(m, Math.max(.25, 1 - m.t * 3)); m.t > 1.3 && leave(m);
    } else if (m.state === 'flat') {
      const k = m.t < .1 ? m.t / .1 : 1 + Math.sin((m.t - .1) * 26) * .14 * Math.exp(-(m.t - .1) * 7);
      g.scale.set(1 + .3 * k, 1 + .12 * k, 1 - .68 * k); m.armL.rotation.set(0, 0, -1.8); m.armR.rotation.set(0, 0, 1.8); m.legL.rotation.set(0, 0, -.5); m.legR.rotation.set(0, 0, .5);
      if (m.t > 1.5) leave(m);
    } else if (m.state === 'star') {
      const k = Math.min(1, m.t / 1.55); g.position.lerpVectors(m.p0, m.p1, 1 - (1 - k) ** 1.7); euler.set(m.spin.x * dt, m.spin.y * dt, m.spin.z * dt); g.quaternion.premultiply(dq.setFromEuler(euler)); flail(m, 1);
      if (k === 1) { m.state = 'gone'; g.visible = false; twinkle.position.copy(m.p1); twinkle.visible = true; twinkleT = 0; on.sound('ting', .9); say('キラーン！', V(m.p1.x, m.p1.y - 11, m.p1.z), 'high'); pay(5000, V(m.p1.x, m.p1.y - 13, m.p1.z)); setTimeout(() => { if (watch === m) watch = null; }, 700); on.star(); }
    }
  }

  // ---------- camera ----------
  let W = 1, H = 1; const eye = V(0, 0, 0), look = V(0, 0, 0), aimAt = V(0, 0, 0), mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  function base() { const tall = W / H < .95; eye.set(tall ? 1.35 : 1.9, tall ? 2.2 : 2.15, tall ? 5.3 : 5.2); look.set(tall ? .35 : .15, tall ? 1.95 : 1.95, -3.2); }
  function resize() {
    W = box.clientWidth || 1; H = box.clientHeight || 1; renderer.setSize(W, H, false);
    const a = W / H, wide = W > 860; camera.fov = a < .95 ? 56 : 43; camera.aspect = a;
    if (wide) camera.setViewOffset(W, H, -W * .15, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); base(); camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld();
    on.place(onScreen(V(0, 1.12, -1.6)), W, H); draw(0);
  }

  // ---------- every frame ----------
  function draw(dt) {
    let man = dt; if (freeze > 0) { freeze -= dt; man = 0; }
    chainT -= dt; if (chainT <= 0 && chain) { chain = 0; on.chain(0); }
    if (move) {
      moveT += man; const [a, b] = MOVES[move]; let p, k;
      if (moveT < WIND) { k = smooth(moveT / WIND); p = [from, a]; } else if (moveT < WIND + CUT) { k = (moveT - WIND) / CUT; p = [a, b]; if (!landed && k > .45) { landed = true; strike(move); } }
      else if (moveT < WIND + CUT + HOLD) { if (!landed) { landed = true; strike(move); } k = 1; p = [a, b]; } else { k = smooth((moveT - WIND - CUT - HOLD) / BACK); p = [b, REST]; }
      pose.yaw = p[0].yaw + (p[1].yaw - p[0].yaw) * k; pose.pitch = p[0].pitch + (p[1].pitch - p[0].pitch) * k;
      if (next && moveT > WIND + CUT + .06) { const d = next; next = null; swing(d); } else if (moveT > WIND + CUT + HOLD + BACK) { move = null; pose = { ...REST }; }
    }
    const now = performance.now() / 1000;
    trunk.rotation.y = pose.yaw * .42; trunk.rotation.x = -pose.pitch * .1 + .06; trunk.position.y = .9 + Math.sin(now * 2.4) * .008; arms.rotation.set(pose.pitch, pose.yaw * .58, 0);
    sweepT += dt; if (sweepT < .24) { sweepMat.opacity = rimMat.opacity = 1 - sweepT / .24; } else sweep.visible = false;
    for (const m of men) if (m.state !== 'gone') moveMan(m, man);
    vendT += dt; vending.rotation.z = -Math.sin(Math.min(vendT, 1) * 22) * .22 * Math.exp(-vendT * 5); vending.scale.x = 1 - .14 * Math.exp(-vendT * 9);
    catT += dt; catBody.rotation.z = Math.sin(catT * 13) * .055 * Math.exp(-catT * 2.2); catBody.scale.y = 1 - .07 * Math.cos(catT * 17) * Math.exp(-catT * 3);
    pawT += dt; paw.rotation.x = pawT < .33 ? 1.9 * smooth(pawT / .33) ** 2 : pawT < .8 ? 1.9 : pawT < 1.5 ? 1.9 * (1 - smooth((pawT - .8) / .7)) : still ? 0 : Math.sin(now * 2.1) * .09 + .09;
    for (const c of crates) {
      const u = c.userData; if (u.t > 8) continue; u.t += dt;
      if (u.t < 1.7) { u.v.y -= GRAVITY * dt; c.position.addScaledVector(u.v, dt); if (c.position.y < .3) { c.position.y = .3; u.v.y *= -.35; u.v.x *= .6; u.v.z *= .6; u.w.multiplyScalar(.5); } c.position.x = Math.max(-5.2, c.position.x); c.rotation.x += u.w.x * dt; c.rotation.y += u.w.y * dt; c.rotation.z += u.w.z * dt; }
      else { const k = Math.min(1, dt * 9); c.position.lerp(u.home, k); c.rotation.x += (0 - c.rotation.x) * k; c.rotation.y += (u.turn - c.rotation.y) * k; c.rotation.z += (0 - c.rotation.z) * k; if (u.t > 2.7) { c.position.copy(u.home); c.rotation.set(0, u.turn, 0); u.t = 9; } }
    }
    for (const b of bits) {
      if (b.t >= b.life) continue; b.t += dt; if (b.t >= b.life) { b.m.visible = false; continue; }
      const k = b.t / b.life; b.v.y -= (b.k === 'dust' ? 2 : 12) * dt; b.m.position.addScaledVector(b.v, dt); if (b.m.position.y < .07) { b.m.position.y = .07; b.v.y *= -.45; b.v.x *= .8; b.v.z *= .8; }
      b.m.rotation.x += b.v.z * dt * 3; b.m.rotation.z -= b.v.x * dt * 3; b.m.scale.setScalar(b.s * (b.k === 'dust' ? Math.sin(Math.PI * Math.sqrt(k)) * 1.7 : k > .8 ? (1 - k) * 5 : 1) + .001);
    }
    twinkleT += dt; if (twinkleT < .75) { const k = twinkleT / .75; twinkle.scale.setScalar(9 * Math.sin(Math.PI * Math.sqrt(k)) + .01); twinkle.quaternion.copy(camera.quaternion); twinkle.rotateZ(k * 1.2); } else twinkle.visible = false;
    // look up after somebody who is leaving town
    if (!!watch !== up) { up = !!watch; on.lookUp(up); }
    watchK += ((watch ? 1 : 0) - watchK) * Math.min(1, dt * (watch ? 3.2 : 5)); if (watch) aimAt.copy(watch.state === 'gone' ? watch.p1 : watch.g.position);
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 4); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 4);
    camera.position.set(eye.x + mouse.sx * .22, eye.y - mouse.sy * .1, eye.z); seen.copy(look); if (watchK > .01) seen.lerp(aimAt.clone().sub(camera.position).normalize().multiplyScalar(8).add(camera.position), watchK * (still ? 0 : .72));
    camera.lookAt(seen); if (shake > .002) { camera.rotateZ(rand(-.05, .05) * shake); camera.rotateX(rand(-.09, .09) * shake); camera.rotateY(rand(-.09, .09) * shake); shake *= Math.exp(-dt * 9); }
    camera.updateMatrixWorld(); renderer.render(scene, camera);
  }

  // ---------- mouse and touch: drag across him, or tap the cat ----------
  let down = null; const ray = new THREE.Raycaster();
  const overCat = (e) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, camera); catHit.visible = true; const hit = ray.intersectObject(catHit).length > 0; catHit.visible = false; return hit; };
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; down = { x: e.clientX, y: e.clientY, done: false }; });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !still) { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = Math.min(1, e.clientY / innerHeight * 2 - 1); }
    if (!down) { if (e.target === canvas) canvas.style.cursor = overCat(e) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) < 42) return;
    swing(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); down = { x: e.clientX, y: e.clientY, done: true }; // keep dragging for more
  });
  addEventListener('pointerup', (e) => { if (down && !down.done && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && overCat(e)) slamPaw(); down = null; });
  addEventListener('pointercancel', () => { down = null; });

  new ResizeObserver(resize).observe(box); resize();
  let last = 0, running = false, seenOnPage = true;
  const loop = (t) => { if (!running) return; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; draw(dt); requestAnimationFrame(loop); };
  const wake = () => { const go = seenOnPage && !document.hidden; if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); } else if (!go) running = false; };
  new IntersectionObserver(([e]) => { seenOnPage = e.isIntersecting; wake(); }).observe(box); document.addEventListener('visibilitychange', wake); wake();
  return { swing, slamPaw, step: (s) => { for (let i = 0; i < s * 60; i++) draw(1 / 60); }, info: renderer.info };
}
