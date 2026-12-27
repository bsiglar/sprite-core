// What the long videos add to the stage of the feature demos: scenes that follow the spoken words, chapters, more devices.
import { makeWatch } from '../kit/kit.js';
import { drawWatch } from '../app-screens/watch.js';
import { agentOf, badge, disc, icon, logoFace, round, text } from '../app-screens/lib.js';
import { Stage, clamp, easeInOut, easeOut, lerp, onPhone, onWatch, part, pressed, screens, since, track } from '../feature-demos/stage.js';
import { appear, dialed, strokes, talkSounds, talking, ticks } from '../feature-demos/steps.js';
import * as THREE from 'three';

export { agentOf, appear, badge, clamp, dialed, disc, easeInOut, easeOut, icon, lerp, logoFace, onPhone, onWatch, part, pressed, round, screens, since, strokes, talkSounds, talking, text, ticks, track };

export const WIPE = 0.6; // the next color rolls over the last picture
const INK = '#14120B';

/** When each spoken line starts and ends, and how long the scene is. say = [{ say, gap, voice }]; seconds = how long each one lasts. */
export function timing(scene, seconds) {
  let at = scene.lead ?? 0.75;
  const lines = scene.say.map((l, i) => {
    at += l.gap ?? (i ? 0.35 : 0);
    const line = { at, end: at + seconds[i] };
    at = line.end;
    return line;
  });
  const duration = Math.ceil((at + (scene.tail ?? 0.8)) * 30) / 30;
  return { lines, duration };
}

export class FilmStage extends Stage {
  async open() {
    await super.open();
    this.slim = makeWatch({ model: 'slim', metal: 'gold', band: '#5B4636' });
    this.scene.add(this.slim);
    // as soft as the kit's shadows, at a quarter of the points: a long film renders twice as fast
    const { shadow } = this.scene.children.find((o) => o.isDirectionalLight);
    shadow.mapSize.set(512, 512); shadow.radius = 7; shadow.blurSamples = 13;
  }
  begin(colors) {
    super.begin(colors);
    this.slim.visible = false;
    for (const d of [this.watch, this.phone, this.laptop]) d.scale.setScalar(1);
    this.phone.clock = '9:41';
  }
  showSlim(state) { this.slim.setScreen((c) => drawWatch(c, state, { logos: this.logos, size: 900 })); }

  /** Where a point of the scene is in the picture, in pixels. */
  project(x, y, z) {
    this.camera.updateMatrixWorld();
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return [(p.x + 1) / 2 * this.width, (1 - p.y) / 2 * this.height];
  }

  /** Words on the left, or with `top` in the middle over the devices. list = [[from, to, big, small]] */
  words(list, t, { ink = INK, top, chapter, tag, big = 104 } = {}) {
    const { x, width: w, height: h } = this;
    if (top) {
      x.textBaseline = 'alphabetic';
      x.textAlign = 'center';
      for (const [from, to, s, sub] of list) {
        if (t < from || t > to) continue;
        const k = easeOut(part(t, from, 0.45)), gone = part(t, to - 0.22, 0.22);
        x.globalAlpha = k * (1 - gone);
        x.fillStyle = ink; x.font = '800 84px "Inter Variable"'; x.letterSpacing = '-2.9px';
        x.fillText(s, w / 2, h * 0.2 + (1 - k) * 40 - gone * 20);
        if (sub) { x.font = '500 40px "Inter Variable"'; x.letterSpacing = '-.6px'; x.fillStyle = ink + 'B8'; x.fillText(sub, w / 2, h * 0.2 + 66 + (1 - k) * 40 - gone * 20); }
      }
      x.globalAlpha = 1; x.textAlign = 'left'; x.letterSpacing = '0px';
    } else super.captions(list, t, { ink });
    const pill = (s, l) => {
      x.font = '600 28px "Inter Variable"'; x.textBaseline = 'alphabetic';
      const tw = x.measureText(s).width;
      round(x, l, h * 0.075, tw + 48, 54, 27, ink + '1F');
      x.fillStyle = ink; x.fillText(s, l + 24, h * 0.075 + 37);
      return l + tw + 48 + 14;
    };
    let l = w * 0.07;
    if (chapter) l = pill(chapter, l);
    if (tag) pill(tag, l);
  }
}

/** A film: [colors, words and lines] per scene. Draws any moment of any scene. */
export class Player {
  constructor(film, stage, seconds) {
    this.film = film; this.stage = stage;
    this.scenes = film.scenes.map((s, i) => {
      const { lines, duration } = timing(s, seconds[i]);
      const play = s.play(lines, duration);
      // a line without its own words on screen keeps the last ones
      const shown = s.say.map((l, k) => l.show && [Math.max(0.35, lines[k].at - 0.15), ...[l.show].flat()]).filter(Boolean);
      const words = shown.map(([at, ...rest], k) => [at, shown[k + 1]?.[0] ?? duration + 9, ...rest]);
      return { ...s, lines, duration, ...play, words: play.words ?? words };
    });
  }
  one(i, t) {
    const s = this.scenes[i], g = this.stage;
    g.begin(typeof s.colors === 'function' ? s.colors(t) : s.colors);
    s.frame(g, t);
    g.render();
    s.over?.(g, t);
    g.words(s.words, t, s);
    if (s.ends != null) g.ending(t, s.ends);
  }
  draw(i, t) {
    const g = this.stage;
    if (i && t < WIPE && !this.scenes[i].cut) {
      this.one(i - 1, this.scenes[i - 1].duration);
      this.last ??= Object.assign(document.createElement('canvas'), { width: g.width, height: g.height });
      this.last.getContext('2d').drawImage(g.picture, 0, 0);
      this.one(i, t);
      const { x, width: w, height: h } = g, r = Math.hypot(w, h) * easeInOut(t / WIPE);
      x.save(); // the old picture stays outside the circle
      x.beginPath(); x.rect(0, 0, w, h); x.moveTo(w * 0.7 + r, h * 0.6); x.arc(w * 0.7, h * 0.6, r, 0, 7, true); x.clip('evenodd');
      x.drawImage(this.last, 0, 0);
      x.restore();
    } else this.one(i, t);
    return g.picture.toDataURL('image/jpeg', 0.95);
  }
}

// ---------------------------------------------------------------- things several films show

/** A question and an answer that are really spoken: q and a are their lines. */
export const spoken = (q, a, o) => ({ down: q.at - 0.75, words: q.at, up: q.end + 0.15, answer: a.at - 0.25, ...o });
export const hold = ({ down, up }, at = [0.68, 0.76]) => ({ t: down, until: up, at });

/** The laptop's screen: one card for each agent, at work. list = [{ agent, doing, from }] */
export function desk(x, w, h, t, list, logos) {
  x.fillStyle = '#10151D'; x.fillRect(0, 0, w, h);
  list.forEach(({ agent, doing }, i) => {
    const a = agentOf(agent), l = 60 + (i % 2) * 750, y = 60 + Math.floor(i / 2) * 450, k = easeOut(part(t, 0.15 + i * 0.12, 0.4));
    x.globalAlpha = k;
    round(x, l, y + 30 * (1 - k), 730, 430, 40, '#1C232E');
    badge(x, a, l + 120, y + 130, 200, 'thinking', t + i * 0.3, logos);
    text(x, a.name, l + 215, y + 78, 480, { size: 58, weight: 600, color: '#fff', line: 64 });
    text(x, doing, l + 215, y + 148, 480, { size: 38, color: '#9DA7B6', line: 44 });
    for (let r = 0; r < 3; r++) round(x, l + 50, y + 260 + r * 46, 80 + 520 * clamp(((t * 0.42 + i * 0.37 + 1) % 1.6) * 1.5 - r * 0.45), 20, 10, r ? '#2F3A49' : a.accent + '99');
    x.globalAlpha = 1;
  });
}

/** Looks like a code but isn't one: a scanner finds nothing in it. */
export function ornament(x, l, t, size, ink, paper) {
  const n = 25, c = size / n;
  x.fillStyle = paper; x.fillRect(l - 2 * c, t - 2 * c, size + 4 * c, size + 4 * c);
  x.fillStyle = ink;
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
    const corner = (r < 8 && q < 8) || (r < 8 && q > 16) || (r > 16 && q < 8);
    if (!corner && (r * 7 + q * 13 + ((r * q) % 5) * 3 + ((r ^ q) % 7)) % 11 < 5) x.fillRect(l + q * c, t + r * c, c * 1.02, c * 1.02);
  }
  for (const [r, q] of [[0, 0], [0, 18], [18, 0]]) {
    x.beginPath(); x.arc(l + (q + 3.5) * c, t + (r + 3.5) * c, 3 * c, 0, 7); x.lineWidth = c; x.strokeStyle = ink; x.stroke();
    x.beginPath(); x.arc(l + (q + 3.5) * c, t + (r + 3.5) * c, 1.3 * c, 0, 7); x.fill();
  }
}
/** npx opencoms, typed at [type], the code at [code]. */
export function terminal(x, w, h, t, type, code) {
  x.fillStyle = '#1B2430'; x.fillRect(0, 0, w, h);
  round(x, 90, 70, w - 180, h - 140, 26, '#0B0E13');
  ['#FC8181', '#F6AD55', '#68D391'].forEach((c, i) => disc(x, 145 + i * 42, 118, 12, c));
  const line = 'npx opencoms', n = Math.floor(line.length * part(t, type, 1.1));
  x.textBaseline = 'alphabetic'; x.letterSpacing = '0px'; x.font = '400 76px "Roboto Mono"';
  x.fillStyle = '#7DD3FC'; x.fillText('$', 145, 255);
  x.fillStyle = '#F3F5F8'; x.fillText(line.slice(0, n), 235, 255);
  if (t < code && (t % 1 < 0.5 || (t > type && n < line.length))) x.fillRect(240 + n * 45.6, 196, 36, 72);
  const k = easeOut(part(t, code, 0.35));
  if (!k) return;
  x.save(); x.globalAlpha = k;
  ornament(x, 200, 380, 430, '#0B0E13', '#F3F5F8');
  x.font = '400 50px "Roboto Mono"'; x.fillStyle = '#F3F5F8';
  x.fillText('Scan this code with', 740, 560); x.fillText('the OpenComs app', 740, 630);
  x.restore();
}
/** What the phone's camera sees of it. */
export const seen = (d) => (x, w, h) => {
  const k = easeOut(part(d, 0.1, 1.2)), s = lerp(0.6, 1, k), cx = w / 2 + (1 - k) * 90, cy = h * 0.44 + (1 - k) * 70;
  x.fillStyle = '#5b6470'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#0B0E13'; x.fillRect(cx - 330 * s, cy - 210 * s, 660 * s, 420 * s);
  ornament(x, cx - 85 * s, cy - 85 * s, 170 * s, '#0B0E13', '#fff');
};
export const MAIL = { kind: 'openclaw', name: 'Mail' };
/** A request on the watch: comes at [t0], is read from [read] to [read2], and answered at [tap] with `name`. */
export function request({ ask, agent, pages, come, read, read2, tap, name = 'allow', note = 'Sending…', gone = tap + 1, from }) {
  const page = pages ?? [{ agent }], span = (read2 - read) / 2;
  const scroll = [[0, 0], [read, 0], [read + span * 0.8, 0.5], [read + span * 1.2, 0.5], [read2, 1]];
  const half = 0.75;
  const moves = [{ t: read, until: read + span * 0.8, turn: true, base: 0, by: half }, { t: read + span * 1.2, until: read2, turn: true, base: half, by: half },
    { t: tap, at: onWatch({ pages: page, ask: { ...ask, scroll: 1 } }, name), name }];
  const clicks = [0.15, 0.4, 0.65].flatMap((k) => [read + span * k, read + span * (1.2 + k)]);
  return {
    moves,
    sounds: [[come, 'buzz'], ...clicks.map((c) => [c, 'tick']), [tap, 'tap']],
    shake: (t) => (t > come && t < come + 0.5 ? Math.sin(t * 150) * 0.03 : 0),
    dial: (t) => track(scroll, t) * 1.5,
    state(t, base = {}) {
      const shown = appear(t, come, 0.25) * (1 - appear(t, gone, 0.3));
      return { t, pages: page, page: from ?? 0, ...base, press: pressed(moves, t), ask: shown > 0 ? { ...ask, scroll: track(scroll, t), shown, note: t > tap + 0.25 ? note : null } : null };
    },
  };
}
/** An envelope nobody on the way can open. */
export function sealed(x, cx, cy, r) {
  x.save();
  x.translate(cx, cy); x.scale(r / 50, r / 50);
  x.fillStyle = '#10151D'; x.beginPath(); x.arc(0, 0, 50, 0, 7); x.fill();
  x.fillStyle = '#7DD3FC'; x.beginPath(); x.roundRect(-20, -6, 40, 31, 7); x.fill();
  x.strokeStyle = '#7DD3FC'; x.lineWidth = 7; x.beginPath(); x.arc(0, -8, 12.5, Math.PI, 0); x.stroke();
  x.fillStyle = '#10151D'; x.beginPath(); x.arc(0, 8, 4.5, 0, 7); x.fill();
  x.restore();
}
