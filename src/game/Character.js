import * as THREE from 'three';

/**
 * Stylized 3D Runner Character ("Apa") & Pursuer Chasers.
 * Designed with traditional Jamdanee/Tangail saree, flowing multi-segment pallu,
 * tied-back hair bun with silver streaks, and iconic dark-rimmed spectacles.
 */
export class RunnerCharacter {
  constructor() {
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.runPhase = 0;
    this.idlePhase = 0;
    this.palluNodes = [];
    this.shieldBubble = null;
    this.magnetRing = null;

    this._buildModel();
    this._buildAuraEffects();
  }

  _buildModel() {
    // Materials
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xd9a077,
      roughness: 0.65,
      metalness: 0.05
    });
    const sareeBaseMat = new THREE.MeshStandardMaterial({
      color: 0xf4ece1, // Cream-ivory Jamdanee saree
      roughness: 0.72
    });
    const sareeBorderMat = new THREE.MeshStandardMaterial({
      color: 0x9b1c31, // Crimson-maroon Jamdanee border
      roughness: 0.55
    });
    const sareeAccentMat = new THREE.MeshStandardMaterial({
      color: 0xc2410c, // Burnt-orange Jamdanee motif weave
      roughness: 0.6
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.65
    });
    const blouseMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d2f,
      roughness: 0.68
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1e1e24,
      roughness: 0.8
    });
    const silverHairMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.7
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.3,
      metalness: 0.4
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.42
    });
    const sandalMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.8
    });

    // --- HIPS / LOWER SAREE DRAPE ---
    this.hips = new THREE.Group();
    this.hips.position.y = 0.88;
    this.bodyPivot.add(this.hips);

    // Upper saree drape (waist to knee)
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.31, 0.62, 16), sareeBaseMat);
    skirt.position.y = -0.24;
    skirt.castShadow = true;
    this.hips.add(skirt);

    // Tucked waistband
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.08, 16), sareeBorderMat);
    waist.position.y = 0.05;
    this.hips.add(waist);

    // Fan of front pleats (kuchi) in alternating ivory / orange
    for (let i = -2; i <= 2; i++) {
      const pleat = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.6, 0.03),
        i % 2 === 0 ? sareeBaseMat : sareeAccentMat
      );
      pleat.position.set(i * 0.055, -0.25, -0.27);
      pleat.rotation.x = -0.13;
      pleat.rotation.z = -i * 0.06;
      this.hips.add(pleat);
    }

    // Diagonal border wrap around the hips
    const hipWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.07, 16), sareeBorderMat);
    hipWrap.position.y = -0.33;
    hipWrap.rotation.z = 0.18;
    this.hips.add(hipWrap);

    // --- LEGS & SANDALS ---
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.12, -0.1, 0);
    this.hips.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.12, -0.1, 0);
    this.hips.add(this.rightLeg);

    const buildLeg = (group) => {
      // Full-length saree panel flaring to the ankle (swings with each stride)
      const panel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.62, 12), sareeBaseMat);
      panel.position.y = -0.4;
      panel.castShadow = true;
      group.add(panel);

      // Crimson hem border with gold zari line and woven motif band
      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.197, 0.205, 0.1, 12), sareeBorderMat);
      hem.position.y = -0.67;
      group.add(hem);
      const zari = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.193, 0.025, 12), goldMat);
      zari.position.y = -0.605;
      group.add(zari);
      const motif = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.178, 0.04, 12), sareeAccentMat);
      motif.position.y = -0.5;
      group.add(motif);

      const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 8), skinMat);
      ankle.position.y = -0.74;
      group.add(ankle);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.22), sandalMat);
      foot.position.set(0, -0.77, -0.06);
      foot.castShadow = true;
      group.add(foot);
    };
    buildLeg(this.leftLeg);
    buildLeg(this.rightLeg);

    // --- TORSO & SAREE DRAPE ---
    this.torso = new THREE.Group();
    this.torso.position.y = 0.05;
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.56, 12), blouseMat);
    chest.position.y = 0.28;
    chest.castShadow = true;
    this.torso.add(chest);

    // Diagonal saree sash across chest (from right hip to left shoulder)
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.06), sareeBaseMat);
    sash.position.set(-0.03, 0.28, -0.205);
    sash.rotation.x = -0.06;
    sash.rotation.z = 0.38;
    sash.castShadow = true;
    this.torso.add(sash);

    const sashBorder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.07), sareeBorderMat);
    sashBorder.position.set(0.07, 0.28, -0.212);
    sashBorder.rotation.x = -0.06;
    sashBorder.rotation.z = 0.38;
    this.torso.add(sashBorder);

    // Pearl necklace
    const necklace = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.018, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.25 })
    );
    necklace.position.set(0, 0.52, 0.04);
    necklace.rotation.x = Math.PI * 0.44;
    this.torso.add(necklace);

    // --- ARTICULATED FLOWING PALLU (ANCHAL) ---
    // Falls from the left shoulder and streams behind her as she runs.
    const PALLU_SEGS = 6;
    let parentNode = this.torso;
    for (let i = 0; i < PALLU_SEGS; i++) {
      const node = new THREE.Group();
      if (i === 0) {
        node.position.set(-0.16, 0.56, 0.14);
      } else {
        node.position.set(0, 0, 0.24);
      }
      const width = 0.36 + i * 0.015;
      const isEnd = i >= PALLU_SEGS - 2;
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.025, 0.25),
        isEnd ? sareeBorderMat : sareeBaseMat
      );
      panel.position.set(0, -0.02, 0.12);
      panel.castShadow = true;
      node.add(panel);

      if (!isEnd) {
        // Crimson borders on both edges, gold zari line inside one
        for (const edge of [-1, 1]) {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.25), sareeBorderMat);
          trim.position.set(edge * (width / 2 - 0.025), -0.02, 0.12);
          node.add(trim);
        }
        const zari = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.032, 0.25), goldMat);
        zari.position.set(width / 2 - 0.06, -0.02, 0.12);
        node.add(zari);
      } else {
        // Woven gold band across the decorated pallu end
        const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.005, 0.03, 0.04), goldMat);
        band.position.set(0, -0.02, 0.12);
        node.add(band);
      }

      if (i === PALLU_SEGS - 1) {
        // Tassel fringe at the very end
        for (let k = 0; k < 7; k++) {
          const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.09), goldMat);
          tassel.position.set(-width / 2 + 0.03 + k * ((width - 0.06) / 6), -0.02, 0.29);
          node.add(tassel);
        }
      }

      parentNode.add(node);
      this.palluNodes.push(node);
      parentNode = node;
    }

    // --- ARMS ---
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.29, 0.50, 0);
    this.torso.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.29, 0.50, 0);
    this.torso.add(this.rightArm);

    const buildArm = (group, isLeft) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.20, 8), blouseMat);
      sleeve.position.y = -0.10;
      group.add(sleeve);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.34, 8), skinMat);
      forearm.position.y = -0.34;
      forearm.castShadow = true;
      group.add(forearm);

      // Gold bangle
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 6, 12), goldMat);
      bangle.position.y = -0.45;
      bangle.rotation.x = Math.PI / 2;
      group.add(bangle);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
      hand.position.y = -0.53;
      group.add(hand);

      if (isLeft) {
        // Draped saree edge over left shoulder
        const shoulderCloth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.22), sareeBorderMat);
        shoulderCloth.position.set(0.04, 0.03, 0.02);
        group.add(shoulderCloth);
      }
    };
    buildArm(this.leftArm, true);
    buildArm(this.rightArm, false);

    // --- HEAD, BUN (KHOPA) & SPECTACLES ---
    this.head = new THREE.Group();
    this.head.position.set(0, 0.64, 0);
    this.torso.add(this.head);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 8), skinMat);
    neck.position.y = -0.02;
    this.head.add(neck);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), skinMat);
    headMesh.position.y = 0.16;
    headMesh.castShadow = true;
    this.head.add(headMesh);

    // Hair cap (swept back)
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.222, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.position.set(0, 0.17, 0.02);
    hairCap.rotation.x = 0.28;
    this.head.add(hairCap);

    // Subtle silver streaks at temples
    const streakL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.12), silverHairMat);
    streakL.position.set(-0.19, 0.20, -0.01);
    this.head.add(streakL);
    const streakR = streakL.clone();
    streakR.position.x = 0.19;
    this.head.add(streakR);

    // Signature Hair Bun (Khopa) at the back
    this.hairBun = new THREE.Group();
    this.hairBun.position.set(0, 0.15, 0.23);
    const bunMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), hairMat);
    this.hairBun.add(bunMesh);
    const bunRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 12), silverHairMat);
    bunRing.position.z = -0.02;
    this.hairBun.add(bunRing);
    this.head.add(this.hairBun);

    // Ghomta: the saree's end drawn over the head, framing the face
    const ghomta = new THREE.Group();
    ghomta.position.set(0, 0.17, 0.03);
    ghomta.rotation.x = 0.62;
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      sareeBaseMat
    );
    hood.scale.set(1.02, 1.0, 1.18);
    hood.castShadow = true;
    ghomta.add(hood);
    const hoodBorder = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.014, 6, 24), sareeBorderMat);
    hoodBorder.rotation.x = Math.PI / 2;
    hoodBorder.scale.set(1.02, 1.18, 1.0);
    ghomta.add(hoodBorder);
    this.head.add(ghomta);
    this.hairBun.visible = false; // bun sits under the ghomta

    // Drape falling from the head down the back to the shoulders
    const backDrape = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.05), sareeBaseMat);
    backDrape.position.set(0, -0.02, 0.21);
    backDrape.rotation.x = 0.12;
    backDrape.castShadow = true;
    this.head.add(backDrape);

    // Nose & gentle smile (facing -Z)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 6), skinMat);
    nose.position.set(0, 0.14, -0.21);
    nose.rotation.x = -Math.PI / 2;
    this.head.add(nose);

    // Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
    leftEye.position.set(-0.072, 0.175, -0.192);
    this.head.add(leftEye);
    const rightEye = leftEye.clone();
    rightEye.position.x = 0.072;
    this.head.add(rightEye);

    // Iconic Dark-Rimmed Spectacles
    const glasses = new THREE.Group();
    glasses.position.set(0, 0.175, -0.215);

    const rimGeo = new THREE.TorusGeometry(0.052, 0.009, 8, 16);
    const leftRim = new THREE.Mesh(rimGeo, frameMat);
    leftRim.position.x = -0.072;
    glasses.add(leftRim);

    const rightRim = new THREE.Mesh(rimGeo, frameMat);
    rightRim.position.x = 0.072;
    glasses.add(rightRim);

    const lensGeo = new THREE.CircleGeometry(0.048, 14);
    const leftLens = new THREE.Mesh(lensGeo, lensMat);
    leftLens.position.set(-0.072, 0, -0.002);
    leftLens.rotation.y = Math.PI;
    glasses.add(leftLens);

    const rightLens = leftLens.clone();
    rightLens.position.x = 0.072;
    glasses.add(rightLens);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.012), frameMat);
    glasses.add(bridge);

    // Temple arms of glasses
    const templeGeo = new THREE.BoxGeometry(0.012, 0.012, 0.17);
    const templeL = new THREE.Mesh(templeGeo, frameMat);
    templeL.position.set(-0.125, 0, 0.085);
    glasses.add(templeL);
    const templeR = templeL.clone();
    templeR.position.x = 0.125;
    glasses.add(templeR);

    this.head.add(glasses);

    // Gold earrings
    const earGeo = new THREE.SphereGeometry(0.022, 8, 8);
    const earL = new THREE.Mesh(earGeo, goldMat);
    earL.position.set(-0.21, 0.12, 0);
    this.head.add(earL);
    const earR = earL.clone();
    earR.position.x = 0.21;
    this.head.add(earR);
  }

  _buildAuraEffects() {
    // Shield Bubble (green-gold protective aura)
    const shieldGeo = new THREE.SphereGeometry(0.98, 20, 16);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.22,
      wireframe: true
    });
    this.shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldBubble.position.y = 0.95;
    this.shieldBubble.visible = false;
    this.root.add(this.shieldBubble);

    // Magnet Ring around waist
    const magGeo = new THREE.TorusGeometry(0.68, 0.035, 8, 24);
    const magMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.78
    });
    this.magnetRing = new THREE.Mesh(magGeo, magMat);
    this.magnetRing.position.y = 0.85;
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.visible = false;
    this.root.add(this.magnetRing);
  }

  /**
   * Update animations for every frame.
   * Returns true on footstep strike moments so Game can trigger dust & footstep audio.
   */
  update(dt, state) {
    const {
      mode,       // 'idle' | 'run' | 'jump' | 'slide' | 'stumble' | 'gameover'
      speed,
      laneLean,   // -1..1 lateral lean
      hasShield,
      hasMagnet,
      isBoosting
    } = state;

    let footstepEvent = false;

    // Aura visuals
    this.shieldBubble.visible = !!hasShield;
    if (hasShield) {
      this.shieldBubble.rotation.y += dt * 1.8;
      this.shieldBubble.rotation.x += dt * 0.9;
    }
    this.magnetRing.visible = !!hasMagnet;
    if (hasMagnet) {
      this.magnetRing.rotation.z += dt * 4.5;
      const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.08;
      this.magnetRing.scale.set(pulse, pulse, 1);
    }

    // Reset default pose smoothly
    const lerpSpeed = Math.min(1, dt * 14);

    if (mode === 'idle') {
      this.idlePhase += dt * 2.4;
      this.bodyPivot.position.y = Math.sin(this.idlePhase) * 0.025;
      this.bodyPivot.rotation.set(0, 0, 0);
      this.hips.position.y = 0.88;
      this.torso.rotation.set(0.03, Math.sin(this.idlePhase * 0.5) * 0.1, 0);
      this.head.rotation.set(0, Math.sin(this.idlePhase * 0.7) * 0.22, 0);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, lerpSpeed);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, lerpSpeed);
      this.leftArm.rotation.set(0.06, 0, 0.14);
      this.rightArm.rotation.set(-0.06, 0, -0.14);
      this._animatePallu(dt, 2.2, 0.15);
      return false;
    }

    if (mode === 'gameover') {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, -0.32, lerpSpeed);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, -0.45, lerpSpeed);
      this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.2, lerpSpeed);
      this.leftArm.rotation.set(-2.1, 0, 0.4);
      this.rightArm.rotation.set(-2.1, 0, -0.4);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.9, lerpSpeed);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, -0.7, lerpSpeed);
      this._animatePallu(dt, 1.5, 0.1);
      return false;
    }

    if (mode === 'slide') {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, -0.42, dt * 18);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, -0.82, dt * 16);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, -laneLean * 0.25, lerpSpeed);
      this.torso.rotation.x = 0.15;
      this.head.rotation.set(0.55, 0, 0); // Looking forward while leaning back
      this.leftLeg.rotation.x = -0.55;
      this.rightLeg.rotation.x = -0.15;
      this.leftArm.rotation.set(-0.7, 0, 0.65);
      this.rightArm.rotation.set(-0.7, 0, -0.65);
      this._animatePallu(dt, 18, 0.42);
      return false;
    }

    if (mode === 'jump') {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, 0.05, lerpSpeed);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0.12, lerpSpeed);
      this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, -laneLean * 0.22, lerpSpeed);
      this.torso.rotation.x = 0.18;
      this.head.rotation.set(-0.1, 0, 0);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, -0.75, lerpSpeed);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0.52, lerpSpeed);
      this.leftArm.rotation.set(-1.35, 0, 0.35);
      this.rightArm.rotation.set(-1.1, 0, -0.35);
      this._animatePallu(dt, 16, 0.5);
      return false;
    }

    // Running (and stumble wobble)
    const prevCycle = Math.floor(this.runPhase / Math.PI);
    const freq = (isBoosting ? 18 : 11.5) * Math.max(0.85, speed / 20);
    this.runPhase += dt * freq;
    const currCycle = Math.floor(this.runPhase / Math.PI);
    if (currCycle !== prevCycle) {
      footstepEvent = true;
    }

    const s = Math.sin(this.runPhase);
    const c = Math.cos(this.runPhase);

    this.bodyPivot.position.y = Math.abs(c) * 0.11;
    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, isBoosting ? 0.26 : 0.14, lerpSpeed);
    const stumbleTilt = mode === 'stumble' ? Math.sin(this.runPhase * 2.2) * 0.28 : 0;
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(
      this.bodyPivot.rotation.z,
      -laneLean * 0.28 + stumbleTilt,
      lerpSpeed
    );

    this.torso.rotation.x = 0.12;
    this.torso.rotation.y = s * 0.12;
    this.head.rotation.set(-0.08, -s * 0.07, 0);
    this.hairBun.position.y = 0.15 + Math.abs(c) * 0.025;

    // Legs stride
    this.leftLeg.rotation.x = s * 0.85;
    this.rightLeg.rotation.x = -s * 0.85;

    // Arms pump opposite to legs
    this.leftArm.rotation.set(-s * 0.95 - 0.15, 0, 0.18);
    this.rightArm.rotation.set(s * 0.95 - 0.15, 0, -0.18);

    this._animatePallu(dt, freq * 1.15, 0.32);
    return footstepEvent;
  }

  _animatePallu(dt, waveFreq, amplitude) {
    const t = performance.now() * 0.001 * waveFreq;
    this.palluNodes.forEach((node, i) => {
      node.rotation.x = 0.16 + Math.sin(t - i * 0.95) * amplitude * (0.45 + i * 0.14);
      node.rotation.y = Math.cos(t * 0.7 - i * 0.8) * amplitude * 0.4;
    });
  }
}

/**
 * Creates 2 stylized Border Patrol Chasers that pursue behind the runner.
 */
export function createChaserPair() {
  const group = new THREE.Group();

  const buildGuard = (xOffset, uniformColor) => {
    const guard = new THREE.Group();
    guard.position.set(xOffset, 0, 0);

    const uniformMat = new THREE.MeshStandardMaterial({ color: uniformColor, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b59, roughness: 0.7 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.72, 10), uniformMat);
    body.position.y = 1.02;
    body.castShadow = true;
    guard.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skinMat);
    head.position.y = 1.56;
    guard.add(head);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.1, 12), capMat);
    cap.position.y = 1.7;
    guard.add(cap);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.14), capMat);
    visor.position.set(0, 1.66, -0.16);
    guard.add(visor);

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 8), bootMat);
    legL.position.set(-0.11, 0.35, 0);
    guard.add(legL);

    const legR = legL.clone();
    legR.position.x = 0.11;
    guard.add(legR);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.5, 8), uniformMat);
    armL.position.set(-0.3, 1.08, -0.15);
    armL.rotation.x = -0.8;
    guard.add(armL);

    const armR = armL.clone();
    armR.position.x = 0.3;
    guard.add(armR);

    // Flashlight beam cone on right hand
    const torch = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.2, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    torch.position.set(0.3, 1.18, -0.85);
    torch.rotation.x = Math.PI / 2;
    guard.add(torch);

    guard.userData = { legL, legR, armL, armR };
    return guard;
  };

  const g1 = buildGuard(-0.65, 0x365314); // Olive border guard uniform
  const g2 = buildGuard(0.65, 0x3f6212);
  group.add(g1, g2);

  group.userData.update = (time) => {
    [g1, g2].forEach((g, idx) => {
      const p = time * 13 + idx * 1.6;
      const s = Math.sin(p);
      g.userData.legL.rotation.x = s * 0.85;
      g.userData.legR.rotation.x = -s * 0.85;
      g.userData.armL.rotation.x = -0.7 - s * 0.5;
      g.userData.armR.rotation.x = -0.7 + s * 0.5;
      g.position.y = Math.abs(Math.cos(p)) * 0.1;
    });
  };

  return group;
}
