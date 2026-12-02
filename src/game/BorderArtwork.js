import * as THREE from 'three';

/**
 * Generates a seamless 360-degree panoramic Bangladesh-India border horizon texture
 * and blends/provides textures for road, dirt, grass, and border signs.
 */
export function createBorderPanoramaTexture() {
  const width = 2048;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // 1. Dusk / Golden-hour Bengal Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  skyGrad.addColorStop(0.0, '#0b192c');
  skyGrad.addColorStop(0.32, '#1c3b57');
  skyGrad.addColorStop(0.62, '#9c4a3b');
  skyGrad.addColorStop(0.84, '#e58e49');
  skyGrad.addColorStop(1.0, '#f4c77b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft sunset glow on the northern horizon
  const sunGlow = ctx.createRadialGradient(width * 0.5, height * 0.58, 12, width * 0.5, height * 0.58, 280);
  sunGlow.addColorStop(0, 'rgba(255, 236, 170, 0.92)');
  sunGlow.addColorStop(0.35, 'rgba(255, 166, 77, 0.45)');
  sunGlow.addColorStop(1, 'rgba(255, 166, 77, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle stars in upper sky
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 120; i++) {
    const sx = (i * 197) % width;
    const sy = (i * 73) % (height * 0.36);
    const r = (i % 3 === 0) ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Distant rolling hills / misty treeline (periodic so 0 == width)
  const horizonY = height * 0.66;
  ctx.fillStyle = '#1d323a';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 16) {
    const t = (x / width) * Math.PI * 2;
    const hill = Math.sin(t * 3) * 18 + Math.sin(t * 7 + 1.2) * 9 + Math.cos(t * 13) * 5;
    ctx.lineTo(x, horizonY - 18 + hill);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // 3. Bengal Paddy Fields & Ground Strip
  const groundGrad = ctx.createLinearGradient(0, horizonY - 10, 0, height);
  groundGrad.addColorStop(0, '#223d32');
  groundGrad.addColorStop(0.4, '#183024');
  groundGrad.addColorStop(1, '#0e1d16');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // 4. Palm & Banyan Tree Silhouettes
  for (let i = 0; i < 34; i++) {
    const px = ((i + 0.3) / 34) * width;
    const py = horizonY + 8;
    const h = 34 + (i % 5) * 9;
    // Trunk
    ctx.strokeStyle = '#102022';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + ((i % 2 === 0) ? 6 : -6), py - h * 0.5, px + ((i % 2 === 0) ? 3 : -3), py - h);
    ctx.stroke();
    // Palm fronds
    const topX = px + ((i % 2 === 0) ? 3 : -3);
    const topY = py - h;
    ctx.lineWidth = 2;
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        topX + Math.cos(ang) * 10,
        topY + Math.sin(ang) * 6 - 4,
        topX + Math.cos(ang) * 17,
        topY + Math.sin(ang) * 10 + 4
      );
      ctx.stroke();
    }
  }

  // 5. Continuous Distant Border Barbed-Wire Fence & Watchtowers
  const fenceTop = horizonY - 14;
  const fenceBottom = horizonY + 22;

  // Watchtowers with searchlight beams every 512px
  for (let tx = 180; tx < width; tx += 512) {
    // Searchlight cone
    const beamGrad = ctx.createLinearGradient(tx, fenceTop - 52, tx + 110, fenceBottom + 30);
    beamGrad.addColorStop(0, 'rgba(255, 240, 170, 0.35)');
    beamGrad.addColorStop(1, 'rgba(255, 240, 170, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(tx, fenceTop - 50);
    ctx.lineTo(tx + 130, fenceBottom + 45);
    ctx.lineTo(tx + 40, fenceBottom + 45);
    ctx.closePath();
    ctx.fill();

    // Tower structure
    ctx.strokeStyle = '#0c161e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tx - 12, fenceBottom + 10);
    ctx.lineTo(tx - 6, fenceTop - 44);
    ctx.moveTo(tx + 12, fenceBottom + 10);
    ctx.lineTo(tx + 6, fenceTop - 44);
    ctx.stroke();

    // Cabin
    ctx.fillStyle = '#0c161e';
    ctx.fillRect(tx - 12, fenceTop - 56, 24, 14);
    // Warm spotlight bulb
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.arc(tx + 4, fenceTop - 49, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fence posts & barbed wire strands
  ctx.strokeStyle = 'rgba(18, 28, 36, 0.85)';
  ctx.lineWidth = 1.6;
  for (let fx = 0; fx < width; fx += 32) {
    ctx.beginPath();
    ctx.moveTo(fx, fenceBottom);
    ctx.lineTo(fx, fenceTop);
    ctx.lineTo(fx + 5, fenceTop - 6);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(220, 230, 240, 0.32)';
  for (let w = 0; w < 4; w++) {
    const wy = fenceTop + w * 9;
    ctx.beginPath();
    ctx.moveTo(0, wy);
    ctx.lineTo(width, wy);
    ctx.stroke();
  }

  // Horizon mist strip
  const mist = ctx.createLinearGradient(0, horizonY - 22, 0, horizonY + 34);
  mist.addColorStop(0, 'rgba(244, 199, 123, 0)');
  mist.addColorStop(0.5, 'rgba(244, 199, 123, 0.22)');
  mist.addColorStop(1, 'rgba(24, 48, 36, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 22, width, 56);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Creates a procedural dirt/asphalt border road texture with subtle tire tracks & pebbles.
 */
export function createRoadTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm compacted border dirt-asphalt base
  ctx.fillStyle = '#5c4b3b';
  ctx.fillRect(0, 0, size, size);

  // Darker worn tire/foot tracks in the 3 lanes
  const laneXs = [size * 0.2, size * 0.5, size * 0.8];
  laneXs.forEach((lx) => {
    const g = ctx.createLinearGradient(lx - 45, 0, lx + 45, 0);
    g.addColorStop(0, 'rgba(55, 42, 32, 0)');
    g.addColorStop(0.5, 'rgba(48, 36, 26, 0.55)');
    g.addColorStop(1, 'rgba(55, 42, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 45, 0, 90, size);
  });

  // Subtle dashed yellow center guide markings
  ctx.fillStyle = 'rgba(235, 195, 95, 0.45)';
  for (let y = 16; y < size; y += 96) {
    ctx.fillRect(size * 0.34, y, 5, 46);
    ctx.fillRect(size * 0.66, y, 5, 46);
  }

  // Pebbles & grain
  for (let i = 0; i < 1200; i++) {
    const px = (i * 173) % size;
    const py = (i * 311) % size;
    const r = 1 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,230,0.08)' : 'rgba(25,18,12,0.14)';
    ctx.fillRect(px, py, r, r);
  }

  // Border curb edges
  ctx.fillStyle = '#8b7765';
  ctx.fillRect(0, 0, 18, size);
  ctx.fillRect(size - 18, 0, 18, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a wooden/bamboo border bridge plank texture.
 */
export function createBridgeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#6f4e37';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#7a563d' : '#654530';
    ctx.fillRect(0, y + 2, size, 28);
    ctx.fillStyle = '#3c2719';
    ctx.fillRect(0, y, size, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a crisp BD / IND border milestone sign texture.
 */
export function createBorderSignTexture(text = 'BORDER') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, 256, 32);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 96, 256, 32);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
