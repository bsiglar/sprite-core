// The shared 3D watches, phone and finger (marketing/kit) placed by pixels: "this wide, with its middle here".
// The kit measures in centimetres. Size on the picture comes from the distance to the camera, never from scaling.
import * as THREE from 'three';
import { loadKit, makeFinger, makePhone, makeWatch, studio } from '../../kit/kit.js';
import { loadScreens, screens } from './screens.js';
import { makeLaptop } from './laptop.js';

const FOV = 20, WATCH = 4.7, PHONE = 16, LAPTOP = 32;
/** The kit's watch in each video, dressed differently. */
const LOOKS = {
  dial: { model: 'classic', metal: 'silver', band: '#20252D' },
  talk: { model: 'classic', metal: 'graphite', band: '#B24A30' },
  allow: { model: 'classic', metal: 'silver', band: '#D09A00' },
  record: { model: 'classic', metal: 'graphite', band: '#A9ADB4' },
};

// The hand comes in from the lower right, so it hides little of the screen.
const HAND = { side: .72, lean: .1 };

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
  const finger = add(makeFinger({ skin: '#8A4F33' }));
  /** The hand comes from the lower right and leaves the same way. */
  const aside = k => { finger.position.x += k * 7; finger.position.y -= k * 8; };
  /** The finger's soft shadow on the glass. It gathers as the finger comes down. */
  const shade = (o, u, v, lift) => {
    const x = o.ctx, w = o.canvas.width, k = Math.max(0, 1 - lift / 5), r = w * (.13 + lift * .05), cx = w * (u + .02 + lift * .03), cy = w * (v + .05 + lift * .04); if (!k) return;
    x.save(); x.translate(cx, cy); x.rotate(-.25); x.scale(1, 2.1); const q = x.createRadialGradient(0, r * .3, 0, 0, r * .3, r); q.addColorStop(0, `rgba(0,0,0,${.5 * k})`); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(-r, -r, 2 * r, 3 * r); x.restore();
  };
  const once = (k, make) => cache[k] ??= make();

  return {
    canvas: R.domElement,
    hide() { for (const o of all) o.visible = false; },
    render() { R.render(scene, cam); },
    watch: kind => once('watch ' + kind, () => {
      const o = add(makeWatch(LOOKS[kind])); let spots = {};
      return {
        place: placer(o, WATCH),
        dial: a => o.setDial(a),
        screen: draw => o.setScreen(ctx => { spots = draw(screens(ctx)) ?? {}; }),
        /** The finger at a button by its name, or at a spot [u, v] of the screen from the top left. Call it after screen(). near: 0 far away, 1 there. */
        tap: (spot, near, down) => { finger.visible = true; const [u, v] = spots[spot] ?? spot; const lift = (1 - near) * 3 + (down ? 0 : .35 * near); shade(o, u, v, lift); finger.touch(o, u, v, lift, HAND); aside(1 - near); },
        /** The finger on the dial. grip: 0 far away, 1 holding it. */
        twist: (a, grip) => { finger.visible = true; finger.turn(o, a, (1 - grip) * 3, { ...HAND, start: 1.55 }); aside(1 - grip); },
      };
    }),
    phone: () => once('phone', () => { const o = add(makePhone({ model: 'slab' })); return { place: placer(o, PHONE), screen: draw => o.setScreen(ctx => draw(screens(ctx))) }; }),
    laptop: () => once('laptop', () => { const o = add(makeLaptop(LAPTOP)); return { place: placer(o, LAPTOP), screen: draw => o.setScreen(ctx => draw(screens(ctx))) }; }),
  };
}
