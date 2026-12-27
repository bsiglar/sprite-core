// A closed flip phone with a screen on its cover. The kit's folding phone only opens, so this one is drawn here. It copies no maker's phone.
import * as THREE from 'three';
import { COVER } from './more-screens.js';
import { slab } from './laptop.js';

/** The height is 8.6 cm. It has what the kit's finger needs: a screen, face, part() and point(). */
export function makeCover() {
  const G = new THREE.Group(), std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness }), w = 7.3, h = 8.6, fw = 6.9, fh = fw * COVER.h / COVER.w;
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080 * COVER.h / COVER.w; const x = c.getContext('2d'), T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 16;
  for (const z of [.36, -.36]) { const s = slab(w, h, .68, .75, std(0xb9a7e8, .6, .32), .13); s.position.z = z; G.add(s); }
  const hinge = slab(w - .5, .5, 1.1, .2, std(0x8f7cc4, .7, .3), .1); hinge.position.y = h / 2 - .2; G.add(hinge);
  const glass = slab(w - .26, h - .26, .06, .66, std(0x050608, .2, .16), .02); glass.position.z = .71; G.add(glass);
  // The screen has round corners, cut out of the picture itself.
  const face = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: T, toneMapped: false, transparent: true })), fy = (h - .26) / 2 - .1 - fh / 2; face.position.set(0, fy, .755); G.add(face);
  for (const lx of [-2.75, -1.75]) { const y = -h / 2 + .62, rim = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .1, 48), std(0x9a93ad, .9, .25)), lens = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .11, 48), std(0x0b0e16, .3, .08)); for (const m of [rim, lens]) { m.rotation.x = Math.PI / 2; m.position.set(lx, y, .78); G.add(m); } }
  G.face = { w: fw, h: fh, z: .76 }; G.part = () => G;
  G.point = (u, v, lift = 0) => { G.updateWorldMatrix(true, false); return G.localToWorld(new THREE.Vector3((u - .5) * fw, fy + (.5 - v) * fh, G.face.z + lift)); };
  G.setScreen = draw => { x.clearRect(0, 0, c.width, c.height); x.save(); x.beginPath(); x.roundRect(0, 0, c.width, c.height, 90); x.clip(); const r = draw(x); x.restore(); T.needsUpdate = true; return r; };
  return G;
}
