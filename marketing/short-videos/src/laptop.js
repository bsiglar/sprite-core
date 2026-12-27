// A plain laptop. The kit has watches and phones only; just the setup video needs one.
import * as THREE from 'three';

const std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
function outline(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return s; }
export function slab(w, h, d, r, mat, b = .05) { const e = new THREE.ExtrudeGeometry(outline(w - 2 * b, h - 2 * b, Math.max(.01, r - b)), { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 6, curveSegments: 24 }); e.translate(0, 0, -d / 2 + b); return new THREE.Mesh(e, mat); }

/** `width` in centimetres. The middle of the whole thing is at 0. */
export function makeLaptop(width) {
  const G = new THREE.Group(), M = new THREE.Group(), metal = std(0xc4ccd6, .85, .32), dark = std(0x11151b, .2, .55);
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; const x = c.getContext('2d');
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8;
  const lid = new THREE.Group(), back = slab(5.4, 3.5, .1, .18, metal, .035), glass = slab(5.26, 3.36, .02, .13, std(0x050608, .1, .25), .005), g = new THREE.PlaneGeometry(5.0, 3.125);
  back.position.y = glass.position.y = 1.78; glass.position.z = .05; const f = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: T, toneMapped: false })); f.position.set(0, 1.78, .066); lid.add(back, glass, f); lid.rotation.x = -.2; lid.position.z = -1.62; M.add(lid);
  const base = slab(5.4, 3.5, .15, .2, metal, .05); base.rotation.x = -Math.PI / 2; base.position.set(0, -.06, .12); M.add(base);
  const well = slab(4.75, 1.5, .02, .08, dark, .005); well.rotation.x = -Math.PI / 2; well.position.set(0, .018, -.5); M.add(well);
  const key = slab(.305, .285, .035, .05, std(0x2a313a, .1, .6), .01).geometry, keys = new THREE.InstancedMesh(key, std(0x2a313a, .1, .6), 52), m = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) { m.setPosition(-2.12 + k * .353, .045, -1.05 + r * .36); keys.setMatrixAt(r * 13 + k, m); } M.add(keys);
  const pad = slab(1.75, 1, .015, .08, std(0xb4bcc7, .7, .4), .004); pad.rotation.x = -Math.PI / 2; pad.position.set(0, .018, .98); M.add(pad);
  M.position.y = -1.3; const s = new THREE.Group(); s.scale.setScalar(width / 5.4); s.add(M); G.add(s);
  G.setScreen = draw => { draw(x); T.needsUpdate = true; }; return G;
}
