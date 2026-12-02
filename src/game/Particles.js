import * as THREE from 'three';

/**
 * Lightweight pooled 3D particle system for footstep dust, coin sparkles,
 * slide clouds, and shield/stumble bursts.
 */
export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  }

  emit(pos, count, options = {}) {
    const {
      color = 0xd6c2a5,
      speed = 2.5,
      upSpeed = 2.0,
      life = 0.45,
      scale = 1.0,
      gravity = 7.0
    } = options;

    for (let i = 0; i < count; i++) {
      if (this.particles.length > 140) break;

      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.7 + Math.random() * 0.6));
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);

      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          upSpeed * (0.5 + Math.random() * 0.7),
          Math.sin(angle) * spd
        ),
        life,
        maxLife: life,
        gravity
      });
    }
  }

  emitDust(pos, count = 3) {
    this.emit(pos, count, {
      color: 0xc2a887,
      speed: 1.8,
      upSpeed: 1.5,
      life: 0.35,
      scale: 0.9,
      gravity: 3.0
    });
  }

  emitSparkle(pos) {
    this.emit(pos, 7, {
      color: 0xffd166,
      speed: 3.4,
      upSpeed: 3.2,
      life: 0.4,
      scale: 0.8,
      gravity: 5.5
    });
  }

  emitImpact(pos, color = 0xef4444) {
    this.emit(pos, 14, {
      color,
      speed: 4.8,
      upSpeed: 4.0,
      life: 0.55,
      scale: 1.25,
      gravity: 9.0
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 5;
      p.mesh.rotation.y += dt * 4;
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = ratio * 0.9;
      p.mesh.scale.setScalar(Math.max(0.05, ratio * 0.9));
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles.length = 0;
  }
}
