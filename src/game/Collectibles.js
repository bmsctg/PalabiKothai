import * as THREE from 'three';

const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16);
coinGeo.rotateX(Math.PI / 2);

const coinMat = new THREE.MeshStandardMaterial({
  color: 0xffd166,
  emissive: 0x996500,
  emissiveIntensity: 0.35,
  roughness: 0.22,
  metalness: 0.85
});

const powerupOrbGeo = new THREE.OctahedronGeometry(0.42, 1);

const powerupColors = {
  magnet: { color: 0xf59e0b, emissive: 0x92400e },
  shield: { color: 0x10b981, emissive: 0x065f46 },
  boost: { color: 0x38bdf8, emissive: 0x075985 }
};

export function createCoinMesh(localX, localY, localZ) {
  const mesh = new THREE.Mesh(coinGeo, coinMat);
  mesh.position.set(localX, localY, localZ);
  mesh.castShadow = false;
  return {
    kind: 'coin',
    mesh,
    localX,
    localY,
    localZ,
    collected: false,
    magnetized: false
  };
}

export function createPowerupMesh(type, localX, localY, localZ) {
  const cfg = powerupColors[type] || powerupColors.magnet;
  const mat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.emissive,
    emissiveIntensity: 0.6,
    roughness: 0.2,
    metalness: 0.4
  });
  const group = new THREE.Group();
  group.position.set(localX, localY, localZ);

  const core = new THREE.Mesh(powerupOrbGeo, mat);
  group.add(core);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.045, 8, 20),
    new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.75 })
  );
  group.add(ring);

  return {
    kind: 'powerup',
    powerupType: type,
    mesh: group,
    localX,
    localY,
    localZ,
    collected: false
  };
}
