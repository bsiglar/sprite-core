// The shared 3D watches, phone and hand (marketing/kit) placed by pixels: "this wide, with its middle here".
// The kit measures in centimetres. Size on the picture comes from the distance to the camera, never from scaling.
import * as THREE from 'three';
import { loadKit, makeFinger, makePhone, makeWatch, studio } from '../../kit/kit.js';
import { makeLaptop } from '../../short-videos/src/laptop.js';
import { loadScreens, screens } from './screens.js';

const FOV = 20, WATCH = 4.7, PHONE = 16, LAPTOP = 32, FAR = 10;
const HAND = { side: .5, lean: .06 };

export async function makeDevices(S, { logos, look }) {
  await Promise.all([loadKit('/marketing/kit/models/'), loadScreens({ logos })]);
  const { W, H } = S, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setSize(W, H, false); R.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, .5, 500), tan = Math.tan(FOV * Math.PI / 360);
  studio(scene, R, { shadow: false });
  const all = [], cache = {};
  const add = o => { scene.add(o); all.push(o); return o; };
  const placer = (o, size) => (x, y, px, rx = 0, ry = 0, rz = 0) => {
    const z = size * H / (2 * tan * Math.max(px, 1)), u = 2 * tan * z / H;
    o.visible = px > 2; o.position.set((x - W / 2) * u, (H / 2 - y) * u, -z); o.rotation.set(rx, ry, rz); o.updateMatrixWorld(true);
  };
  const hand = add(makeFinger());
  const once = (k, make) => cache[k] ??= make();
  const flat = (name, make, size) => once(name, () => { const o = add(make()); return { place: placer(o, size), screen: draw => o.setScreen(ctx => draw(screens(ctx))) }; });

  return {
    canvas: R.domElement,
    hide() { for (const o of all) o.visible = false; },
    render() { R.render(scene, cam); },
    phone: () => flat('phone', () => makePhone({ model: 'slab' }), PHONE),
    laptop: () => flat('laptop', () => makeLaptop(LAPTOP), LAPTOP),
    watch: () => once('watch', () => {
      const o = add(makeWatch(look)); let spots = {};
      return {
        place: placer(o, WATCH),
        dial: a => o.setDial(a),
        screen: draw => o.setScreen(ctx => { spots = draw(screens(ctx)) ?? {}; }),
        /** The finger at a button by its name, or at a spot [u, v] of the screen. Call it after screen(). near: 0 out of the picture, 1 there. */
        tap: (spot, near, down) => { if (near <= 0) return; hand.visible = true; const [u, v] = spots[spot] ?? spot; hand.touch(o, u, v, (1 - near) * FAR + (down ? 0 : .35), HAND); },
        /** The finger on the dial. s: what the kit's strokes() gives. */
        twist: (s, near) => { if (near <= 0) return; hand.visible = true; o.setDial(s.dial); hand.turn(o, s.angle, s.lift + (1 - near) * FAR, HAND); },
      };
    }),
  };
}
