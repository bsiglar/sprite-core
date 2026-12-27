// The stage every demo plays on: devices, camera, a finger that knows where buttons are, and captions.
import * as THREE from 'three';
import { backdrop, loadKit, makeFinger, makePhone, makeWatch, studio } from '../kit/kit.js';
import { clamp, easeInOut, easeOut, lerp, loadScreens, part } from '../app-screens/lib.js';
import { drawWatch } from '../app-screens/watch.js';
import { drawPhone } from '../app-screens/phone.js';
import { makeLaptop } from './laptop.js';

export { clamp, easeInOut, easeOut, lerp, part };
const TAU = Math.PI * 2;

/** A value over time: [[second, value], …]. Values are numbers or lists of numbers, eased from one to the next. */
export function track(keys, t, ease = easeInOut) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, to] = keys[i], [a, from] = keys[i - 1];
    if (t < b) {
      const k = ease((t - a) / (b - a));
      return Array.isArray(to) ? to.map((v, j) => lerp(from[j], v, k)) : lerp(from, to, k);
    }
  }
  return keys.at(-1)[1];
}
/** The last thing that has begun: [[second, thing], …] */
export const since = (list, t) => list.findLast(([at]) => t >= at) ?? list[0];

/** Screens of a phone in order, [[second, state], …], each changing the way the app does it. */
export function screens(list, t) {
  const i = Math.max(0, list.findLastIndex(([at]) => t >= at));
  const [at, now] = list[i], state = typeof now === 'function' ? now(t - at) : now;
  if (!i || state.screen === undefined) return { t, ...state };
  const was = list[i - 1][1], from = typeof was === 'function' ? was(at - list[i - 1][0]) : was;
  return from.screen === state.screen ? { t, ...state } : { t, ...state, from: { t, ...from }, k: part(t, at, 0.22) };
}

/**
 * What a finger does: [{ t, at, until, to }], touching at second [t]. `at` is [u, v]; with `until` it stays down, with `to` it
 * slides there meanwhile. `turn` = it pushes the dial round (see strokes() in steps.js). In between it lifts and moves on to the
 * next one, or leaves past the lower edge.
 */
const AWAY = 9, IN = 0.7, OUT = 0.65;
const starts = (m) => (m.turn ? [Math.max(0, -m.by)] : m.at), ends = (m) => (m.turn ? [Math.max(0, m.by)] : m.to ?? m.at);
function fingerAt(moves, t) {
  const down = (m) => m.until ?? m.t + 0.12;
  const m = moves.find((q) => t >= q.t && t <= down(q));
  if (m) return { m, down: true, at: m.to ? track([[m.t, m.at], [down(m), m.to]], t) : starts(m), lift: 0 };
  const next = moves.find((q) => q.t > t), last = moves.findLast((q) => down(q) < t);
  const out = last ? t - down(last) : Infinity, left = next ? next.t - t : Infinity;
  if (last && next && next.t - down(last) < IN + OUT + 0.4 && !last.turn === !next.turn && last.on === next.on) {
    const gap = next.t - down(last), k = out / gap, way = easeInOut(clamp((k - 0.1) / 0.75)), from = ends(last);
    return { m: next, at: starts(next).map((v, i) => lerp(from[i], v, way)), lift: Math.sin(k * Math.PI) * Math.min(1.1, gap) };
  }
  if (left < IN) return { m: next, at: starts(next), lift: AWAY * easeInOut(left / IN) };
  if (out < OUT) return { m: last, at: ends(last), lift: AWAY * easeInOut(out / OUT) };
  return null;
}
/** How far a button is pressed by those touches: { allow: 1 } */
export const pressed = (moves, t) => Object.fromEntries(moves.filter((m) => m.name && t >= m.t - 0.02 && t < m.t + 0.32).map((m) => [m.name, 1 - part(t, m.t + 0.12, 0.2)]));

const scratch = {};
function spotOn(kind, state, name, beside) {
  scratch[kind] ??= Object.assign(document.createElement('canvas'), kind === 'watch' ? { width: 225, height: 225 } : { width: 360, height: 780 }).getContext('2d');
  const at = (kind === 'watch' ? drawWatch : drawPhone)(scratch[kind], state, { logos: "letters" })[name];
  if (!at) throw new Error(`Nothing called ${name} on this ${kind} screen`);
  return [at[0] + beside, at[1]];
}

export class Stage {
  constructor({ width, height, logos }) {
    Object.assign(this, { width, height, logos, tall: height > width });
    this.picture = Object.assign(document.createElement('canvas'), { width, height });
    this.x = this.picture.getContext('2d', { alpha: false });
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.gl.setSize(width, height, false);
    this.gl.setClearColor(0, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(17, width / height, 1, 400);
  }

  async open() {
    await Promise.all([loadKit('/marketing/kit/models/'), loadScreens({ root: '/' }), ...[500, 700, 800].map((w) => document.fonts.load(`${w} 80px "Inter Variable"`))]);
    this.icon = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'icon.png'; });
    studio(this.scene, this.gl);
    const room = backdrop('#ffffff', { floor: -9.2, behind: 9 });
    room.children[0].visible = false; // only its shadows: the colour behind is painted in begin()
    this.scene.add(room);
    this.watch = makeWatch({ model: 'classic' });
    this.phone = makePhone({ model: 'slab' });
    this.laptop = makeLaptop();
    this.finger = makeFinger();
    this.scene.add(this.watch, this.phone, this.laptop, this.finger);
  }

  /** Puts a device somewhere, in centimetres and radians, and shows it. It drifts a little, so nothing ever stands still. */
  place(device, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, still = 0 }, t = 0) {
    const a = 1 - still;
    device.visible = true;
    device.position.set(x, y + 0.05 * a * Math.sin(t * 1.3), z);
    device.rotation.set(rx + 0.02 * a * Math.sin(t * 0.9), ry + 0.035 * a * Math.sin(t * 0.7), rz);
  }
  showWatch(state) { this.watch.setScreen((c) => drawWatch(c, state, { logos: this.logos, size: 900 })); }
  showPhone(state) { this.phone.setScreen((c) => drawPhone(c, state, { logos: this.logos, size: 1080 })); }

  /** The finger for this moment. [dial] = how far the dial is turned; [on] = the device, unless a touch names its own. */
  touch(moves, t, on, dial = 0) {
    const f = fingerAt(moves, t);
    this.finger.visible = !!f;
    if (!f) return;
    const device = f.m.on === 'phone' ? this.phone : f.m.on === 'watch' ? this.watch : on;
    if (f.m.turn) this.finger.turn(device, f.at[0] + (f.down ? dial - f.m.base : 0), f.lift);
    else this.finger.touch(device, ...f.at, f.lift);
  }

  /** Looks at [x, y, z] from [distance]. The device stands beside the words: right of them, or below them in a tall picture. low = 1 keeps a whole phone in view, clear of them, there. */
  look({ x = 0, y = 0, z = 0, distance = 20, side = 0, up = 0, shift = 1, low = 0 }) {
    if (this.tall && low) { y *= 1 - low; distance = Math.max(distance, 35 * low); }
    const c = this.camera, { width: w, height: h } = this;
    const d = distance * 1.545 * (this.tall ? 1.38 : 1); // a long lens, so a hand near it doesn't look huge
    c.position.set(x + d * Math.sin(side) * Math.cos(up), y + d * Math.sin(up), z + d * Math.cos(side) * Math.cos(up));
    c.lookAt(x, y, z);
    c.setViewOffset(w, h, this.tall ? 0 : -w * 0.2 * shift, this.tall ? -h * 0.13 * shift : 0, w, h);
  }

  begin([from, to]) {
    for (const d of [this.watch, this.phone, this.laptop, this.finger]) d.visible = false;
    this.watch.setDial(0);
    const { x, width: w, height: h } = this;
    const cx = this.tall ? w / 2 : w * 0.7, cy = this.tall ? h * 0.63 : h / 2;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
  render() {
    this.gl.render(this.scene, this.camera);
    this.x.drawImage(this.gl.domElement, 0, 0);
  }

  /** [[from, to, words, small words], …]. One at a time: it rises in, and goes before the next one. */
  captions(list, t, { ink = '#14120B', tag } = {}) {
    const { x, tall, width: w, height: h } = this;
    const left = tall ? w * 0.08 : w * 0.07, max = tall ? w * 0.84 : w * 0.4, big = tall ? 108 : 108, small = tall ? 48 : 44;
    x.textBaseline = 'alphabetic';
    for (const [from, to, words, sub] of list) {
      if (t < from || t > to) continue;
      const set = (size, weight) => { x.font = `${weight} ${size}px "Inter Variable"`; x.letterSpacing = `${-size * 0.035}px`; };
      const wrap = (s) => s.split('\n').flatMap((p) => p.split(' ').reduce((a, q) => { const n = a.at(-1) ? `${a.at(-1)} ${q}` : q; if (a.at(-1) && x.measureText(n).width > max) a.push(q); else a[a.length - 1] = n; return a; }, ['']));
      set(big, 800);
      const lines = wrap(words);
      x.font = `500 ${small}px "Inter Variable"`;
      x.letterSpacing = `${-small * 0.015}px`;
      const subs = sub ? wrap(sub) : [];
      const tallness = lines.length * big * 1.04 + (subs.length ? 26 + subs.length * small * 1.35 : 0);
      let y = tall ? h * 0.09 : h / 2 - tallness / 2;
      const gone = part(t, to - 0.22, 0.22);
      const line = (s, size, i, color) => {
        const k = easeOut(part(t, from + i * 0.08, 0.45));
        x.globalAlpha = k * (1 - gone);
        x.fillStyle = color;
        x.fillText(s, left, y + size * 0.8 + (1 - k) * 46 - gone * 24);
        x.globalAlpha = 1;
      };
      lines.forEach((s, i) => { set(big, 800); line(s, big, i, ink); y += big * 1.04; });
      y += 26;
      subs.forEach((s, i) => { x.font = `500 ${small}px "Inter Variable"`; x.letterSpacing = `${-small * 0.015}px`; line(s, small, lines.length + i, ink + 'B8'); y += small * 1.35; });
    }
    x.letterSpacing = '0px';
    if (tag) {
      x.font = '600 26px "Inter Variable"';
      const tw = x.measureText(tag).width, y = tall ? h * 0.045 : h * 0.08;
      x.fillStyle = ink + '1F';
      x.beginPath(); x.roundRect(left, y, tw + 44, 50, 25); x.fill();
      x.fillStyle = ink;
      x.fillText(tag, left + 22, y + 34);
    }
  }

  /** The last seconds: the name over everything. */
  ending(t, at) {
    const k = easeInOut(part(t, at, 0.55));
    if (k <= 0) return;
    const { x, width: w, height: h } = this;
    x.fillStyle = '#0D1117';
    x.beginPath();
    x.arc(this.tall ? w / 2 : w * 0.7, h * 0.6, Math.hypot(w, h) * k, 0, TAU);
    x.fill();
    const show = (d) => easeOut(part(t, at + d, 0.5)), s = this.tall ? 220 : 200, cy = h / 2 - 130;
    x.save();
    x.globalAlpha = show(0.3);
    x.translate(w / 2, cy);
    x.scale(lerp(0.7, 1, show(0.3)), lerp(0.7, 1, show(0.3)));
    x.beginPath(); x.roundRect(-s / 2, -s / 2, s, s, s * 0.24); x.clip();
    x.drawImage(this.icon, -s / 2, -s / 2, s, s);
    x.restore();
    x.textAlign = 'center';
    const say = (words, size, weight, color, y, d) => { x.globalAlpha = show(d); x.font = `${weight} ${size}px "Inter Variable"`; x.letterSpacing = `${-size * 0.03}px`; x.fillStyle = color; x.fillText(words, w / 2, y + (1 - show(d)) * 30); };
    say('OpenComs', 120, 800, '#fff', cy + 250, 0.42);
    say('Your AI agents, on your wrist', 44, 500, '#C3CEDD', cy + 325, 0.54);
    say('Open source. Early test version for Android and Wear OS.', this.tall ? 32 : 30, 500, '#8593A6', cy + 392, 0.66);
    x.textAlign = 'left';
    x.globalAlpha = 1;
    x.letterSpacing = '0px';
  }
}

/** Where a button is. [beside] = how far right of its middle the finger lands, so its words can still be read. */
export const onWatch = (state, name, beside = 0.15) => spotOn('watch', state, name, beside);
export const onPhone = (state, name, beside = 0.15) => spotOn('phone', state, name, beside);
