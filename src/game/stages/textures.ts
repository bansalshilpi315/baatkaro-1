import * as THREE from 'three';

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPlasterWallTexture(baseHex: string, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle weathered Indian plaster & horizontal masonry lines
  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 8, 4);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.09)';
  ctx.fillRect(0, 212, 256, 44); // subtle street-level weathering band
  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createClassroomFloorTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cfc4b2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle checkerboard warm terrazzo variation for crisp depth & figure contrast
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#d5cbb9' : '#c6baa6';
      ctx.fillRect(col * 64, row * 64, 64, 64);
    }
  }

  // Mosaic classroom terrazzo seams
  ctx.strokeStyle = 'rgba(87, 83, 78, 0.36)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  for (let i = 0; i < 950; i++) {
    const x = (i * 89) % 512;
    const y = (i * 151) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(180,83,9,0.16)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, y, 3, 3);
  }
  return finalizeCanvasTexture(c, 6, 3, anisotropy);
}

export function createClassroomCenterEmblemTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Soft dark sage/slate floor pad so bright uniforms & shoes pop cleanly
  ctx.fillStyle = 'rgba(20, 67, 42, 0.24)';
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.fill();

  // Crisp double chalk/brass border rings
  ctx.strokeStyle = 'rgba(15, 118, 110, 0.65)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 222, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 251, 235, 0.72)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, 194, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Protractor / compass geometry crosshairs
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.52)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.lineTo(cx + Math.cos(a) * 184, cy + Math.sin(a) * 184);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 251, 235, 0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(20, 67, 42, 0.36)';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createMohallaRoadTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Richer weathered warm-charcoal asphalt for crisp fighter-vs-floor contrast
  ctx.fillStyle = '#3a3431';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle longitudinal tire-wear tracks
  ctx.fillStyle = 'rgba(24, 20, 18, 0.22)';
  ctx.fillRect(0, 148, 512, 48);
  ctx.fillRect(0, 322, 512, 48);

  for (let i = 0; i < 2000; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,220,0.065)' : 'rgba(12,10,9,0.18)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Subtle asphalt crack accent
  ctx.strokeStyle = 'rgba(15, 13, 12, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 118);
  ctx.lineTo(132, 134);
  ctx.lineTo(186, 126);
  ctx.stroke();

  // Crisp double-edged yellow street lane dashes
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let x = 18; x < 512; x += 96) {
    ctx.fillRect(x, 246, 60, 18);
  }
  ctx.fillStyle = '#FACC15';
  for (let x = 20; x < 512; x += 96) {
    ctx.fillRect(x, 248, 56, 14);
  }

  // Sidewalk terracotta curb strips with crisp alternating blocks
  ctx.fillStyle = '#9A3412';
  ctx.fillRect(0, 0, 512, 44);
  ctx.fillRect(0, 470, 512, 42);
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(x, 40, 32, 14);
    ctx.fillRect(x, 458, 32, 14);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(x + 32, 40, 32, 14);
    ctx.fillRect(x + 32, 458, 32, 14);
  }

  return finalizeCanvasTexture(c, 6, 2, anisotropy);
}

export function createMohallaRangoliTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Outer warm chalk & saffron ground ring for crisp chowk readability
  ctx.fillStyle = 'rgba(254, 243, 199, 0.2)';
  ctx.beginPath();
  ctx.arc(cx, cy, 242, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FEFCE8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  // Outer ring of marigold & vermilion lotus petals
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#DC2626';
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.quadraticCurveTo(26, -184, 0, -220);
    ctx.quadraticCurveTo(-26, -184, 0, -142);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Deep maroon backing ring so center pops against dark asphalt
  ctx.fillStyle = '#7F1D1D';
  ctx.beginPath();
  ctx.arc(cx, cy, 146, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, 142, 0, Math.PI * 2);
  ctx.stroke();

  // Inner teal/emerald festive petals
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#FACC15' : '#0D9488';
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(24, -100, 0, -132);
    ctx.quadraticCurveTo(-24, -100, 0, -56);
    ctx.fill();
    ctx.restore();
  }

  // White rangoli dot ring
  ctx.fillStyle = '#FEFCE8';
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 164, cy + Math.sin(a) * 164, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright marigold-saffron center medallion
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createChaiSignTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#B91C1C';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHARMA CHAI TAPRI', 256, 72);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CUTTING CHAI · BUN MASKA · ₹10', 256, 122);

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createBuffetBannerTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#991B1B';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#FEF08A';
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHAHI PANEER BUFFET', 256, 56);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('UNLIMITED GULAB JAMUN · NO PUSHING!', 256, 98);

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createBlackboardTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#14432a';
  ctx.fillRect(0, 0, 1024, 512);

  const grad = ctx.createRadialGradient(512, 256, 40, 512, 256, 480);
  grad.addColorStop(0, 'rgba(255,255,255,0.09)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('SUPER-3000 COACHING CENTRE', 44, 72);

  ctx.fillStyle = '#FDE047';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('1) (a + b)² = a² + b² + 2ab  [V.V. IMP!]', 48, 152);
  ctx.fillText('2) F = m × DHISHUM', 48, 218);
  ctx.fillText('3) HOMEWORK = 500 QUESTIONS BY 6 AM', 48, 284);

  ctx.fillStyle = '#FCA5A5';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('NO TALKING! SHARMA JI KA BETA TOPPED AGAIN!', 48, 378);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(760, 320);
  ctx.lineTo(940, 320);
  ctx.lineTo(850, 150);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '26px monospace';
  ctx.fillText('θ = 90°', 805, 295);

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createExamPosterTexture(title: string, accent: string, anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 360;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FEFCE8';
  ctx.fillRect(0, 0, 256, 360);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 84);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 52);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 20px monospace';
  const rows = ['MON: MATHS', 'TUE: PHYSICS', 'WED: TEST', 'THU: RE-TEST', 'FRI: PTM!', 'SAT: EXTRA'];
  rows.forEach((row, idx) => {
    ctx.fillText(row, 128, 128 + idx * 36);
  });

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 352);

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export interface DynamicNewsScreen {
  texture: THREE.CanvasTexture;
  update: (elapsed: number, excitement: number) => void;
}

export function createDynamicNewsScreen(anisotropy = 4): DynamicNewsScreen {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const drawStaticTop = () => {
    const bg = ctx.createLinearGradient(0, 0, 1024, 512);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.5, '#1e1b4b');
    bg.addColorStop(1, '#450a0a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 2;
    for (let x = 0; x < 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(60, 74, 904, 134);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(60, 208, 904, 58);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 80px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BREAKING BAKWAS', 512, 168);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('OG SHERU: STREET BRAWL · 9 PM LIVE', 512, 249);
  };

  drawStaticTop();
  const texture = finalizeCanvasTexture(c, 1, 1, anisotropy);
  let lastDraw = -1;

  return {
    texture,
    update(elapsed: number, excitement: number) {
      // Update equalizer bars at ~12 Hz so it looks lively with minimal CPU cost
      if (elapsed - lastDraw < 0.085) return;
      lastDraw = elapsed;

      ctx.fillStyle = '#111632';
      ctx.fillRect(90, 300, 844, 180);

      const boost = 1 + Math.min(0.65, excitement * 0.55);
      for (let i = 0; i < 12; i++) {
        const wave = (Math.sin(elapsed * 5.2 + i * 0.85) * 0.5 + 0.5) * 110 * boost;
        const h = Math.min(165, Math.max(22, 28 + wave));
        ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#F43F5E';
        ctx.fillRect(110 + i * 68, 470 - h, 44, h);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(110 + i * 68, 462 - h, 44, 8);
      }
      texture.needsUpdate = true;
    },
  };
}

export function createStudioFloorTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  // Deep navy broadcast disc with subtle radial glow
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 250);
  grad.addColorStop(0, '#172554');
  grad.addColorStop(0.58, '#0c162d');
  grad.addColorStop(1, '#060a14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric broadcast studio grid ticks
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 196, cy + Math.sin(a) * 196);
    ctx.lineTo(cx + Math.cos(a) * 232, cy + Math.sin(a) * 232);
    ctx.stroke();
  }

  // Outer electric cyan broadcast ring
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 214, 0, Math.PI * 2);
  ctx.stroke();

  // Segmented arc highlight accents
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy, 186, a, a + 0.72);
    ctx.stroke();
  }

  // Bold crimson debate arena ring
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 142, 0, Math.PI * 2);
  ctx.stroke();

  // Dashed golden inner ring
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
  ctx.lineWidth = 5;
  ctx.setLineDash([22, 14]);
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp center broadcast reticle crosshair
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 56, cy);
  ctx.lineTo(cx + 56, cy);
  ctx.moveTo(cx, cy - 56);
  ctx.lineTo(cx, cy + 56);
  ctx.stroke();

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createShaadiCarpetTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#8b1518';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 18;
  ctx.strokeRect(18, 18, 476, 476);

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
  ctx.lineWidth = 4;
  for (let y = 64; y < 480; y += 96) {
    for (let x = 64; x < 480; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, y - 24);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x, y + 24);
      ctx.lineTo(x - 24, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  return finalizeCanvasTexture(c, 6, 2, anisotropy);
}

export function createShaadiMandalaTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Deep velvet backing disc for sharp carpet contrast
  ctx.fillStyle = 'rgba(69, 10, 10, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, Math.PI * 2);
  ctx.fill();

  // Outer marigold-gold halo border
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 228, 0, Math.PI * 2);
  ctx.stroke();

  // Outer ring of 16 royal marigold & saffron petals
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#EA580C';
    ctx.beginPath();
    ctx.moveTo(0, -138);
    ctx.quadraticCurveTo(30, -182, 0, -218);
    ctx.quadraticCurveTo(-30, -182, 0, -138);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Pearl-ivory dot ring
  ctx.fillStyle = '#FEF9C3';
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner magenta & gold lotus ring
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#DB2777';
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.quadraticCurveTo(24, -96, 0, -128);
    ctx.quadraticCurveTo(-24, -96, 0, -54);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createRailwayPlatformTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#6b7788';
  ctx.fillRect(0, 0, 512, 512);

  // Alternating warm concrete tile shade for crisp depth perception
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#738092' : '#5f6c7d';
      ctx.fillRect(col * 64, row * 64, 64, 64);
    }
  }

  for (let i = 0; i < 900; i++) {
    const x = (i * 67) % 512;
    const y = (i * 123) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect(x, y, 4, 4);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Bold yellow tactile safety edge with black hazard bars along track side
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 12, 512, 54);
  ctx.fillStyle = '#0F172A';
  for (let x = 0; x < 512; x += 48) {
    ctx.fillRect(x, 12, 18, 18);
  }
  // Tactile bump dot row
  ctx.fillStyle = '#CA8A04';
  for (let x = 14; x < 512; x += 28) {
    ctx.fillRect(x, 38, 12, 12);
  }
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 64, 512, 6);

  return finalizeCanvasTexture(c, 6, 1, anisotropy);
}

export function createAssemblyCompassTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Crisp slate-navy courtyard medallion backing
  ctx.fillStyle = 'rgba(15, 41, 74, 0.28)';
  ctx.beginPath();
  ctx.arc(cx, cy, 228, 0, Math.PI * 2);
  ctx.fill();

  // Outer terracotta + cream double ring
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 222, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 200, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point geometric school compass star
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? '#0F294A' : '#FACC15';
    ctx.beginPath();
    ctx.moveTo(0, -188);
    ctx.lineTo(i % 2 === 0 ? 28 : 20, -48);
    ctx.lineTo(0, -34);
    ctx.lineTo(i % 2 === 0 ? -28 : -20, -48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#0F294A';
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createSkyBackdropTexture(
  topHex: string,
  midHex: string,
  bottomHex: string,
  glowHex?: string,
  anisotropy = 4,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, midHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  if (glowHex) {
    const sunGrad = ctx.createRadialGradient(128, 188, 6, 128, 188, 118);
    sunGrad.addColorStop(0, glowHex);
    sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 256, 256);
  }

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createStationBoardTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, 1024, 44);
  ctx.fillRect(0, 212, 1024, 44);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 246);

  ctx.fillStyle = '#0F172A';
  ctx.font = '900 76px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BAKWAS JUNCTION', 512, 134);

  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('PLATFORM NO. 9  ·  CHAI-SAMOSA EXPRESS', 512, 188);

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createCrowdSignTexture(
  text: string,
  bgHex: string,
  borderHex: string,
  textHex: string,
  anisotropy = 4,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle cardboard grain / highlight lines
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, 256, 46);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 244, 116);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const words = text.split(' ');
  if (words.length >= 2 && text.length > 9) {
    ctx.font = '900 38px sans-serif';
    ctx.fillText(words[0], 128, 46);
    ctx.fillText(words.slice(1).join(' '), 128, 88);
  } else {
    ctx.font = '900 40px sans-serif';
    ctx.fillText(text, 128, 66);
  }

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

export function createDjBannerTexture(anisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 140;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 140);
  grad.addColorStop(0, '#3b0764');
  grad.addColorStop(0.5, '#be185d');
  grad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 140);

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 130);

  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DJ BAARAAT BASS', 256, 62);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('NAGIN DANCE · FULL VOLUME', 256, 108);

  return finalizeCanvasTexture(c, 1, 1, anisotropy);
}

