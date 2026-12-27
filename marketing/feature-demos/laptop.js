// A plain laptop with a screen to draw on. In centimetres, like the kit's devices.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const W = 30, D = 20.5, H = 19.4;

export function makeLaptop() {
  const all = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xb9bfc8, metalness: 0.85, roughness: 0.36 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.2, roughness: 0.6 });
  const box = (w, h, d, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, r), m);
  const base = box(W, 0.95, D, 0.42, shell);
  base.position.set(0, -0.5, D / 2);
  all.add(base);
  const well = box(W * 0.88, 0.1, D * 0.46, 0.04, dark);
  well.position.set(0, -0.045, D * 0.31);
  all.add(well);
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(1.62, 0.16, 1.55, 3, 0.07), new THREE.MeshStandardMaterial({ color: 0x2a2f37, roughness: 0.55 }), 14 * 5);
  const m = new THREE.Matrix4();
  for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) keys.setMatrixAt(r * 14 + k, m.makeTranslation(-12.03 + k * 1.85, 0.03, D * 0.31 - 3.5 + r * 1.75));
  all.add(keys);
  const pad = box(10.5, 0.06, 6.6, 0.03, new THREE.MeshStandardMaterial({ color: 0xa9b0ba, metalness: 0.7, roughness: 0.42 }));
  pad.position.set(0, -0.01, D * 0.775);
  all.add(pad);

  const lid = new THREE.Group();
  const back = box(W, H, 0.6, 0.28, shell);
  back.position.set(0, H / 2, -0.3);
  const frame = box(W - 0.5, H - 0.5, 0.1, 0.05, dark);
  frame.position.set(0, H / 2, 0.02);
  const canvas = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 });
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.6, (W - 1.6) / 1.6), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  glass.position.set(0, H / 2, 0.08);
  lid.add(back, frame, glass);
  lid.rotation.x = -0.28;
  all.add(lid);
  all.setScreen = (draw) => { ctx.save(); draw(ctx, 1600, 1000); ctx.restore(); map.needsUpdate = true; };
  all.canvas = canvas;
  return all;
}
