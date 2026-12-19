import * as THREE from 'three';

/**
 * Zero-dependency procedural textures via CanvasTexture so the MIT AOE
 * twilight campus has crisp signage and tactile ground/facade grain
 * with zero external asset fetches.
 */

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createGroundTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(42);

  ctx.fillStyle = '#182130';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 34;
    const alpha = 0.04 + rand() * 0.05;
    ctx.fillStyle = rand() > 0.5 ? `rgba(38, 60, 72, ${alpha})` : `rgba(14, 21, 35, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createLawnTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(909);

  // Subtle mowed-stripe twilight grass for Takshashila Lawn
  ctx.fillStyle = '#1f4238';
  ctx.fillRect(0, 0, size, size);

  const stripeW = 64;
  for (let x = 0; x < size; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? 'rgba(54, 108, 86, 0.24)' : 'rgba(16, 38, 34, 0.22)';
    ctx.fillRect(x, 0, stripeW, size);
  }

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(84, 152, 118, 0.14)' : 'rgba(14, 34, 30, 0.18)';
    ctx.fillRect(x, y, 2, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createPathTexture(maxAnisotropy = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(108);

  ctx.fillStyle = '#2d3142';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(15, 18, 30, 0.38)';
  ctx.lineWidth = 2;
  const step = 32;
  for (let y = 0; y < size; y += step) {
    const offset = (y / step) % 2 === 0 ? 0 : step / 2;
    for (let x = -step; x < size + step; x += step) {
      const shade = 42 + Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 16})`;
      ctx.fillRect(x + offset + 1, y + 1, step - 2, step - 2);
      ctx.strokeRect(x + offset, y, step, step);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 6);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createPlasterTexture(baseHex = '#484d68', maxAnisotropy = 4, seed = 7) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, size, 1.5);
  }

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,248,240,0.022)' : 'rgba(10,12,24,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

function makeBrassSign(title, subtitle, { width = 1024, height = 224, titleSize = 86, subSize = 24 } = {}, maxAnisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#191e34');
  grad.addColorStop(1, '#101325');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#d49d56';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  ctx.fillStyle = '#e0ac68';
  [
    [28, 28],
    [width - 28, 28],
    [28, height - 28],
    [width - 28, height - 28],
  ].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#f8e9cb';
  ctx.font = `700 ${titleSize}px "Bricolage Grotesque", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? height / 2 - 14 : height / 2);

  if (subtitle) {
    ctx.fillStyle = '#cfa978';
    ctx.font = `500 ${subSize}px "JetBrains Mono", monospace`;
    ctx.fillText(subtitle, width / 2, height / 2 + 52);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createGate1SignTexture(maxAnisotropy = 4) {
  return makeBrassSign(
    'MIT AOE · BUGVERSITY',
    'GATE 1 · ALANDI ROAD, PUNE',
    { width: 1024, height: 224, titleSize: 78, subSize: 24 },
    maxAnisotropy,
  );
}

export function createGate2SignTexture(maxAnisotropy = 4) {
  return makeBrassSign(
    'GATE 2',
    'ALANDI SIDE ENTRY',
    { width: 640, height: 180, titleSize: 70, subSize: 22 },
    maxAnisotropy,
  );
}

export function createLawnPlaqueTexture(maxAnisotropy = 4) {
  return makeBrassSign(
    'TAKSHASHILA',
    'CENTRAL LAWN',
    { width: 640, height: 180, titleSize: 64, subSize: 24 },
    maxAnisotropy,
  );
}

export function createCanteenSignTexture(maxAnisotropy = 4) {
  return makeBrassSign(
    'CANTEEN',
    'CHAI · POHA · SEAT HUNT',
    { width: 640, height: 180, titleSize: 66, subSize: 22 },
    maxAnisotropy,
  );
}

export function createClockTexture(maxAnisotropy = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#1b2036';
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#a6aec7';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const inner = i % 3 === 0 ? 82 : 92;
    const outer = 104;
    ctx.strokeStyle = i % 3 === 0 ? '#e6d8be' : '#7f87a3';
    ctx.lineWidth = i % 3 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
  }

  // Stuck at 8:59 AM (classic 9:00 lecture scramble)
  ctx.strokeStyle = '#f3e5c8';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 50, cy - 2);
  ctx.stroke();

  ctx.strokeStyle = '#e39b4f';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 12, cy - 76);
  ctx.stroke();

  ctx.fillStyle = '#e39b4f';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createCanteenTileTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(515);

  ctx.fillStyle = '#252938';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const alt = (row + col) % 2 === 0;
      ctx.fillStyle = alt ? '#2e3446' : '#252a3a';
      ctx.fillRect(col * step + 2, row * step + 2, step - 4, step - 4);
      // Terrazzo speckles
      for (let s = 0; s < 18; s++) {
        const sx = col * step + 6 + rand() * (step - 12);
        const sy = row * step + 6 + rand() * (step - 12);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(245, 224, 185, 0.08)' : 'rgba(12, 16, 28, 0.18)';
        ctx.fillRect(sx, sy, 3 + rand() * 3, 2 + rand() * 3);
      }
    }
  }

  ctx.strokeStyle = 'rgba(10, 14, 24, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 6);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createWoodTableTexture(maxAnisotropy = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(773);

  ctx.fillStyle = '#6c4932';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const shade = Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${108 + shade}, ${72 + Math.floor(shade * 0.7)}, ${48 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, y, size, 2 + rand() * 2);
  }
  ctx.strokeStyle = 'rgba(42, 24, 14, 0.25)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createCanteenMenuTexture(maxAnisotropy = 4) {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#14192a';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#d49d56';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.fillStyle = '#f5c062';
  ctx.font = '700 44px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MIT AOE CANTEEN · LUNCH RUSH', w / 2, 74);

  const items = [
    ['POHA (9 AM ONLY)', '₹20'],
    ['VADAPAV', '₹15'],
    ['CUTTING CHAI', '₹12'],
    ['MISAL PAV', '₹45'],
    ['MAGGI (EXTRA WAIT)', '₹35'],
    ['EMPTY CHAIR', 'PRICELESS'],
  ];

  ctx.textAlign = 'left';
  ctx.font = '500 28px "JetBrains Mono", monospace';
  items.forEach(([label, price], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = col === 0 ? 72 : 548;
    const y = 148 + row * 72;
    ctx.fillStyle = idx === 5 ? '#ffd980' : '#e4e8f5';
    ctx.fillText(label, x, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 5 ? '#34d399' : '#f5b656';
    ctx.fillText(price, x + 404, y);
    ctx.textAlign = 'left';
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createRoadTexture(maxAnisotropy = 4) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom(331);

  ctx.fillStyle = '#202430';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Edge shoulder lines
  ctx.fillStyle = '#cfd5e2';
  ctx.fillRect(0, 12, w, 6);
  ctx.fillRect(0, h - 18, w, 6);

  // Dashed center divider
  ctx.fillStyle = '#f5c062';
  for (let x = 20; x < w; x += 96) {
    ctx.fillRect(x, h / 2 - 4, 52, 8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 1);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}

export function createBusSignTexture(maxAnisotropy = 4) {
  const w = 512;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#12151f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d49d56';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#ffb84d';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALANDI -> MIT AOE · FULL', w / 2, h / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  return texture;
}


