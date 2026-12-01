import * as THREE from 'three';

export const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

export interface DungeonMaterialSet {
  wall: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  pillar: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  trapPlate: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createStoneBrickTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d')!;

  const rand = seededRand(4219);

  // Dark mortar base
  c.fillStyle = '#0e1118';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#181818';
  b.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const shade = 26 + Math.floor(rand() * 20);
      const blueTint = 10 + Math.floor(rand() * 14);
      c.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + blueTint})`;
      c.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

      // Subtle beveled top highlight & bottom shadow
      c.fillStyle = `rgba(120, 145, 190, ${0.06 + rand() * 0.06})`;
      c.fillRect(x + mortar, y + mortar, colW - mortar * 2, 4);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(x + mortar, y + rowH - mortar - 5, colW - mortar * 2, 5);

      // Grain & weathered mineral noise
      for (let g = 0; g < 18; g++) {
        const gx = x + mortar + rand() * (colW - mortar * 2);
        const gy = y + mortar + rand() * (rowH - mortar * 2);
        const gw = 2 + rand() * 8;
        const gh = 1 + rand() * 4;
        c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
        c.fillRect(gx, gy, gw, gh);
      }

      const bVal = 155 + Math.floor(rand() * 65);
      b.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      b.fillRect(x + mortar + 1, y + mortar + 1, colW - mortar * 2 - 2, rowH - mortar * 2 - 2);
    }
  }

  // Subtle damp moss/mineral streaks near base
  const grad = c.createLinearGradient(0, size * 0.65, 0, size);
  grad.addColorStop(0, 'rgba(10, 15, 28, 0)');
  grad.addColorStop(1, 'rgba(8, 18, 26, 0.45)');
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  return { map, bump };
}

function createFlagstoneFloorTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const c = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const b = bumpCanvas.getContext('2d')!;

  const rand = seededRand(8871);

  c.fillStyle = '#0a0d14';
  c.fillRect(0, 0, size, size);
  b.fillStyle = '#202020';
  b.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  const gap = 6;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * step;
      const y = ty * step;
      const base = 24 + Math.floor(rand() * 16);
      c.fillStyle = `rgb(${base}, ${base + 4}, ${base + 12})`;
      c.fillRect(x + gap, y + gap, step - gap * 2, step - gap * 2);

      // Subtle inner carved border
      c.strokeStyle = 'rgba(130, 155, 200, 0.08)';
      c.lineWidth = 2;
      c.strokeRect(x + gap + 6, y + gap + 6, step - gap * 2 - 12, step - gap * 2 - 12);

      // Cracks & stone pitting
      for (let i = 0; i < 24; i++) {
        const px = x + gap + rand() * (step - gap * 2);
        const py = y + gap + rand() * (step - gap * 2);
        c.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.18)';
        c.fillRect(px, py, 2 + rand() * 5, 2 + rand() * 5);
      }

      const bv = 160 + Math.floor(rand() * 55);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x + gap, y + gap, step - gap * 2, step - gap * 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  return { map, bump };
}

function createWoodTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d')!;
  const rand = seededRand(1337);

  c.fillStyle = '#332014';
  c.fillRect(0, 0, size, size);

  const planks = 6;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const tone = Math.floor(rand() * 14);
    c.fillStyle = `rgb(${56 + tone}, ${36 + Math.floor(tone * 0.6)}, ${22 + Math.floor(tone * 0.4)})`;
    c.fillRect(x + 2, 0, pw - 4, size);

    // Wood grain lines
    for (let g = 0; g < 16; g++) {
      c.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(180,120,70,0.07)';
      c.fillRect(x + 3 + rand() * (pw - 6), 0, 1.5, size);
    }
  }

  // Iron cross bands
  c.fillStyle = '#1f242e';
  c.fillRect(0, 36, size, 16);
  c.fillRect(0, size - 52, size, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPillarTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d')!;

  c.fillStyle = '#1b2030';
  c.fillRect(0, 0, size, size);

  // Fluted vertical ribs
  for (let x = 0; x < size; x += 16) {
    c.fillStyle = 'rgba(255,255,255,0.05)';
    c.fillRect(x, 0, 6, size);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fillRect(x + 6, 0, 6, size);
  }

  // Carved subtle arcane rune band across midsection
  c.fillStyle = '#0d1322';
  c.fillRect(0, size * 0.44, size, size * 0.12);
  c.fillStyle = '#38bdf8';
  for (let x = 8; x < size; x += 24) {
    c.fillRect(x, size * 0.48, 10, 3);
    c.fillRect(x + 4, size * 0.46, 2, 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

let cachedMaterials: DungeonMaterialSet | null = null;

export function getDungeonMaterials(maxAnisotropy = 4): DungeonMaterialSet {
  if (cachedMaterials) return cachedMaterials;

  const wallTex = createStoneBrickTextures();
  const floorTex = createFlagstoneFloorTextures();
  const woodTex = createWoodTexture();
  const pillarTex = createPillarTexture();

  [wallTex.map, wallTex.bump, floorTex.map, floorTex.bump, woodTex, pillarTex].forEach((t) => {
    t.anisotropy = isSoftwareGl ? 1 : Math.min(maxAnisotropy, 8);
  });

  const wall = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    bumpMap: wallTex.bump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.08,
  });

  const floor = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bump,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.12,
  });

  const ceiling = new THREE.MeshStandardMaterial({
    color: '#101420',
    map: wallTex.map,
    roughness: 0.94,
    metalness: 0.05,
  });

  const pillar = new THREE.MeshStandardMaterial({
    map: pillarTex,
    roughness: 0.65,
    metalness: 0.25,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.82,
    metalness: 0.08,
  });

  const iron = new THREE.MeshStandardMaterial({
    color: '#394356',
    roughness: 0.36,
    metalness: 0.86,
  });

  const gold = new THREE.MeshStandardMaterial({
    color: '#d99b26',
    roughness: 0.26,
    metalness: 0.92,
  });

  const trapPlate = new THREE.MeshStandardMaterial({
    color: '#222633',
    roughness: 0.45,
    metalness: 0.72,
  });

  cachedMaterials = {
    wall,
    floor,
    ceiling,
    pillar,
    wood,
    iron,
    gold,
    trapPlate,
    dispose: () => {
      [wallTex.map, wallTex.bump, floorTex.map, floorTex.bump, woodTex, pillarTex].forEach((t) =>
        t.dispose()
      );
      [wall, floor, ceiling, pillar, wood, iron, gold, trapPlate].forEach((m) => m.dispose());
      cachedMaterials = null;
    },
  };

  return cachedMaterials;
}
