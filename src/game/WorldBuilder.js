import * as THREE from 'three';
import {
  createRoadTexture,
  createBridgeTexture,
  createBorderSignTexture,
  createGrassTexture,
  createPaddyTexture
} from './BorderArtwork.js';
import { createCoinMesh, createPowerupMesh } from './Collectibles.js';
import { createCrowdCluster } from './Crowd.js';

export const LANE_WIDTH = 2.2;
export const ROAD_WIDTH = 7.6;
export const STRAIGHT_LEN = 26;
export const TURN_HALF = 7; // Total turn segment footprint is 14 x 14

// dir: 0 = -Z (North), 1 = +X (East), 2 = +Z (South), 3 = -X (West)
export const FORWARD_VECS = [
  new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(-1, 0, 0)
];

export const RIGHT_VECS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 0, -1)
];

export class WorldBuilder {
  constructor(scene) {
    this.scene = scene;
    this.segments = [];
    this.segIdCounter = 0;

    // Shared textures & materials for high performance
    this.roadTex = createRoadTexture();
    this.roadTex.repeat.set(1, 3);
    this.bridgeTex = createBridgeTexture();
    this.bridgeTex.repeat.set(1, 6);
    this.grassTex = createGrassTexture();
    this.grassTex.repeat.set(6, 6);
    this.fieldGrassTex = this.grassTex.clone();
    this.fieldGrassTex.repeat.set(4, 4);
    this.paddyTex = createPaddyTexture();
    this.paddyTex.repeat.set(5, 4);

    this.mats = {
      road: new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.9 }),
      turnRoad: new THREE.MeshStandardMaterial({ color: 0x5c4b3b, roughness: 0.9 }),
      bridge: new THREE.MeshStandardMaterial({ map: this.bridgeTex, roughness: 0.85 }),
      grass: new THREE.MeshStandardMaterial({ map: this.grassTex, color: 0xb8c8b0, roughness: 0.95 }),
      fieldGrass: new THREE.MeshStandardMaterial({ map: this.fieldGrassTex, color: 0xc8d4c0, roughness: 0.95 }),
      paddy: new THREE.MeshStandardMaterial({ map: this.paddyTex, roughness: 0.55, metalness: 0.05 }),
      coilWire: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.8 }),
      water: new THREE.MeshStandardMaterial({
        color: 0x164e63,
        roughness: 0.2,
        metalness: 0.35
      }),
      metal: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.6 }),
      darkWood: new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.9 }),
      palmLeaf: new THREE.MeshStandardMaterial({ color: 0x1e6b34, roughness: 0.8, side: THREE.DoubleSide }),
      pillarWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }),
      pillarGreen: new THREE.MeshStandardMaterial({ color: 0x006a4e, roughness: 0.6 }),
      pillarRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }),
      sandbag: new THREE.MeshStandardMaterial({ color: 0xa68a64, roughness: 0.95 }),
      crate: new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.8 }),
      arrowGlow: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      wire: new THREE.MeshBasicMaterial({ color: 0x94a3b8 }),
      lampGlow: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      signBD: new THREE.MeshBasicMaterial({ map: createBorderSignTexture('BD ⇄ IND') }),
      signZero: new THREE.MeshBasicMaterial({ map: createBorderSignTexture('ZERO LINE') })
    };
  }

  reset() {
    for (const seg of this.segments) {
      this._disposeSegmentGroup(seg);
    }
    this.segments = [];
    this.segIdCounter = 0;

    const startOrigin = new THREE.Vector3(0, 0, 0);
    // First 2 segments are safe & straight so player starts cleanly
    const s0 = this._buildStraightSegment(startOrigin.clone(), 0, 'checkpoint', true);
    this._pushSegment(s0);

    const s1 = this._buildStraightSegment(s0.exitOrigin.clone(), 0, 'border_road', true);
    this._pushSegment(s1);

    this.ensureAhead(0, 0);
  }

  _disposeSegmentGroup(seg) {
    if (seg.group && seg.group.parent) {
      this.scene.remove(seg.group);
    }
    if (seg.leftBranch) {
      seg.leftBranch.forEach((b) => this._disposeSegmentGroup(b));
    }
    if (seg.rightBranch) {
      seg.rightBranch.forEach((b) => this._disposeSegmentGroup(b));
    }
  }

  _pushSegment(seg) {
    this.segments.push(seg);
    this.scene.add(seg.group);
  }

  /**
   * Ensures at least `count` segments exist ahead of `currentIdx`.
   */
  ensureAhead(currentIdx, difficulty = 0, minAhead = 7) {
    // Prune segments far behind the player
    while (currentIdx > 2) {
      const old = this.segments.shift();
      this._disposeSegmentGroup(old);
      currentIdx--;
    }

    while (this.segments.length - 1 - currentIdx < minAhead) {
      const tail = this.segments[this.segments.length - 1];
      if (tail && tail.type === 't_junction' && !tail.resolved) {
        // Wait until player chooses Left or Right branch before extending further
        break;
      }
      const next = this._generateNextSegment(tail, difficulty);
      this._pushSegment(next);
    }
    return currentIdx;
  }

  /**
   * Resolves a T-junction choice (-1 = left, +1 = right) by splicing the chosen branch
   * into the main segment list and removing the unchosen branch.
   */
  resolveTJunction(junctionSeg, turnDir) {
    const idx = this.segments.indexOf(junctionSeg);
    if (idx === -1 || junctionSeg.type !== 't_junction' || junctionSeg.resolved) return;
    junctionSeg.resolved = true;

    // Remove any segments that were temporarily appended after junction (none if we stop at t_junction,
    // or trim if any)
    const chosen = turnDir < 0 ? junctionSeg.leftBranch : junctionSeg.rightBranch;
    const unchosen = turnDir < 0 ? junctionSeg.rightBranch : junctionSeg.leftBranch;

    if (unchosen) {
      unchosen.forEach((b) => this._disposeSegmentGroup(b));
    }
    junctionSeg.leftBranch = null;
    junctionSeg.rightBranch = null;

    if (chosen && chosen.length > 0) {
      // Splice chosen branch right after junctionSeg
      this.segments.splice(idx + 1, 0, ...chosen);
    }
  }

  _generateNextSegment(prevSeg, difficulty) {
    const origin = prevSeg.exitOrigin.clone();
    const dir = prevSeg.exitDir;

    // Decide whether next segment is straight or a turn
    // Prevent back-to-back turns
    const prevWasTurn = prevSeg.isTurn;
    const turnChance = prevWasTurn ? 0 : Math.min(0.32, 0.18 + difficulty * 0.08);
    const roll = Math.random();

    if (roll < turnChance && this.segments.length >= 3) {
      if (dir === 0) {
        // Facing North: can turn Left (3), Right (1), or T-junction
        const tRoll = Math.random();
        if (tRoll < 0.32) {
          return this._buildTJunction(origin, dir, difficulty);
        } else if (tRoll < 0.66) {
          return this._buildTurnSegment(origin, dir, -1);
        } else {
          return this._buildTurnSegment(origin, dir, 1);
        }
      } else if (dir === 3) {
        // Facing West -> must turn Right back to North (0)
        return this._buildTurnSegment(origin, dir, 1);
      } else if (dir === 1) {
        // Facing East -> must turn Left back to North (0)
        return this._buildTurnSegment(origin, dir, -1);
      }
    }

    // Straight segment
    const themes = ['border_road', 'border_road', 'bridge', 'checkpoint'];
    const theme = themes[Math.floor(Math.random() * themes.length)];
    return this._buildStraightSegment(origin, dir, theme, false, difficulty);
  }

  _buildStraightSegment(origin, dir, theme, isSafe = false, difficulty = 0) {
    const group = new THREE.Group();
    group.position.copy(origin);
    group.rotation.y = -dir * (Math.PI / 2);

    const len = STRAIGHT_LEN;
    const isBridge = theme === 'bridge';

    // Road / Bridge deck
    if (isBridge) {
      // River water underneath
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(54, len + 2),
        this.mats.water
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, -1.6, -len / 2);
      group.add(water);

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH, 0.35, len),
        this.mats.bridge
      );
      deck.position.set(0, -0.175, -len / 2);
      deck.receiveShadow = true;
      group.add(deck);

      // Wooden railings
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.9, len),
          this.mats.darkWood
        );
        rail.position.set(side * (ROAD_WIDTH / 2 + 0.12), 0.35, -len / 2);
        group.add(rail);
      }
    } else {
      // Road surface
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH, 0.3, len),
        this.mats.road
      );
      road.position.set(0, -0.15, -len / 2);
      road.receiveShadow = true;
      group.add(road);

      // Flanking Bengal paddy fields & embankments
      for (const side of [-1, 1]) {
        const field = new THREE.Mesh(
          new THREE.PlaneGeometry(24, len),
          side < 0 ? this.mats.paddy : this.mats.fieldGrass
        );
        field.rotation.x = -Math.PI / 2;
        field.position.set(side * (ROAD_WIDTH / 2 + 12), -0.05, -len / 2);
        field.receiveShadow = true;
        group.add(field);
      }

      // Continuous Bangladesh-India border fence on left or right side
      this._addBorderFence(group, -1, len);
      this._addSceneryProps(group, len, theme === 'checkpoint');
    }

    const crowds = isBridge ? [] : this._addCrowds(group, len, theme === 'checkpoint');

    const obstacles = [];
    const collectibles = [];

    if (!isSafe) {
      this._populateObstaclesAndCoins(group, len, difficulty, obstacles, collectibles);
    } else {
      // Introductory coin line on safe segment 1
      for (let z = -6; z >= -20; z -= 2.5) {
        const c = createCoinMesh(0, 0.65, z);
        group.add(c.mesh);
        collectibles.push(c);
      }
    }

    const fwd = FORWARD_VECS[dir];
    const exitOrigin = origin.clone().addScaledVector(fwd, len);

    return {
      id: ++this.segIdCounter,
      type: 'straight',
      theme,
      isBridge,
      isTurn: false,
      origin: origin.clone(),
      dir,
      exitOrigin,
      exitDir: dir,
      length: len,
      group,
      obstacles,
      collectibles,
      crowds
    };
  }

  /**
   * Protesters lining the road shouting "APA GO AWAY!".
   * Right side stands on the open shoulder; left side shouts from behind the fence.
   */
  _addCrowds(group, len, isCheckpoint) {
    const crowds = [];
    const spawn = (side, x, z, count) => {
      const c = createCrowdCluster(side, count);
      c.group.position.set(x, 0, z);
      group.add(c.group);
      crowds.push(c);
    };
    if (isCheckpoint || Math.random() < 0.75) {
      spawn(1, ROAD_WIDTH / 2 + 2.6, -12 - Math.random() * 3, 6 + Math.floor(Math.random() * 4));
    }
    if (isCheckpoint || Math.random() < 0.5) {
      spawn(-1, -(ROAD_WIDTH / 2 + 2.3), -3 - Math.random() * 3, 5 + Math.floor(Math.random() * 3));
    }
    return crowds;
  }

  /** Animate every visible crowd (main path plus unresolved T-junction branches). */
  update(t) {
    const visit = (seg) => {
      if (!seg) return;
      if (seg.crowds) for (const c of seg.crowds) c.update(t);
      if (seg.leftBranch) seg.leftBranch.forEach(visit);
      if (seg.rightBranch) seg.rightBranch.forEach(visit);
    };
    this.segments.forEach(visit);
  }

  _buildTurnSegment(origin, dir, turnDir) {
    // turnDir: -1 = left, +1 = right
    const group = new THREE.Group();
    group.position.copy(origin);
    group.rotation.y = -dir * (Math.PI / 2);

    const H = TURN_HALF; // 7
    const len = H * 2; // 14

    // Entry road piece (from z=0 to z=-11)
    const entryRoad = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH, 0.3, len - 1),
      this.mats.turnRoad
    );
    entryRoad.position.set(0, -0.15, -(len - 1) / 2);
    entryRoad.receiveShadow = true;
    group.add(entryRoad);

    // Side exit piece (from center to +/-H)
    const sideArm = new THREE.Mesh(
      new THREE.BoxGeometry(H + ROAD_WIDTH / 2, 0.3, ROAD_WIDTH),
      this.mats.turnRoad
    );
    sideArm.position.set(turnDir * (H / 2), -0.15, -H);
    sideArm.receiveShadow = true;
    group.add(sideArm);

    // Surrounding terrain
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 40), this.mats.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, -H);
    ground.receiveShadow = true;
    group.add(ground);

    // Dead-end border barricade straight ahead at z = -12.5
    this._addDeadEndBarricade(group, 0, -12.2);

    // Glowing turn directional sign
    this._addTurnSign(group, turnDir, 0, -4.5);

    // Coins curving into the turn
    const collectibles = [];
    for (let i = 0; i < 4; i++) {
      const z = -2.5 - i * 1.5;
      const c = createCoinMesh(0, 0.65, z);
      group.add(c.mesh);
      collectibles.push(c);
    }

    const fwd = FORWARD_VECS[dir];
    const right = RIGHT_VECS[dir];
    const exitOrigin = origin
      .clone()
      .addScaledVector(fwd, H)
      .addScaledVector(right, turnDir * H);
    const exitDir = (dir + (turnDir > 0 ? 1 : 3)) % 4;

    return {
      id: ++this.segIdCounter,
      type: turnDir < 0 ? 'turn_left' : 'turn_right',
      isTurn: true,
      allowedTurn: turnDir,
      origin: origin.clone(),
      dir,
      exitOrigin,
      exitDir,
      length: len,
      halfSize: H,
      group,
      obstacles: [],
      collectibles
    };
  }

  _buildTJunction(origin, dir, difficulty) {
    const group = new THREE.Group();
    group.position.copy(origin);
    group.rotation.y = -dir * (Math.PI / 2);

    const H = TURN_HALF;
    const len = H * 2;

    const entryRoad = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH, 0.3, len - 1),
      this.mats.turnRoad
    );
    entryRoad.position.set(0, -0.15, -(len - 1) / 2);
    entryRoad.receiveShadow = true;
    group.add(entryRoad);

    const crossRoad = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.3, ROAD_WIDTH),
      this.mats.turnRoad
    );
    crossRoad.position.set(0, -0.15, -H);
    crossRoad.receiveShadow = true;
    group.add(crossRoad);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(58, 42), this.mats.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, -H);
    ground.receiveShadow = true;
    group.add(ground);

    this._addDeadEndBarricade(group, 0, -12.2);
    this._addTurnSign(group, 0, 0, -4.5); // Dual arrow sign

    const fwd = FORWARD_VECS[dir];
    const right = RIGHT_VECS[dir];

    const leftOrigin = origin.clone().addScaledVector(fwd, H).addScaledVector(right, -H);
    const rightOrigin = origin.clone().addScaledVector(fwd, H).addScaledVector(right, H);
    const leftDir = (dir + 3) % 4;
    const rightDir = (dir + 1) % 4;

    // Pre-build 2 straight segments on BOTH left and right branches so T-junction looks full!
    const l1 = this._buildStraightSegment(leftOrigin, leftDir, 'border_road', false, difficulty);
    const l2 = this._buildStraightSegment(l1.exitOrigin.clone(), leftDir, 'checkpoint', false, difficulty);
    const r1 = this._buildStraightSegment(rightOrigin, rightDir, 'border_road', false, difficulty);
    const r2 = this._buildStraightSegment(r1.exitOrigin.clone(), rightDir, 'bridge', false, difficulty);

    [l1, l2, r1, r2].forEach((b) => this.scene.add(b.group));

    return {
      id: ++this.segIdCounter,
      type: 't_junction',
      isTurn: true,
      allowedTurn: 0, // 0 means both left and right allowed
      resolved: false,
      origin: origin.clone(),
      dir,
      exitOrigin: leftOrigin.clone(),
      exitDir: leftDir,
      length: len,
      halfSize: H,
      group,
      leftBranch: [l1, l2],
      rightBranch: [r1, r2],
      obstacles: [],
      collectibles: []
    };
  }

  _addBorderFence(group, side, len) {
    const x = side * (ROAD_WIDTH / 2 + 1.1);
    // Concrete posts every 6.5 units
    for (let z = -2; z > -len; z -= 6.5) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 2.7, 0.18),
        this.mats.metal
      );
      post.position.set(x, 1.35, z);
      group.add(post);

      // Angled barbed-wire arm at top
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.1, 0.1),
        this.mats.metal
      );
      arm.position.set(x - side * 0.16, 2.75, z);
      arm.rotation.z = side * 0.45;
      group.add(arm);
    }

    // Horizontal wire strands
    for (let h = 0.6; h <= 2.6; h += 0.5) {
      const wire = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.03, len),
        this.mats.wire
      );
      wire.position.set(x, h, -len / 2);
      group.add(wire);
    }

    // Concertina razor-wire coil along the top
    const coil = new THREE.Mesh(this._getCoilGeometry(len), this.mats.coilWire);
    coil.position.set(x - side * 0.2, 2.8, 0);
    group.add(coil);
  }

  _getCoilGeometry(len) {
    this._coilCache = this._coilCache || new Map();
    if (!this._coilCache.has(len)) {
      const turns = Math.round(len * 3.5);
      const r = 0.22;
      const pts = [];
      const perTurn = 16;
      const steps = turns * perTurn;
      for (let i = 0; i <= steps; i++) {
        const a = (i / perTurn) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -(i / steps) * len));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      this._coilCache.set(len, new THREE.TubeGeometry(curve, steps, 0.01, 3, false));
    }
    return this._coilCache.get(len);
  }

  _addSceneryProps(group, len, isCheckpoint) {
    // Border Milestone Pillar on the right shoulder
    const pillar = new THREE.Group();
    pillar.position.set(ROAD_WIDTH / 2 + 1.0, 0, -len * 0.4);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.45), this.mats.pillarWhite);
    base.position.y = 0.45;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.28, 0.48), this.mats.pillarGreen);
    cap.position.y = 1.02;
    pillar.add(base, cap);
    group.add(pillar);

    // Floodlight pole
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8),
      this.mats.metal
    );
    pole.position.set(ROAD_WIDTH / 2 + 1.35, 2.6, -len * 0.78);
    group.add(pole);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.35), this.mats.lampGlow);
    lampHead.position.set(ROAD_WIDTH / 2 + 1.0, 5.1, -len * 0.78);
    lampHead.rotation.z = 0.25;
    group.add(lampHead);

    // Palm trees in outer fields
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const tree = this._createPalmTree();
      tree.position.set(side * (ROAD_WIDTH / 2 + 4.8 + Math.random() * 4), 0, -5 - i * 13);
      group.add(tree);
    }

    // Watchtower or Checkpoint Signboard
    if (isCheckpoint) {
      // Overhead Border Welcome/Checkpost Arch
      const arch = new THREE.Group();
      arch.position.set(0, 0, -len * 0.22);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.32), this.mats.pillarGreen);
        leg.position.set(side * (ROAD_WIDTH / 2 + 0.3), 2.3, 0);
        arch.add(leg);
      }
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(ROAD_WIDTH + 1.1, 0.9, 0.38),
        this.mats.pillarWhite
      );
      beam.position.set(0, 4.35, 0);
      arch.add(beam);

      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 0.85),
        Math.random() > 0.5 ? this.mats.signBD : this.mats.signZero
      );
      signBoard.position.set(0, 4.35, 0.21);
      arch.add(signBoard);
      group.add(arch);
    } else if (Math.random() < 0.45) {
      // Distant Watchtower in the side field
      const tower = this._createWatchtower();
      tower.position.set(-ROAD_WIDTH / 2 - 5.2, 0, -len * 0.65);
      group.add(tower);
    }
  }

  _createPalmTree() {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 4.6, 7),
      this.mats.darkWood
    );
    trunk.position.y = 2.3;
    trunk.rotation.z = (Math.random() - 0.5) * 0.14;
    tree.add(trunk);

    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 4), this.mats.palmLeaf);
      frond.position.y = 4.55;
      frond.rotation.z = 1.15;
      frond.rotation.y = (f / 6) * Math.PI * 2;
      tree.add(frond);
    }
    return tree;
  }

  _createWatchtower() {
    const tower = new THREE.Group();
    for (const dx of [-0.7, 0.7]) {
      for (const dz of [-0.7, 0.7]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.5, 6), this.mats.darkWood);
        leg.position.set(dx * 0.85, 2.75, dz * 0.85);
        tower.add(leg);
      }
    }
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, 1.9), this.mats.crate);
    cabin.position.y = 5.8;
    tower.add(cabin);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.9, 4), this.mats.pillarRed);
    roof.position.y = 6.9;
    roof.rotation.y = Math.PI / 4;
    tower.add(roof);
    return tower;
  }

  _addDeadEndBarricade(group, x, z) {
    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 0.4, 1.5, 0.7),
      this.mats.pillarRed
    );
    barrier.position.set(x, 0.75, z);
    group.add(barrier);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 0.44, 0.45, 0.74),
      this.mats.pillarWhite
    );
    stripe.position.set(x, 0.85, z);
    group.add(stripe);
  }

  _addTurnSign(group, turnDir, x, z) {
    // Overhead/side glowing chevron sign so turn direction is unmistakable
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), this.mats.metal);
    post.position.set(x + (turnDir === 0 ? 0 : -turnDir * 3.1), 1.5, z);
    group.add(post);

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.16), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    board.position.set(x, 3.1, z);
    group.add(board);

    const makeArrow = (dirSign, offsetX) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 4), this.mats.arrowGlow);
      cone.position.set(offsetX, 3.1, z + 0.12);
      cone.rotation.z = dirSign < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(cone);
    };

    if (turnDir === 0) {
      makeArrow(-1, -0.55);
      makeArrow(1, 0.55);
    } else {
      makeArrow(turnDir, 0);
    }
  }

  _populateObstaclesAndCoins(group, len, difficulty, obstacles, collectibles) {
    // 2 obstacle zones per 26-unit segment: around z = -8 and z = -19
    const zSlots = [-8.5, -19.5];

    zSlots.forEach((zPos, slotIdx) => {
      const pattern = Math.random();
      const lane = Math.floor(Math.random() * 3) - 1; // -1, 0, 1

      if (pattern < 0.30) {
        // Low jumpable roadblock (1 or 2 lanes)
        const span2 = difficulty > 0.35 && Math.random() < 0.45;
        const lanes = span2 ? (lane === 1 ? [0, 1] : [lane, lane + 1]) : [lane];
        lanes.forEach((l) => {
          const obs = this._createLowRoadblock(l * LANE_WIDTH, zPos);
          group.add(obs.mesh);
          obstacles.push(obs);
        });

        // Coin arc above the jump obstacle
        for (let i = -2; i <= 2; i++) {
          const arcY = 1.95 - Math.abs(i) * 0.28;
          const c = createCoinMesh(lanes[0] * LANE_WIDTH, arcY, zPos + i * 1.1);
          group.add(c.mesh);
          collectibles.push(c);
        }
      } else if (pattern < 0.58) {
        // High overhead border boom-gate (slide under!)
        const lanes = [-1, 0, 1];
        const obs = this._createOverheadGate(zPos);
        group.add(obs.mesh);
        obstacles.push(obs);

        // Low coin line underneath encouraging slide
        const coinLane = lane;
        for (let i = -1; i <= 1; i++) {
          const c = createCoinMesh(coinLane * LANE_WIDTH, 0.5, zPos + i * 1.5);
          group.add(c.mesh);
          collectibles.push(c);
        }
      } else if (pattern < 0.84) {
        // Tall full-block customs crate / jeep (1 or 2 lanes, must dodge sideways)
        const openLane = Math.floor(Math.random() * 3) - 1;
        [-1, 0, 1].forEach((l) => {
          if (l !== openLane && (difficulty > 0.25 || l === (openLane + 1 > 1 ? -1 : openLane + 1))) {
            const obs = this._createTallBarrier(l * LANE_WIDTH, zPos);
            group.add(obs.mesh);
            obstacles.push(obs);
          }
        });

        // Coin trail in the open lane
        for (let i = -1; i <= 1; i++) {
          const c = createCoinMesh(openLane * LANE_WIDTH, 0.65, zPos + i * 1.6);
          group.add(c.mesh);
          collectibles.push(c);
        }
      } else {
        // Minor stumble hazard (sandbags) + safe coin line in another lane
        const obs = this._createSandbagStumble(lane * LANE_WIDTH, zPos);
        group.add(obs.mesh);
        obstacles.push(obs);

        const safeLane = lane === 0 ? 1 : 0;
        for (let i = -2; i <= 2; i++) {
          const c = createCoinMesh(safeLane * LANE_WIDTH, 0.65, zPos + i * 1.4);
          group.add(c.mesh);
          collectibles.push(c);
        }
      }

      // Occasional Powerup spawn
      if (slotIdx === 1 && Math.random() < 0.24) {
        const types = ['magnet', 'shield', 'boost'];
        const pType = types[Math.floor(Math.random() * types.length)];
        const pLane = (Math.floor(Math.random() * 3) - 1) * LANE_WIDTH;
        const p = createPowerupMesh(pType, pLane, 1.0, zPos + 4.2);
        group.add(p.mesh);
        collectibles.push(p);
      }
    });
  }

  _createLowRoadblock(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.88, 0.72), this.mats.pillarRed);
    body.position.y = 0.44;
    body.castShadow = true;
    g.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 0.76), this.mats.pillarWhite);
    stripe.position.y = 0.64;
    g.add(stripe);

    return {
      kind: 'jump_low',
      mesh: g,
      localX: x,
      localZ: z,
      halfW: 0.95,
      halfD: 0.42,
      minY: 0,
      maxY: 0.95,
      hit: false
    };
  }

  _createOverheadGate(z) {
    const g = new THREE.Group();
    g.position.set(0, 0, z);

    // Side posts outside running lanes
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.0, 0.35), this.mats.metal);
      post.position.set(side * (ROAD_WIDTH / 2 - 0.15), 1.5, 0);
      g.add(post);
    }

    // Overhead bar (player must slide under: bottom is at y = 1.25)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.75, 0.42), this.mats.pillarRed);
    bar.position.y = 1.65;
    bar.castShadow = true;
    g.add(bar);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 0.04, 0.22, 0.46), this.mats.arrowGlow);
    stripe.position.y = 1.38;
    g.add(stripe);

    return {
      kind: 'slide_high',
      mesh: g,
      localX: 0,
      localZ: z,
      halfW: ROAD_WIDTH / 2,
      halfD: 0.35,
      minY: 1.22,
      maxY: 2.4,
      hit: false
    };
  }

  _createTallBarrier(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.15, 1.35), this.mats.crate);
    crate.position.y = 1.075;
    crate.castShadow = true;
    g.add(crate);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 1.4), this.mats.pillarRed);
    topTrim.position.y = 1.95;
    g.add(topTrim);

    return {
      kind: 'full_block',
      mesh: g,
      localX: x,
      localZ: z,
      halfW: 0.95,
      halfD: 0.72,
      minY: 0,
      maxY: 2.25,
      hit: false
    };
  }

  _createSandbagStumble(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    for (let i = -1; i <= 1; i++) {
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), this.mats.sandbag);
      bag.scale.set(1.3, 0.65, 1.0);
      bag.position.set(i * 0.48, 0.2, 0);
      bag.castShadow = true;
      g.add(bag);
    }

    return {
      kind: 'stumble',
      mesh: g,
      localX: x,
      localZ: z,
      halfW: 0.9,
      halfD: 0.4,
      minY: 0,
      maxY: 0.45,
      hit: false
    };
  }
}
