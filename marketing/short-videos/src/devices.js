// The shared 3D watches, phone and finger (marketing/kit) placed by pixels: "this wide, with its middle here".
// The kit measures in centimetres. Size on the picture comes from the distance to the camera, never from scaling.
import * as THREE from 'three';
import { loadKit, makeFinger, makePhone, makeWatch, studio } from '../../kit/kit.js';
import { loadScreens, screens } from './screens.js';
import { makeLaptop } from './laptop.js';

const FOV = 20, WATCH = 4.7, PHONE = 16, LAPTOP = 32;
/** Which of the kit's watches plays in which video. */
const MODELS = { dial: 'classic', talk: 'classic', allow: 'classic', record: 'classic' };

export async function makeDevices(S, { logos }) {
  await Promise.all([loadKit('/marketing/kit/models/'), loadScreens({ logos })]);
  const { W, H } = S, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setSize(W, H, false); R.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, .5, 400), tan = Math.tan(FOV * Math.PI / 360);
  studio(scene, R);
  const all = [], cache = {};
  const add = o => { scene.add(o); all.push(o); return o; };
  const placer = (o, size) => (x, y, px, rx = 0, ry = 0, rz = 0) => {
    const z = size * H / (2 * tan * px), u = 2 * tan * z / H;
    o.visible = px > 2; o.position.set((x - W / 2) * u, (H / 2 - y) * u, -z); o.rotation.set(rx, ry, rz); o.updateMatrixWorld(true);
  };
  const finger = add(makeFinger());
  const once = (k, make) => cache[k] ??= make();

  return {
    canvas: R.domElement,
    hide() { for (const o of all) o.visible = false; },
    render() { R.render(scene, cam); },
    watch: kind => { const model = MODELS[kind]; return once('w' + model, () => {
      const o = add(makeWatch({ model })); let spots = {};
      return {
        place: placer(o, WATCH),
        dial: a => o.setDial(a),
        screen: draw => o.setScreen(ctx => { spots = draw(screens(ctx)) ?? {}; }),
        /** The finger at a button by its name, or at a spot [u, v] of the screen from the top left. Call it after screen(). near: 0 far away, 1 there. */
        tap: (spot, near, down) => { finger.visible = true; const [u, v] = spots[spot] ?? spot; finger.touch(o, u, v, (1 - near) * 9 + (down ? 0 : .35 * near)); },
        /** The finger on the dial. grip: 0 far away, 1 holding it. */
        twist: (a, grip) => { finger.visible = true; finger.turn(o, a, (1 - grip) * 9); },
      };
    }); },
    phone: () => once('phone', () => { const o = add(makePhone({ model: 'slab' })); return { place: placer(o, PHONE), screen: draw => o.setScreen(ctx => draw(screens(ctx))) }; }),
    laptop: () => once('laptop', () => { const o = add(makeLaptop(LAPTOP)); return { place: placer(o, LAPTOP), screen: draw => o.setScreen(ctx => draw(screens(ctx))) }; }),
  };
}
