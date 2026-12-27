// The shared 3D watches, phone and finger (marketing/kit) placed by pixels: "this wide, with its middle here".
// The kit measures in centimetres. Size on the picture comes from the distance to the camera, never from scaling.
import * as THREE from 'three';
import { loadKit, makeFinger, makePhone, makeWatch, studio } from '../../kit/kit.js';
import { loadScreens, screens } from './screens.js';
import { makeCover } from './cover.js';
import { makeLaptop } from './laptop.js';

const FOV = 20, WATCH = 4.7, PHONE = 16, LAPTOP = 32, FLIP = 8.6;
/** The kit's watch in each video, dressed differently. */
const LOOKS = {
  dial: { model: 'classic', metal: 'silver', band: '#20252D' },
  talk: { model: 'slim', metal: 'graphite', band: '#E07A5F' },
  allow: { model: 'pebble', metal: 'silver', band: '#FFCA25' },
  record: { model: 'slim', metal: 'silver', band: '#E4E7EC' },
};

// How far the hand is from the glass, in centimetres: out of the picture, and just before it touches.
const AWAY = 9, OVER = .9;

export async function makeDevices(S, { logos }) {
  await Promise.all([loadKit('/marketing/kit/models/'), loadScreens({ logos })]);
  const { W, H } = S, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setSize(W, H, false); R.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, .5, 400), tan = Math.tan(FOV * Math.PI / 360);
  studio(scene, R, { shadow: false });
  const all = [], cache = {};
  const add = o => { scene.add(o); all.push(o); return o; };
  const placer = (o, size) => (x, y, px, rx = 0, ry = 0, rz = 0) => {
    const z = size * H / (2 * tan * px), u = 2 * tan * z / H;
    o.visible = px > 2; o.position.set((x - W / 2) * u, (H / 2 - y) * u, -z); o.rotation.set(rx, ry, rz); o.updateMatrixWorld(true);
  };
  const finger = add(makeFinger());
  /** The watch sways, but the arm keeps coming from the lower right. */
  const side = o => (.25 - o.rotation.y) * 1.1;
  /** The live screen of a watch or phone, and the finger on it. */
  const hands = o => {
    let spots = {};
    const over = (near, press) => (1 - near) * AWAY + (1 - press) * OVER, turned = more => ({ side: side(o), ...more });
    return {
      screen: draw => o.setScreen(ctx => { spots = draw(screens(ctx)) ?? {}; }),
      /**
       * The finger at a button by its name, or at a spot [u, v] of the screen from the top left. Call it after screen().
       * near: 0 out of the picture, 1 there. press: 0 above the glass, 1 on it. It touches `beside` a button's middle, so its word stays readable.
       */
      tap: (spot, near, press, beside = [.17, .01]) => { finger.visible = true; const at = spots[spot], [u, v] = at ? [at[0] + beside[0], at[1] + beside[1]] : spot; finger.touch(o, u, v, over(near, press), turned()); },
      /** The finger on the dial, angle from where it took hold. near and press as above. */
      twist: (angle, near, press) => { finger.visible = true; finger.turn(o, angle, over(near, press), turned()); },
      /** The finger on a button at the side of a watch, counted from the top. */
      button: (i, near, press) => { o.pressButton(i, press); if (near <= 0) return; const p = o.worldToLocal(o.buttonPoint(i, .05)); finger.visible = true; finger.touch(o, p.x / o.face.w + .5, .5 - p.y / o.face.h, over(near, press) + p.z - o.face.z, turned({ side: side(o) + .35 })); },
      /** The finger anywhere, lift centimetres above the glass. */
      touch: (u, v, lift, more) => { finger.visible = true; finger.touch(o, u, v, lift, turned(more)); },
    };
  };
  const once = (k, make) => cache[k] ??= make();

  return {
    canvas: R.domElement,
    hide() { for (const o of all) o.visible = false; },
    render() { R.render(scene, cam); },
    watch: kind => once('watch ' + kind, () => { const o = add(makeWatch(LOOKS[kind])); return { ...hands(o), place: placer(o, WATCH), dial: a => o.setDial(a) }; }),
    phone: () => once('phone', () => { const o = add(makePhone({ model: 'slab' })); return { ...hands(o), place: placer(o, PHONE) }; }),
    cover: () => once('cover', () => { const o = add(makeCover()); return { ...hands(o), place: placer(o, FLIP) }; }),
    laptop: () => once('laptop', () => { const o = add(makeLaptop(LAPTOP)); return { place: placer(o, LAPTOP), screen: draw => o.setScreen(ctx => draw(screens(ctx))) }; }),
  };
}
