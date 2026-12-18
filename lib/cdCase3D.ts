import * as THREE from 'three';

export interface CdJewelCaseHandle {
  group: THREE.Group;
  currentScale: number;
  currentRotX: number;
  currentRotY: number;
  currentRotZ: number;
  currentZ: number;
  dispose: () => void;
}

/**
 * Generates a crisp procedural ribbed spine texture (left tray of a 90s CD jewel case).
 */
function createRibbedSpineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dark charcoal tray base
  ctx.fillStyle = '#18181d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine vertical plastic grooves (signature CD jewel case spine)
  for (let x = 3; x < canvas.width - 6; x += 4) {
    ctx.fillStyle = '#2a2a33';
    ctx.fillRect(x, 4, 1.5, canvas.height - 8);
    ctx.fillStyle = '#0d0d11';
    ctx.fillRect(x + 1.5, 4, 1.5, canvas.height - 8);
  }

  // Subtle plastic hinge divider on right side of spine
  ctx.fillStyle = '#09090c';
  ctx.fillRect(canvas.width - 6, 0, 3, canvas.height);
  ctx.fillStyle = '#383844';
  ctx.fillRect(canvas.width - 3, 0, 2, canvas.height);

  // Subtle top/bottom lip shadow
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.03, 'rgba(0,0,0,0)');
  grad.addColorStop(0.97, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a subtle glossy diagonal specular sheen map for the clear acrylic CD lid.
 */
function createAcrylicSheenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Subtle diagonal acrylic highlight streak
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.46, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.03)');
  grad.addColorStop(0.82, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp subtle inner edge reflection lines (acrylic lid rim)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an authentic 3D CD Jewel Case mesh (width = 1.0, height = 0.95, depth = 0.092)
 * with ribbed left spine, full front cover artwork, glossy acrylic specular lid, and dark casing.
 */
export function createCdJewelCase(
  coverUrl: string,
  accentHex: number,
  textureLoader: THREE.TextureLoader
): CdJewelCaseHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const W = 1.0;
  const H = 0.95;
  const D = 0.092;
  const spineW = 0.118;
  const framePad = 0.022;

  // 1. Main dark plastic jewel-case body
  const bodyGeo = new THREE.BoxGeometry(W, H, D);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x121216,
    roughness: 0.24,
    metalness: 0.18,
  });
  geometries.push(bodyGeo);
  materials.push(bodyMat);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(bodyMesh);

  // 2. Ribbed left spine panel (front face of left tray)
  const spineTex = createRibbedSpineTexture();
  textures.push(spineTex);
  const spineGeo = new THREE.PlaneGeometry(spineW, H - framePad * 1.4);
  const spineMat = new THREE.MeshStandardMaterial({
    map: spineTex,
    roughness: 0.35,
    metalness: 0.15,
    emissive: new THREE.Color(0x141418),
    emissiveIntensity: 0.35,
  });
  geometries.push(spineGeo);
  materials.push(spineMat);
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spineMesh.position.set(-W / 2 + spineW / 2 + 0.012, 0, D / 2 + 0.002);
  group.add(spineMesh);

  // 3. Front printed cover insert
  const coverW = W - spineW - framePad * 1.65;
  const coverH = H - framePad * 1.9;
  const coverX = -W / 2 + spineW + 0.014 + coverW / 2;

  const coverTex = textureLoader.load(coverUrl);
  coverTex.minFilter = THREE.LinearFilter;
  coverTex.magFilter = THREE.LinearFilter;
  coverTex.anisotropy = 4;
  textures.push(coverTex);

  const coverGeo = new THREE.PlaneGeometry(coverW, coverH);
  const coverMat = new THREE.MeshStandardMaterial({
    map: coverTex,
    roughness: 0.52,
    metalness: 0.04,
    emissiveMap: coverTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.52,
  });
  geometries.push(coverGeo);
  materials.push(coverMat);
  const coverMesh = new THREE.Mesh(coverGeo, coverMat);
  coverMesh.position.set(coverX, 0, D / 2 + 0.0025);
  group.add(coverMesh);

  // 4. Glossy clear acrylic front lid (catches studio specular glint as CD tilts in 3D!)
  const sheenTex = createAcrylicSheenTexture();
  textures.push(sheenTex);
  const lidGeo = new THREE.PlaneGeometry(W - 0.012, H - 0.012);
  const lidMat = new THREE.MeshPhongMaterial({
    color: 0x000000,
    map: sheenTex,
    specular: new THREE.Color(0xffffff),
    shininess: 120,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  geometries.push(lidGeo);
  materials.push(lidMat);
  const lidMesh = new THREE.Mesh(lidGeo, lidMat);
  lidMesh.position.set(0, 0, D / 2 + 0.0055);
  group.add(lidMesh);

  // 5. Crisp thin acrylic bevel edge outline (gives tactile 3D jewel-case crispness)
  const edgeGeo = new THREE.EdgesGeometry(bodyGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.24,
  });
  geometries.push(edgeGeo);
  materials.push(edgeMat);
  const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
  group.add(edgeLines);

  // 6. Back cover subtle insert
  const backGeo = new THREE.PlaneGeometry(W - 0.06, H - 0.06);
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x16121b,
    roughness: 0.45,
    metalness: 0.1,
  });
  geometries.push(backGeo);
  materials.push(backMat);
  const backMesh = new THREE.Mesh(backGeo, backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.set(0, 0, -D / 2 - 0.002);
  group.add(backMesh);

  return {
    group,
    currentScale: 1.0,
    currentRotX: 0,
    currentRotY: 0,
    currentRotZ: 0,
    currentZ: 0,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export interface CdAnimParams {
  time: number;
  side: 'left' | 'right';
  centerX: number;
  centerY: number;
  cdSize: number;
  viewportW: number;
  viewportH: number;
  isHovered: boolean;
  mouseX: number;
  mouseY: number;
  hasPointer: boolean;
}

/**
 * Updates a 3D CD Jewel Case with Ausify-style organic 3D floating, gentle multi-axis
 * rocking/tilting, and smooth pointer-reactive hover tilt & pop.
 */
export function updateCdJewelCaseAnimation(cd: CdJewelCaseHandle, p: CdAnimParams) {
  const isLeft = p.side === 'left';
  const phase = isLeft ? 0 : Math.PI;
  const rotPhase = isLeft ? 0 : 1.95;

  // 1. Organic vertical bobbing (only CD moves, label below stays completely stationary!)
  const floatAmp = Math.max(4, p.cdSize * 0.03);
  const floatY = Math.sin(p.time * 1.15 + phase) * floatAmp;

  // 2. Smooth 3D idle rocking (Ausify /player jewel case floating sway)
  // Left CD rests angled slightly right (+yaw), right CD slightly left (-yaw) — mirrored balance!
  const restYaw = isLeft ? 0.14 : -0.14;
  const idleYaw = restYaw + Math.sin(p.time * 0.78 + rotPhase) * 0.22;
  const idlePitch = Math.cos(p.time * 0.64 + rotPhase * 0.7) * 0.10;
  const idleRoll = Math.sin(p.time * 0.52 + rotPhase + 0.6) * 0.045;

  // 3. Pointer-reactive tilt (stronger when hovered directly, gentle parallax otherwise)
  let pointerYaw = 0;
  let pointerPitch = 0;
  if (p.hasPointer) {
    if (p.isHovered) {
      const relX = Math.max(-1, Math.min(1, (p.mouseX - p.centerX) / (p.cdSize * 0.55)));
      const relY = Math.max(-1, Math.min(1, (p.mouseY - p.centerY) / (p.cdSize * 0.55)));
      pointerYaw = relX * 0.28;
      pointerPitch = relY * 0.22;
    } else {
      const normX = (p.mouseX / Math.max(1, p.viewportW) - 0.5) * 2;
      const normY = (p.mouseY / Math.max(1, p.viewportH) - 0.5) * 2;
      pointerYaw = normX * 0.06;
      pointerPitch = normY * 0.05;
    }
  }

  const targetRotY = idleYaw + pointerYaw;
  const targetRotX = idlePitch + pointerPitch;
  const targetRotZ = p.isHovered ? idleRoll * 0.4 : idleRoll;
  const targetScale = p.isHovered ? 1.08 : 1.0;
  const targetZ = p.isHovered ? 24 : 0;

  // Smooth spring-like damping
  const damp = 0.085;
  cd.currentRotX += (targetRotX - cd.currentRotX) * damp;
  cd.currentRotY += (targetRotY - cd.currentRotY) * damp;
  cd.currentRotZ += (targetRotZ - cd.currentRotZ) * damp;
  cd.currentScale += (targetScale - cd.currentScale) * damp;
  cd.currentZ += (targetZ - cd.currentZ) * damp;

  // Convert HUD screen-space pixels to Three.js world space (z = 0 => 1 unit = 1 CSS pixel)
  const worldX = p.centerX - p.viewportW / 2;
  const worldY = p.viewportH / 2 - (p.centerY + floatY);

  cd.group.position.set(worldX, worldY, cd.currentZ);
  cd.group.rotation.set(cd.currentRotX, cd.currentRotY, cd.currentRotZ);

  // Match visual footprint of original 512px jewel case PNG (which had ~6% outer transparent margin)
  const visualScale = p.cdSize * 0.94 * cd.currentScale;
  cd.group.scale.setScalar(visualScale);
}
