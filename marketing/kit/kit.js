// Watches, phones and a finger for three.js. How to use them: README.md. The shapes come from kit.py through export.py.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const METAL = { silver: '#C9CCD1', graphite: '#4A4D52', black: '#17181A', gold: '#D8BE9A' };
export const WATCHES = ['classic', 'slim', 'pebble'];
export const PHONES = ['slab', 'flip'];
const loaded = {};

export async function loadKit(base = './models/') {
  const l = new GLTFLoader();
  await Promise.all([...WATCHES, ...PHONES, 'finger'].map(async n => { loaded[n] ??= (await l.loadAsync(base + n + '.glb')).scene; }));
}

function copy(name) {
  if (!loaded[name]) throw new Error(`No model "${name}". Call loadKit() first. There are: ${Object.keys(loaded).join(', ')}`);
  const g = loaded[name].clone(true), mats = {};
  g.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const n = o.material.name.replace(/\.\d+$/, '');
    o.material = mats[n] ??= o.material.clone();
  });
  const out = new THREE.Group();
  out.add(g);
  out.mats = mats;
  return out;
}

const paint = (d, names, c) => { if (c) for (const n of names) d.mats[n]?.color.set(METAL[c] ?? c); };

function device(name, w, h) {
  const d = copy(name);
  const faces = []; // two on a folding phone
  let top;
  d.traverse(o => { if (o.name.startsWith('display')) faces.push(o); if (o.name === 'top') top = o; });
  const box = new THREE.Box3();
  for (const f of faces) box.union(new THREE.Box3().setFromBufferAttribute(f.geometry.attributes.position));
  d.face = { w: box.max.x - box.min.x, h: box.max.y - box.min.y, z: box.max.z };
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas);
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
  const lit = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  // Only what the glass mirrors, added on top of the app.
  const shine = new THREE.MeshPhysicalMaterial({ color: 0, roughness: .04, metalness: 0, specularIntensity: .7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const f of faces) {
    f.material = lit;
    f.castShadow = f.receiveShadow = false;
    const glass = new THREE.Mesh(f.geometry, shine);
    glass.position.z = .002;
    glass.renderOrder = 1;
    f.add(glass);
  }
  d.canvas = canvas; d.ctx = ctx; d.after = () => {};
  /** what: ctx => { draw }, or a picture or canvas that fills the screen. Gives back what the function gave. */
  d.setScreen = what => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    const r = typeof what === 'function' ? what(ctx) : void ctx.drawImage(what, 0, 0, w, h);
    ctx.restore();
    d.after();
    map.needsUpdate = true;
    return r;
  };
  /** The piece that carries the screen at height v. */
  d.part = v => top && v < .5 ? top : d;
  /** Folding phones: 0 is open and flat, 1.5 is a right angle. */
  d.setFold = a => { if (top) top.rotation.x = a; };
  /** Where a point of the screen is in the scene, lift centimetres above the glass. */
  d.point = (u, v, lift = 0) => { const p = d.part(v); p.updateWorldMatrix(true, false); return p.localToWorld(new THREE.Vector3((u - .5) * d.face.w, (.5 - v) * d.face.h, d.face.z + lift)); };
  d.setScreen(() => {});
  return d;
}

/** metal: silver, graphite, black, gold or a color. band: a color. */
export function makeWatch({ model = 'classic', metal, band } = {}) {
  const d = device(model, 900, 900), buttons = [];
  let ring, crown;
  d.traverse(o => { if (o.name === 'ring') ring = o; if (o.name === 'crown') crown = o; if (/^button/.test(o.name)) buttons.push(o); });
  buttons.sort((a, b) => b.position.y - a.position.y);
  const home = buttons.map(b => b.position.clone());
  paint(d, ['steel', 'satin'], metal);
  paint(d, ['band'], band);
  d.mats.band.envMapIntensity = .6; // or light colors wash out
  d.dialKind = ring ? 'ring' : crown ? 'crown' : null;
  d.crown = crown;
  /** Turns the ring around the screen, or rolls the crown at the side. */
  d.setDial = a => { d.dial = a; if (ring) ring.rotation.z = -a; if (crown) crown.rotation.x = -a; };
  d.pressButton = (i, k = 1) => { const b = buttons[i]; if (b) b.position.copy(home[i]).add(new THREE.Vector3(-.09 * k, 0, 0).applyQuaternion(b.quaternion)); };
  /** A point on a button, for a finger. */
  d.buttonPoint = (i, lift = 0) => { d.updateWorldMatrix(true, true); return buttons[i].localToWorld(new THREE.Vector3(.15 + lift, 0, 0)); };
  d.setDial(0);
  return d;
}

/** clock: the time in the status bar, or null for none. */
export function makePhone({ model = 'slab', frame, back, clock = '9:41' } = {}) {
  const d = device(model, 1080, 2340);
  paint(d, ['frame'], frame);
  paint(d, ['back'], back);
  d.clock = clock;
  d.after = () => { if (d.clock) statusBar(d.ctx, d.clock); };
  d.after();
  return d;
}

function statusBar(g, clock) {
  const u = 3, y = 20 * u, [r, gr, b] = g.getImageData(540, 100, 1, 1).data;
  g.save();
  g.fillStyle = g.strokeStyle = r * .3 + gr * .6 + b * .1 > 140 ? '#111418' : '#E9ECF1';
  g.font = `600 ${14 * u}px Inter, Roboto, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.letterSpacing = '0px';
  g.fillText(clock, 26 * u, y + u);
  let x = 1080 - 26 * u;
  const pill = (a, c, w, h, q) => { g.beginPath(); g.roundRect(a, c, w, h, q); g.fill(); };
  pill(x - 21 * u, y - 5 * u, 19 * u, 10 * u, 3 * u); pill(x - 1.2 * u, y - 2 * u, 1.6 * u, 4 * u, u);
  x -= 29 * u;
  for (let i = 0; i < 4; i++) pill(x - (3 - i) * 4 * u - 2.6 * u, y + 5 * u - (i + 1) * 2.5 * u, 2.6 * u, (i + 1) * 2.5 * u, .6 * u);
  x -= 28 * u;
  g.lineWidth = 1.9 * u;
  for (const q of [7.6, 4.6]) { g.beginPath(); g.arc(x, y + 4.6 * u, q * u, -Math.PI * .75, -Math.PI * .25); g.stroke(); }
  g.beginPath(); g.moveTo(x, y + 5 * u); g.arc(x, y + 5 * u, 2.8 * u, -Math.PI * .75, -Math.PI * .25); g.fill();
  g.restore();
}

/** A right hand that points. Its tip is where the group is; it leans towards the camera. */
export function makeFinger({ skin, sleeve, size = .85 } = {}) {
  const f = copy('finger');
  f.mats.skin.color.set(skin ?? '#A86B48');
  f.mats.skin.envMapIntensity = f.mats.nail.envMapIntensity = .5;
  f.mats.nail.color.set(skin ?? '#A86B48').lerp(new THREE.Color('#F3D9C8'), .3);
  paint(f, ['sleeve'], sleeve);
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3(), e = new THREE.Euler();
  const place = (d, at, lean, side) => {
    d.matrixWorld.decompose(t, q, s);
    f.position.copy(at); f.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(e.set(lean, 0, side))); f.scale.copy(s).multiplyScalar(size);
    if (f.parent) { f.parent.updateWorldMatrix(true, false); f.applyMatrix4(f.parent.matrixWorld.clone().invert()); }
  };
  /** Tip on the screen at u, v (0 to 1 from the top left), lift centimetres above it. It stays there when the device moves, if you call it for every frame. side turns the hand, in radians: more than 0 brings it in from the right. */
  f.touch = (d, u, v, lift = 0, { lean = 0, side = .25 } = {}) => place(d.part(v), d.point(u, v, lift), lean, side);
  /** Tip on the ring, or on the crown, moved along by angle from where it started (clockwise from the top, in radians). */
  f.turn = (w, angle, lift = 0, { start = 1.9, lean = 0, side = .25 } = {}) => {
    if (!w.dialKind) throw new Error('This watch has no dial. Swipe with touch() instead.');
    w.updateWorldMatrix(true, false);
    if (w.dialKind === 'crown') { // a stroke upwards, as far as a finger reaches
      const c = w.crown.position, b = Math.min(.9, Math.max(-.9, angle - .5));
      return place(w, w.localToWorld(new THREE.Vector3(c.x + .13, c.y + .33 * Math.sin(b), c.z + .33 * Math.cos(b) + lift)), lean, side);
    }
    const a = start + angle, r = 1.95;
    place(w, w.localToWorld(new THREE.Vector3(r * Math.sin(a), r * Math.cos(a), .4 + lift)), lean, side);
  };
  return f;
}

/** Light, and a room for metal and glass to mirror. Leaves the background alone. shadow: 0 to 1, for backdrop(). */
export function studio(scene, renderer, { shadow = true } = {}) {
  const room = new THREE.Scene(), ball = new THREE.SphereGeometry(50, 48, 32), at = ball.attributes.position, col = [];
  const stops = [[-1, .03], [-.4, .03], [-.04, .13], [.12, .34], [.9, .8], [1, .8]];
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 50, k = Math.max(1, stops.findIndex(q => q[0] >= y)), [a, b] = [stops[k - 1], stops[k]], c = a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    col.push(c * .97, c * .98, c * 1.02);
  }
  ball.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  room.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z, w, h, p] of [[-9, 10, 9, 7, 9, 7], [12, 4, 3, 3, 12, 6], [-13, 3, 1, 3, 12, 4.5], [0, 14, 0, 14, 4, 5]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(p, p, p), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0, .1, 100).texture;
  renderer.toneMapping = THREE.NoToneMapping;
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(-9, 13, 14);
  if (shadow) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
    key.shadow.radius = 14; key.shadow.blurSamples = 25; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  }
  scene.add(key);
  return { key };
}

/** A plain color behind and below, that catches soft shadows. floor and behind in centimetres. */
export function backdrop(color, { floor = -5, behind = 7, curve = 5 } = {}) {
  const line = [[60, floor], [curve - behind, floor]];
  for (let i = 1; i <= 24; i++) { const a = i / 24 * Math.PI / 2; line.push([curve - behind - curve * Math.sin(a), floor + curve * (1 - Math.cos(a))]); }
  line.push([-behind, 60]);
  const v = line.flatMap(([z, y]) => [-80, y, z, 80, y, z]), ix = [];
  for (let i = 0; i < line.length - 1; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Group(), shade = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity: .22, depthWrite: false }));
  shade.receiveShadow = true; shade.renderOrder = -1;
  // Drawn first and without depth, so a hand from below is never cut off by the floor.
  const paper = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  paper.renderOrder = -2;
  o.add(paper, shade);
  o.setColor = c => paper.material.color.set(c);
  return o;
}
