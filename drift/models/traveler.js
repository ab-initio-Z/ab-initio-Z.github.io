// 星際旅人（目前是舊版，等 Cyu 照新風格重做）。腳底在 y = 0，面向 -z
import * as THREE from "three";

const solid = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
const glow = (color) => new THREE.MeshBasicMaterial({ color });
const mesh = (geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
};

export function createTraveler() {
  const suit = solid(0xe9ebf2, { flatShading: false });
  const traveler = new THREE.Group();
  traveler.add(mesh(new THREE.CapsuleGeometry(0.33, 0.45, 4, 12), suit, 0, 0.78));
  traveler.add(mesh(new THREE.SphereGeometry(0.34, 20, 14), suit, 0, 1.52));
  const visor = mesh(new THREE.SphereGeometry(0.27, 20, 14), solid(0x18233f, { flatShading: false, roughness: 0.15, metalness: 0.6 }), 0, 1.54, -0.13);
  const pack = mesh(new THREE.BoxGeometry(0.46, 0.55, 0.24), solid(0x9aa2b8), 0, 0.92, 0.36);
  const scarf = mesh(new THREE.TorusGeometry(0.27, 0.09, 6, 16), solid(0xe0563f), 0, 1.2);
  scarf.rotation.x = Math.PI / 2;
  traveler.add(visor, pack, scarf);
  for (const side of [-1, 1]) {
    const leg = mesh(new THREE.CapsuleGeometry(0.13, 0.5, 3, 8), suit, side * 0.19, 0.42, -0.4);
    leg.rotation.x = Math.PI / 2;
    traveler.add(leg);
  }
  return { group: traveler };
}
