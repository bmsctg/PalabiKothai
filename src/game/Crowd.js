import * as THREE from 'three';

/**
 * Roadside protest crowds: villagers who wave, jump and shout "APA GO AWAY!"
 * as the runner flees along the border. Built from cheap shared primitives so
 * dozens of spectators can be on screen at once.
 */

const SHOUTS = ['APA GO AWAY!', 'GO AWAY, APA!', 'APA, GO AWAY!!'];
const PLACARD_TEXT = ['APA GO AWAY', 'GO AWAY APA', 'APA GO HOME'];

const SKIN_TONES = [0x8d5524, 0xa66a3f, 0xc68642, 0xb5774a, 0x7a4a2a];
const SHIRT_COLORS = [0xf8fafc, 0x2563eb, 0x16a34a, 0xeab308, 0x0f766e, 0x9333ea, 0xe2e8f0, 0x475569];
const SAREE_COLORS = [0xdc2626, 0xdb2777, 0x0d9488, 0xf59e0b, 0x7c3aed, 0x15803d];
const LUNGI_COLORS = [0x1e3a8a, 0x14532d, 0x7f1d1d, 0x334155];

const geo = {
  torso: new THREE.CylinderGeometry(0.19, 0.22, 0.62, 8),
  lower: new THREE.CylinderGeometry(0.21, 0.25, 0.72, 8),
  head: new THREE.SphereGeometry(0.16, 10, 8),
  hair: new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
  cap: new THREE.CylinderGeometry(0.15, 0.16, 0.1, 10),
  arm: new THREE.CylinderGeometry(0.05, 0.045, 0.5, 6),
  hand: new THREE.SphereGeometry(0.055, 6, 6),
  scarf: new THREE.BoxGeometry(0.3, 0.6, 0.06),
  stick: new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5),
  placard: new THREE.PlaneGeometry(0.95, 0.5),
  mouth: new THREE.CircleGeometry(0.035, 8)
};

const matCache = new Map();
function mat(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  }
  return matCache.get(color);
}
const hairMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
const stickMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3b0a0a, side: THREE.DoubleSide });

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const textureCache = new Map();

function createShoutTexture(text) {
  const key = 'shout:' + text;
  if (textureCache.has(key)) return textureCache.get(key);

  const w = 512;
  const h = 200;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Comic speech bubble with a tail pointing down
  ctx.fillStyle = '#fffdf5';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  const r = 40;
  const bx = 8;
  const by = 8;
  const bw = w - 16;
  const bh = h - 60;
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  ctx.lineTo(w * 0.42, by + bh);
  ctx.lineTo(w * 0.3, h - 6);
  ctx.lineTo(w * 0.32, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#b91c1c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 76;
  ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  while (ctx.measureText(text).width > bw - 50 && size > 30) {
    size -= 4;
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
  }
  ctx.fillText(text, w / 2, by + bh / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

function createPlacardMaterial(text) {
  const key = 'placard:' + text;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 136;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(0, 0, 256, 136);
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 126);
  ctx.fillStyle = '#b91c1c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Two lines, each shrunk to fit inside the border
  const words = text.split(' ');
  const lines = [words.slice(0, words.length - 1).join(' '), words[words.length - 1]];
  lines.forEach((line, i) => {
    let size = 44;
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    while (ctx.measureText(line).width > 220 && size > 18) {
      size -= 2;
      ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    }
    ctx.fillText(line, 128, i === 0 ? 46 : 96);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  textureCache.set(key, material);
  return material;
}

function createSpectator() {
  const person = new THREE.Group();
  const isWoman = Math.random() < 0.45;
  const skin = mat(pick(SKIN_TONES));

  const lower = new THREE.Mesh(geo.lower, mat(isWoman ? pick(SAREE_COLORS) : pick(LUNGI_COLORS)));
  lower.position.y = 0.36;
  person.add(lower);

  const torsoColor = isWoman ? pick(SAREE_COLORS) : pick(SHIRT_COLORS);
  const torso = new THREE.Mesh(geo.torso, mat(torsoColor));
  torso.position.y = 1.02;
  person.add(torso);

  if (isWoman) {
    // Saree drape across the shoulder
    const scarf = new THREE.Mesh(geo.scarf, mat(pick(SAREE_COLORS)));
    scarf.position.set(0, 1.05, -0.12);
    scarf.rotation.z = 0.45;
    person.add(scarf);
  }

  const head = new THREE.Group();
  head.position.y = 1.5;
  person.add(head);
  head.add(new THREE.Mesh(geo.head, skin));
  const hair = new THREE.Mesh(geo.hair, hairMat);
  hair.position.y = 0.02;
  hair.rotation.x = 0.35;
  head.add(hair);
  if (!isWoman && Math.random() < 0.35) {
    const cap = new THREE.Mesh(geo.cap, mat(0xf8fafc));
    cap.position.y = 0.12;
    head.add(cap);
  }
  // Open, shouting mouth (faces -Z like the runner)
  const mouth = new THREE.Mesh(geo.mouth, mouthMat);
  mouth.position.set(0, -0.05, -0.155);
  mouth.rotation.y = Math.PI;
  head.add(mouth);

  const buildArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 1.28, 0);
    const arm = new THREE.Mesh(geo.arm, skin);
    arm.position.y = 0.25; // arm points upward from the shoulder
    pivot.add(arm);
    const hand = new THREE.Mesh(geo.hand, skin);
    hand.position.y = 0.52;
    pivot.add(hand);
    person.add(pivot);
    return pivot;
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  let placard = null;
  if (Math.random() < 0.35) {
    // Hold a protest placard above the head with the right hand
    placard = new THREE.Group();
    const stick = new THREE.Mesh(geo.stick, stickMat);
    stick.position.y = 0.45;
    placard.add(stick);
    const board = new THREE.Mesh(geo.placard, createPlacardMaterial(pick(PLACARD_TEXT)));
    board.position.y = 0.95;
    board.rotation.y = Math.PI; // text faces the road (-Z)
    placard.add(board);
    placard.position.set(0, 0.5, 0);
    armR.add(placard);
  }

  const style = Math.random();
  person.userData = {
    armL,
    armR,
    head,
    phase: Math.random() * Math.PI * 2,
    speed: 6 + Math.random() * 5,
    jumps: style < 0.35,
    fist: style >= 0.35 && style < 0.7,
    hasPlacard: !!placard
  };
  return person;
}

function animateSpectator(p, t) {
  const d = p.userData;
  const ph = t * d.speed + d.phase;
  const s = Math.sin(ph);

  if (d.hasPlacard) {
    // Bounce placard up and down, other arm pumping
    d.armR.rotation.z = -0.15 + s * 0.12;
    d.armL.rotation.z = 0.5 + Math.sin(ph * 1.3) * 0.5;
  } else if (d.fist) {
    // Fist pumping in the air
    d.armR.rotation.z = -0.2;
    d.armR.rotation.x = s * 0.35;
    d.armL.rotation.z = 0.2;
    d.armL.rotation.x = -s * 0.35;
  } else {
    // Waving "shoo, go away" gesture
    d.armR.rotation.z = -0.5 + s * 0.6;
    d.armL.rotation.z = 0.5 - s * 0.6;
  }

  p.position.y = d.jumps ? Math.max(0, Math.sin(ph * 0.5)) * 0.22 : 0;
  d.head.rotation.x = Math.sin(ph * 0.5) * 0.12;
}

/**
 * Creates a cluster of protesters facing the road.
 * @param {number} side -1 = left of road, +1 = right of road (segment-local)
 */
export function createCrowdCluster(side, count = 7) {
  const group = new THREE.Group();
  const people = [];

  for (let i = 0; i < count; i++) {
    const p = createSpectator();
    const row = i % 2;
    p.position.set(side * row * 0.9 + (Math.random() - 0.5) * 0.25, 0, -i * 0.75 + (Math.random() - 0.5) * 0.3);
    // Face the road, angled slightly toward the oncoming runner
    p.rotation.y = side > 0 ? Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35;
    const scale = 0.92 + Math.random() * 0.18;
    p.scale.setScalar(scale);
    group.add(p);
    people.push(p);
  }

  // Speech bubble that pops in and out above the crowd
  const bubbleMat = new THREE.SpriteMaterial({
    map: createShoutTexture(pick(SHOUTS)),
    transparent: true,
    depthWrite: false
  });
  const bubble = new THREE.Sprite(bubbleMat);
  const baseScale = new THREE.Vector2(2.6, 1.02);
  bubble.position.set(side * 0.4, 2.75, -(count - 1) * 0.37);
  bubble.scale.set(baseScale.x, baseScale.y, 1);
  group.add(bubble);

  const bubbleOffset = Math.random() * 10;

  const update = (t) => {
    for (const p of people) animateSpectator(p, t);

    // Bubble visible ~70% of a 2.4s cycle, with a springy pop-in
    const cycle = ((t + bubbleOffset) % 2.4) / 2.4;
    if (cycle < 0.7) {
      const pop = Math.min(1, cycle / 0.08);
      const k = pop < 1 ? pop * (1.25 - 0.25 * pop) : 1 + Math.sin(t * 9) * 0.04;
      bubble.visible = true;
      bubble.scale.set(baseScale.x * k, baseScale.y * k, 1);
    } else {
      bubble.visible = false;
    }
  };

  group.userData.isCrowd = true;
  return { group, update };
}
