import * as THREE from 'three';

/** The paper plane that leaves when you allow the email. Its nose points along +X. */
export function makePlane() {
  const e = new THREE.BufferGeometry();
  e.setAttribute('position', new THREE.Float32BufferAttribute([
    1, 0, 0, -0.8, 0.62, 0.12, -0.6, 0.08, 0, 1, 0, 0, -0.6, -0.08, 0, -0.8, -0.62, 0.12,
    1, 0, 0, -0.6, 0.08, 0, -0.66, 0, -0.34, 1, 0, 0, -0.66, 0, -0.34, -0.6, -0.08, 0,
  ], 3));
  e.computeVertexNormals();
  const plane = new THREE.Mesh(e, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, flatShading: true })), group = new THREE.Group();
  group.add(plane);
  return group;
}
