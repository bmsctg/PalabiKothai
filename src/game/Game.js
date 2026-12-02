import * as THREE from 'three';
import { createBorderPanoramaTexture, createFeatherMask } from './BorderArtwork.js';
import { RunnerCharacter, createChaserPair } from './Character.js';
import {
  WorldBuilder,
  LANE_WIDTH,
  FORWARD_VECS,
  RIGHT_VECS
} from './WorldBuilder.js';
import { ParticleSystem } from './Particles.js';

const BASE_SPEED = 18.5;
const MAX_SPEED = 36.0;
const GRAVITY = 38.0;
const JUMP_VEL = 13.8;
const SLIDE_DURATION = 0.68;

export class Game {
  constructor(canvas, soundEngine, callbacks) {
    this.canvas = canvas;
    this.sound = soundEngine;
    this.callbacks = callbacks; // { onHudUpdate, onGameOver, onBanner, onStateChange }

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'

    // Three.js Core
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b2d3e);
    this.scene.fog = new THREE.Fog(0x283a47, 42, 125);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 220);

    this._setupLighting();
    this._setupPanorama();

    // Entities
    this.world = new WorldBuilder(this.scene);
    this.character = new RunnerCharacter();
    this.scene.add(this.character.root);

    this.chasers = createChaserPair();
    this.scene.add(this.chasers);

    this.particles = new ParticleSystem(this.scene);

    // Run State
    this._resetRunState();
    this.world.reset();
    this._positionIdleScene();

    this._lastTime = performance.now();
    this._rafId = null;

    window.addEventListener('resize', () => this._onResize());
    this._loop = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._loop);
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0xffdfb0, 0x1e3a2f, 1.05);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffc982, 1.85);
    this.sunLight.position.set(18, 28, -14);
    this.sunLight.castShadow = true;
    const bigScreen = Math.min(window.innerWidth, window.innerHeight) > 700;
    this.sunLight.shadow.mapSize.set(bigScreen ? 2048 : 1024, bigScreen ? 2048 : 1024);
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 85;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  _setupPanorama() {
    // 360-degree Bangladesh-India border horizon ring that follows player position
    const tex = createBorderPanoramaTexture();
    const skyGeo = new THREE.CylinderGeometry(135, 135, 78, 48, 1, true);
    const skyMat = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      fog: false
    });
    this.skyCylinder = new THREE.Mesh(skyGeo, skyMat);
    this.skyCylinder.position.y = 14;
    this.scene.add(this.skyCylinder);

    // Also load the generated border key-art as a distant dramatic backdrop card on the northern horizon
    const loader = new THREE.TextureLoader();
    loader.load('./images/border-backdrop.jpg', (bgTex) => {
      bgTex.colorSpace = THREE.SRGBColorSpace;
      const backdropMat = new THREE.MeshBasicMaterial({
        map: bgTex,
        alphaMap: createFeatherMask(),
        transparent: true,
        opacity: 0.5,
        fog: false,
        depthWrite: false
      });
      // Kept fully inside the sky cylinder (radius 135) so its feathered edges aren't clipped
      const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(104, 46), backdropMat);
      backdrop.position.set(0, 12, -120);
      this.skyCylinder.add(backdrop);
    });
  }

  _resetRunState() {
    this.currentSegIdx = 0;
    this.segProgress = 3.0;
    this.targetLane = 0;
    this.laneX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.queuedTurn = 0;
    this.queuedJump = false;

    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.multiplier = 1;

    // Powerups
    this.magnetTimer = 0;
    this.shieldActive = false;
    this.boostTimer = 0;

    // Chaser / Stumble
    this.stumbleTimer = 0;
    this.stumbleAnimTimer = 0;
    this.chaserDist = 3.2; // Starts close for drama, drops back as you run!
    this.shakeTimer = 0;

    // Camera smoothing
    this.camYaw = 0;
    this.targetCamYaw = 0;
    this.camWorldPos = new THREE.Vector3(0, 4.2, 7.5);
    this.playerWorldPos = new THREE.Vector3(0, 0, -3);
    this.lastBannerTurnId = -1;
    this.chantCooldown = 1.5;
  }

  /** When the runner nears a crowd, they chant "Apa, go away!" (throttled). */
  _updateCrowdChant(dt) {
    this.chantCooldown -= dt;
    if (this.chantCooldown > 0) return;
    const segs = [this.world.segments[this.currentSegIdx], this.world.segments[this.currentSegIdx + 1]];
    for (const seg of segs) {
      if (!seg || !seg.crowds) continue;
      for (const c of seg.crowds) {
        c.group.getWorldPosition(this._tmpCrowdPos);
        if (this._tmpCrowdPos.distanceToSquared(this.playerWorldPos) < 16 * 16) {
          this.sound.playCrowdChant();
          this.chantCooldown = 5.5;
          return;
        }
      }
    }
  }

  _tmpCrowdPos = new THREE.Vector3();

  _positionIdleScene() {
    this.character.root.position.set(0, 0, -4);
    this.character.root.rotation.y = 0;
    this.chasers.position.set(0, 0, 1.5);
    this.chasers.rotation.y = 0;

    this.camera.position.set(1.6, 2.5, -8.2);
    this.camera.lookAt(0, 1.35, -3.5);
    this.skyCylinder.position.set(0, 14, 0);
  }

  startNewRun() {
    this.sound.init();
    this.sound.startMusic();
    this.particles.clear();
    this.world.reset();
    this._resetRunState();

    this.state = 'playing';
    this.callbacks.onStateChange('playing');
    this.callbacks.onBanner('RUN! 🏃‍♀️', 1.1);
    this._syncPlayerTransform(0.016, true);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.sound.stopChant();
    this.callbacks.onStateChange('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this._lastTime = performance.now();
    this.callbacks.onStateChange('playing');
  }

  returnToMenu() {
    this.sound.stopMusic();
    this.particles.clear();
    this.world.reset();
    this._resetRunState();
    this.state = 'menu';
    this._positionIdleScene();
    this.callbacks.onStateChange('menu');
  }

  // --- INPUT ACTIONS ---
  actionLeft() {
    this._handleTurnOrLane(-1);
  }

  actionRight() {
    this._handleTurnOrLane(1);
  }

  _handleTurnOrLane(dirSign) {
    if (this.state !== 'playing') return;
    const seg = this.world.segments[this.currentSegIdx];
    const nextSeg = this.world.segments[this.currentSegIdx + 1];

    if (seg && seg.isTurn) {
      if (seg.allowedTurn !== 0 && seg.allowedTurn !== dirSign) {
        const hint = seg.allowedTurn < 0 ? '⬅ TURN LEFT!' : 'TURN RIGHT! ➡';
        this.callbacks.onBanner(hint, 0.5);
        return;
      }
      this.queuedTurn = dirSign;
      this.sound.playTurn();
      return;
    }

    if (
      seg &&
      nextSeg &&
      nextSeg.isTurn &&
      this.segProgress > seg.length - 4.8 &&
      (nextSeg.allowedTurn === 0 || nextSeg.allowedTurn === dirSign)
    ) {
      this.queuedTurn = dirSign;
      this.sound.playTurn();
      this.callbacks.onBanner(dirSign < 0 ? '⬅ TURN QUEUED' : 'TURN QUEUED ➡', 0.45);
      return;
    }

    const nextLane = this.targetLane + dirSign;
    if (nextLane >= -1 && nextLane <= 1) {
      this.targetLane = nextLane;
      this.sound.playLaneSwitch();
    }
  }

  actionJump() {
    if (this.state !== 'playing') return;
    if (this.isGrounded) {
      this.velY = JUMP_VEL;
      this.isGrounded = false;
      this.slideTimer = 0;
      this.sound.playJump();
      this.particles.emitDust(this.playerWorldPos, 5);
    } else {
      // Buffer jump slightly if about to land
      this.queuedJump = true;
    }
  }

  actionSlide() {
    if (this.state !== 'playing') return;
    this.slideTimer = SLIDE_DURATION;
    if (!this.isGrounded) {
      // Fast-drop slam to slide immediately!
      this.velY = Math.min(this.velY, -22);
    }
    this.sound.playSlide();
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _loop(now) {
    this._rafId = requestAnimationFrame(this._loop);
    const rawDt = (now - this._lastTime) / 1000;
    this._lastTime = now;
    const dt = Math.min(rawDt, 0.05); // Cap delta to prevent tunnel-through on tab switch

    if (this.state === 'menu') {
      this.character.update(dt, { mode: 'idle', speed: 0, laneLean: 0 });
      this.world.update(now * 0.001);
      this.camera.position.x = Math.sin(now * 0.0005) * 1.4;
      this.camera.lookAt(0, 1.35, -3.5);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'gameover') {
      this.character.update(dt, { mode: 'gameover', speed: 0, laneLean: 0 });
      this.world.update(now * 0.001);
      this.particles.update(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Playing state
    this._updatePlaying(dt, now * 0.001);
    this.renderer.render(this.scene, this.camera);
  }

  _updatePlaying(dt, timeSec) {
    // Difficulty scales smoothly from 0 to 1 over ~1800 meters
    const difficulty = Math.min(1, this.distance / 1800);
    const targetSpeed = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * difficulty;
    const activeSpeed = this.boostTimer > 0 ? Math.max(targetSpeed * 1.45, 38) : targetSpeed;

    // Ease current speed
    const stumblePenalty = this.stumbleAnimTimer > 0 ? 0.65 : 1.0;
    this.speed = THREE.MathUtils.lerp(this.speed, activeSpeed * stumblePenalty, dt * 4.5);
    this.sound.setSpeedFactor(this.speed / BASE_SPEED);

    // Timers
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.stumbleAnimTimer > 0) this.stumbleAnimTimer = Math.max(0, this.stumbleAnimTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }

    this.multiplier = (this.boostTimer > 0 ? 2 : 1) * (1 + Math.floor(this.coins / 40));

    // Advance along current segment
    const deltaDist = this.speed * dt;
    this.segProgress += deltaDist;
    this.distance += deltaDist;
    this.score += deltaDist * 1.8 * this.multiplier;

    // Lane lateral smoothing
    const desiredX = this.targetLane * LANE_WIDTH;
    const prevLaneX = this.laneX;
    this.laneX = THREE.MathUtils.lerp(this.laneX, desiredX, Math.min(1, dt * 15));
    const laneLean = THREE.MathUtils.clamp((desiredX - prevLaneX) * 0.65, -1, 1);

    // Jump & Gravity
    if (!this.isGrounded) {
      this.velY -= GRAVITY * dt;
      this.playerY += this.velY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.isGrounded = true;
        this.particles.emitDust(this.playerWorldPos, 6);
        this.sound.playFootstep(this.world.segments[this.currentSegIdx]?.isBridge);
        if (this.queuedJump) {
          this.queuedJump = false;
          this.actionJump();
        }
      }
    }

    // Slide
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      if (this.isGrounded && Math.random() < 0.4) {
        this.particles.emitDust(this.playerWorldPos, 1);
      }
    }

    // Segment transition & Turn logic
    this._handleSegmentProgress();

    // If game ended during turn check, stop here
    if (this.state !== 'playing') return;

    // World & Collectibles update
    this.currentSegIdx = this.world.ensureAhead(this.currentSegIdx, difficulty, 7);

    // Sync Character World Transform
    this._syncPlayerTransform(dt, false);

    // Check Collisions & Collectibles on current segment (and next segment if close)
    this._checkInteractions(dt, timeSec);

    // Character Animation
    let animMode = 'run';
    if (!this.isGrounded) animMode = 'jump';
    else if (this.slideTimer > 0) animMode = 'slide';
    else if (this.stumbleAnimTimer > 0) animMode = 'stumble';

    const footstep = this.character.update(dt, {
      mode: animMode,
      speed: this.speed,
      laneLean,
      hasShield: this.shieldActive,
      hasMagnet: this.magnetTimer > 0,
      isBoosting: this.boostTimer > 0
    });

    if (footstep && this.isGrounded && animMode === 'run') {
      const seg = this.world.segments[this.currentSegIdx];
      this.sound.playFootstep(seg?.isBridge);
      this.particles.emitDust(this.playerWorldPos, 2);
    }

    // Chasers update
    const desiredChaserDist = this.stumbleTimer > 0 || this.distance < 32 ? 2.8 : 11.5;
    this.chaserDist = THREE.MathUtils.lerp(this.chaserDist, desiredChaserDist, dt * 3.0);
    this.chasers.userData.update(timeSec);

    // Roadside protesters
    this.world.update(timeSec);
    this._updateCrowdChant(dt);

    // Particles
    this.particles.update(dt);

    // Notify UI HUD
    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coins,
      multiplier: this.multiplier,
      danger: this.stumbleTimer > 0,
      powerups: {
        magnet: this.magnetTimer,
        shield: this.shieldActive ? 1 : 0,
        boost: this.boostTimer
      }
    });
  }

  _handleSegmentProgress() {
    let seg = this.world.segments[this.currentSegIdx];
    if (!seg) return;

    // Show turn cue when approaching a turn segment
    const nextSeg = this.world.segments[this.currentSegIdx + 1];
    if (nextSeg && nextSeg.isTurn && this.segProgress > seg.length - 10 && this.lastBannerTurnId !== nextSeg.id) {
      this.lastBannerTurnId = nextSeg.id;
      if (nextSeg.allowedTurn < 0) this.callbacks.onBanner('⬅ TURN LEFT AHEAD', 0.9);
      else if (nextSeg.allowedTurn > 0) this.callbacks.onBanner('TURN RIGHT AHEAD ➡', 0.9);
      else this.callbacks.onBanner('⬅ CHOOSE LEFT OR RIGHT ➡', 0.9);
    }

    if (!seg.isTurn) {
      if (this.segProgress >= seg.length) {
        const overflow = this.segProgress - seg.length;
        this.currentSegIdx++;
        this.segProgress = overflow;
        // Clear any stale turn unless next is turn
        const nowSeg = this.world.segments[this.currentSegIdx];
        if (!nowSeg || !nowSeg.isTurn) {
          this.queuedTurn = 0;
        }
      }
      return;
    }

    // Inside a turn segment (halfSize = 7, total length = 14)
    const H = seg.halfSize;

    // Trigger turn once reaching the intersection zone [H - 1.5 .. H + 3.5]
    if (this.segProgress >= H - 0.5) {
      let chosen = this.queuedTurn;

      // Auto-turn during Turbo Boost!
      if (this.boostTimer > 0 && (chosen === 0 || (seg.allowedTurn !== 0 && chosen !== seg.allowedTurn))) {
        chosen = seg.allowedTurn !== 0 ? seg.allowedTurn : (Math.random() < 0.5 ? -1 : 1);
      }

      const validTurn = chosen !== 0 && (seg.allowedTurn === 0 || seg.allowedTurn === chosen);

      if (validTurn) {
        if (seg.type === 't_junction') {
          this.world.resolveTJunction(seg, chosen);
        }

        // Seamless world-position-preserving coordinate transform into next segment
        const oldProgress = this.segProgress;
        const oldLaneX = this.laneX;
        this.segProgress = chosen * oldLaneX - H;
        this.laneX = -chosen * (oldProgress - H);
        this.targetLane = Math.round(THREE.MathUtils.clamp(this.laneX / LANE_WIDTH, -1, 1));
        this.queuedTurn = 0;

        this.currentSegIdx++;
        const nextSegDir = this.world.segments[this.currentSegIdx]?.dir ?? seg.exitDir;
        this.targetCamYaw = this._unwrapAngle(this.targetCamYaw, -nextSegDir * (Math.PI / 2));
        this.sound.playTurn();
      } else if (this.segProgress >= H + 4.0) {
        // Missed the turn & hit the dead-end border barricade!
        if (this.shieldActive) {
          this.shieldActive = false;
          this.sound.playShieldBreak();
          this.particles.emitImpact(this.playerWorldPos, 0x10b981);
          this.callbacks.onBanner('🛡 SHIELD SAVED TURN!', 1.0);
          this.queuedTurn = seg.allowedTurn !== 0 ? seg.allowedTurn : 1;
          this.segProgress = H + 0.5;
          this._handleSegmentProgress();
        } else {
          this._triggerGameOver('Crashed into a border dead-end barricade!');
        }
      }
    }
  }

  _unwrapAngle(current, target) {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff;
  }

  _syncPlayerTransform(dt, snapCamera) {
    const seg = this.world.segments[this.currentSegIdx];
    if (!seg) return;

    const fwd = FORWARD_VECS[seg.dir];
    const right = RIGHT_VECS[seg.dir];

    this.playerWorldPos
      .copy(seg.origin)
      .addScaledVector(fwd, this.segProgress)
      .addScaledVector(right, this.laneX);
    this.playerWorldPos.y = this.playerY;

    this.character.root.position.copy(this.playerWorldPos);
    const targetPlayerYaw = -seg.dir * (Math.PI / 2);
    this.character.root.rotation.y = this._unwrapAngle(this.character.root.rotation.y, targetPlayerYaw);
    if (snapCamera) {
      this.camYaw = targetPlayerYaw;
      this.targetCamYaw = targetPlayerYaw;
    } else {
      this.camYaw = THREE.MathUtils.lerp(this.camYaw, this.targetCamYaw, Math.min(1, dt * 9.5));
    }

    // Position chasers behind the player
    const chaserPos = this.playerWorldPos.clone().addScaledVector(fwd, -this.chaserDist);
    chaserPos.y = 0;
    this.chasers.position.copy(chaserPos);
    this.chasers.rotation.y = this.character.root.rotation.y;

    // Camera follow behind & slightly above
    const camFwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const camRight = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    const camBackDist = this.boostTimer > 0 ? 7.2 : 6.4;
    const camHeight = 3.5 + this.playerY * 0.45;
    const desiredCamPos = this.playerWorldPos
      .clone()
      .addScaledVector(camFwd, -camBackDist)
      .addScaledVector(camRight, this.laneX * 0.25);
    desiredCamPos.y = camHeight;

    if (this.shakeTimer > 0) {
      desiredCamPos.x += (Math.random() - 0.5) * 0.35;
      desiredCamPos.y += (Math.random() - 0.5) * 0.35;
    }

    if (snapCamera) {
      this.camera.position.copy(desiredCamPos);
    } else {
      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 12));
    }

    const lookTarget = this.playerWorldPos.clone().addScaledVector(camFwd, 6.5);
    lookTarget.y = 1.4 + this.playerY * 0.5;
    this.camera.lookAt(lookTarget);

    // Dynamic FOV kick during boost / speed
    const targetFov = this.boostTimer > 0 ? 74 : 62 + ((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 7;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    // Keep Sky Panorama & Directional Shadow Light centered on player
    this.skyCylinder.position.set(this.playerWorldPos.x, 14, this.playerWorldPos.z);
    this.sunLight.position.set(
      this.playerWorldPos.x + 18,
      28,
      this.playerWorldPos.z - 14
    );
    this.sunLight.target.position.copy(this.playerWorldPos);
  }

  _checkInteractions(dt, timeSec) {
    const segsToCheck = [this.world.segments[this.currentSegIdx]];
    if (this.world.segments[this.currentSegIdx + 1]) {
      segsToCheck.push(this.world.segments[this.currentSegIdx + 1]);
    }

    const playerBottom = this.playerY;
    const playerTop = this.playerY + (this.slideTimer > 0 ? 0.85 : 1.75);
    const playerHalfW = 0.38;

    for (let sOffset = 0; sOffset < segsToCheck.length; sOffset++) {
      const seg = segsToCheck[sOffset];
      if (!seg) continue;

      // Local Z of player in this segment's space
      const playerLocalZ = sOffset === 0
        ? -this.segProgress
        : -(this.segProgress - this.world.segments[this.currentSegIdx].length);

      // 1. Collectibles (Coins & Powerups)
      for (const item of seg.collectibles) {
        if (item.collected) continue;

        // Spin animation
        item.mesh.rotation.y = timeSec * 3.5;

        // Magnet pull for coins
        if (item.kind === 'coin' && this.magnetTimer > 0 && sOffset === 0) {
          const dz = item.localZ - playerLocalZ;
          const dx = item.localX - this.laneX;
          const distSq = dx * dx + dz * dz;
          if (distSq < 110) {
            item.localX = THREE.MathUtils.lerp(item.localX, this.laneX, dt * 12);
            item.localY = THREE.MathUtils.lerp(item.localY, this.playerY + 0.9, dt * 12);
            item.localZ = THREE.MathUtils.lerp(item.localZ, playerLocalZ, dt * 12);
            item.mesh.position.set(item.localX, item.localY, item.localZ);
          }
        }

        const dx = Math.abs(item.localX - this.laneX);
        const dz = Math.abs(item.localZ - playerLocalZ);
        const dy = Math.abs(item.localY - (this.playerY + 0.9));

        if (dx < 0.95 && dz < 1.15 && dy < 1.25) {
          item.collected = true;
          item.mesh.visible = false;

          const worldPos = new THREE.Vector3();
          item.mesh.getWorldPosition(worldPos);
          this.particles.emitSparkle(worldPos);

          if (item.kind === 'coin') {
            this.coins++;
            this.score += 15 * this.multiplier;
            this.sound.playCoin(this.coinCombo);
            this.coinCombo++;
            this.coinComboTimer = 0.65;
          } else if (item.kind === 'powerup') {
            this._activatePowerup(item.powerupType);
          }
        }
      }

      // 2. Obstacles (only check if not boosting)
      if (sOffset !== 0) continue;
      for (const obs of seg.obstacles) {
        if (obs.hit) continue;

        const dz = Math.abs(obs.localZ - playerLocalZ);
        const dx = Math.abs(obs.localX - this.laneX);

        if (dz < obs.halfD + 0.32 && dx < obs.halfW + playerHalfW) {
          // Check vertical overlap
          if (playerTop > obs.minY + 0.08 && playerBottom < obs.maxY - 0.08) {
            obs.hit = true;

            // Boost smashes straight through!
            if (this.boostTimer > 0) {
              this.particles.emitImpact(this.playerWorldPos, 0x38bdf8);
              this.score += 50;
              continue;
            }

            // Shield absorbs the hit!
            if (this.shieldActive) {
              this.shieldActive = false;
              this.shakeTimer = 0.25;
              this.sound.playShieldBreak();
              this.particles.emitImpact(this.playerWorldPos, 0x10b981);
              this.callbacks.onBanner('🛡 SHIELD BLOCKED!', 0.9);
              continue;
            }

            if (obs.kind === 'stumble') {
              if (this.stumbleTimer > 0) {
                this._triggerGameOver('Stumbled twice — the border patrol caught up!');
              } else {
                this.stumbleTimer = 6.5;
                this.stumbleAnimTimer = 0.45;
                this.shakeTimer = 0.3;
                this.sound.playStumble();
                this.particles.emitImpact(this.playerWorldPos, 0xf59e0b);
                this.callbacks.onBanner('⚠ STUMBLED! WATCH OUT!', 1.0);
              }
            } else {
              const reasonMap = {
                jump_low: 'Tripped over a border roadblock!',
                slide_high: 'Hit an overhead border checkpoint gate!',
                full_block: 'Crashed into a border customs barrier!'
              };
              this._triggerGameOver(reasonMap[obs.kind] || 'Caught at the border!');
            }
          }
        }
      }
    }
  }

  _activatePowerup(type) {
    this.sound.playPowerup();
    if (type === 'magnet') {
      this.magnetTimer = 9.0;
      this.callbacks.onBanner('🧲 COIN MAGNET!', 1.0);
    } else if (type === 'shield') {
      this.shieldActive = true;
      this.callbacks.onBanner('🛡 SAREE SHIELD!', 1.0);
    } else if (type === 'boost') {
      this.boostTimer = 5.0;
      this.callbacks.onBanner('⚡ TURBO SPRINT (x2)!', 1.1);
    }
  }

  _triggerGameOver(reason) {
    if (this.state === 'gameover') return;
    this.state = 'gameover';
    this.shakeTimer = 0.45;
    this.sound.stopMusic();
    this.sound.stopChant();
    this.sound.playGameOver();
    this.particles.emitImpact(this.playerWorldPos, 0xef4444);

    // Move chasers right next to character
    const seg = this.world.segments[this.currentSegIdx];
    if (seg) {
      const fwd = FORWARD_VECS[seg.dir];
      const cPos = this.playerWorldPos.clone().addScaledVector(fwd, -1.35);
      cPos.y = 0;
      this.chasers.position.copy(cPos);
    }

    this.callbacks.onGameOver({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coins,
      reason
    });
  }
}
