/**
 * Coffee Orbit — Tema "petals" (Pétalos 3D esculpidos aterciopelados con profundidad)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

/**
 * Sculpts a realistic 3D curved rose petal from a subdivided parametric grid:
 * narrow stem base, wide heart-notched outer lip, deep natural cup curvature, and delicate edge curl.
 */
function createRealisticPetalGeometry(segU = 12, segV = 14) {
  const geo = new THREE.PlaneGeometry(1, 1, segU, segV);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0..1 across width
    const v = uv.getY(i); // 0..1 from base (0) to outer lip (1)
    const s = u * 2 - 1; // -1..1

    // Organic rose-petal width profile: narrow base -> lush rounded upper lobe
    const widthProfile = Math.pow(Math.sin(Math.pow(v, 0.68) * Math.PI * 0.94), 0.78);
    // Subtle heart notch at top center lip
    const lipNotch = v > 0.75 ? Math.exp(-Math.pow(s / 0.28, 2)) * (v - 0.75) * 0.22 : 0;

    const x = s * 0.28 * (0.12 + widthProfile);
    const y = (v - 0.46) * 0.58 - lipNotch;

    // Deep natural 3D cup + gentle outward curl along the top rim + subtle asymmetric ruffle
    const cup = -Math.pow(s, 2) * 0.115 * Math.sin(v * Math.PI);
    const arch = Math.sin(v * Math.PI) * 0.085;
    const lipCurl = Math.pow(Math.max(0, v - 0.68) / 0.32, 2) * -0.095;
    const ruffle = Math.sin(s * 3.1 + v * 2.2) * 0.014 * v;
    const z = cup + arch + lipCurl + ruffle;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a rich velvety botanical texture (deep base gradient + soft luminous edge + fine veins).
 */
function createPetalTexture(baseHex, midHex, tipHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Rich vertical gradient from deep velvety base to luminous delicate tip
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.45, midHex);
  grad.addColorStop(0.88, tipHex);
  grad.addColorStop(1, '#fff4f7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle radial shading in the center cup for extra 3D depth
  const cupShade = ctx.createRadialGradient(128, 178, 10, 128, 165, 130);
  cupShade.addColorStop(0, 'rgba(35, 5, 18, 0.34)');
  cupShade.addColorStop(0.6, 'rgba(60, 10, 28, 0.08)');
  cupShade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = cupShade;
  ctx.fillRect(0, 0, 256, 256);

  // Delicate botanical veins fanning from base
  ctx.strokeStyle = 'rgba(255, 228, 236, 0.14)';
  ctx.lineWidth = 1.2;
  for (let v = -5; v <= 5; v++) {
    ctx.beginPath();
    ctx.moveTo(128 + v * 4, 252);
    ctx.quadraticCurveTo(128 + v * 16, 130, 128 + v * 26, 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftAuraTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 220, 232, 0.85)');
  grad.addColorStop(0.45, 'rgba(235, 125, 165, 0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPetalsTheme({ config } = {}) {
  const group = new THREE.Group();
  group.name = 'PetalsThemeGroup';

  const opts = config?.themeOptions?.petals || {};
  const count = opts.count || 30;

  // Curated velvety rose palettes (deep base -> rich midtone -> soft blush lip)
  const petalPalettes = [
    ['#6e1130', '#c83e63', '#f7a6bc'],
    ['#871b3d', '#de5c7f', '#ffc6d4'],
    ['#590d28', '#a8284e', '#e882a0'],
    ['#9c3352', '#e888a2', '#ffe0e8'],
  ];

  const petalGeo = createRealisticPetalGeometry(12, 14);
  const textures = petalPalettes.map(([b, m, t]) => createPetalTexture(b, m, t));

  const materials = textures.map(
    (tex) =>
      new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.52,
        metalness: 0.02,
        sheen: 0.75,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color('#ffd6e2'),
        clearcoat: 0.08,
        clearcoatRoughness: 0.4,
        side: THREE.DoubleSide,
      })
  );

  // Subtle warm rose rim backlight so curved petal edges catch realistic depth highlights
  const petalKeyLight = new THREE.PointLight('#ff9eb8', 11, 14, 1.6);
  petalKeyLight.position.set(-2.6, 2.5, 2.4);
  group.add(petalKeyLight);

  const petals = [];
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(petalGeo, materials[i % materials.length]);
    const angle = (i / count) * Math.PI * 2 + (i % 4) * 0.25;
    // Layered 3D depth: foreground close petals, mid-orbit petals, and soft deep-background petals
    const depthLayer = i % 3; // 0 = far, 1 = mid, 2 = near
    const radius = depthLayer === 2 ? 2.25 + (i % 3) * 0.45 : 1.55 + (i % 5) * 0.58;
    const baseY = ((i % 9) - 4) * 0.62;
    const baseZ =
      depthLayer === 0
        ? -2.35 - (i % 3) * 0.45
        : depthLayer === 1
          ? Math.sin(angle * 2.1 + i) * 1.15 - 0.3
          : 1.45 + (i % 3) * 0.42;

    const depthScale = depthLayer === 0 ? 0.72 : depthLayer === 1 ? 0.96 : 1.15;
    const scale = depthScale * (0.78 + ((i * 29) % 10) * 0.055);

    mesh.position.set(Math.cos(angle) * radius, baseY, baseZ);
    mesh.scale.setScalar(scale);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    group.add(mesh);

    petals.push({
      mesh,
      baseX: Math.cos(angle) * radius,
      baseY,
      baseZ,
      phase: i * 0.92,
      driftSpeed: 0.26 + (i % 4) * 0.085,
      swayAmp: 0.26 + (i % 3) * 0.11,
      fallSpeed: 0.13 + (i % 5) * 0.036,
      rotAmp: 0.42 + (i % 3) * 0.16,
    });
  }

  // Soft silk-like pollen sparkles
  const dustCount = 85;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6.5 - 0.6;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const auraTex = createSoftAuraTexture();
  const dustMat = new THREE.PointsMaterial({
    size: 0.12,
    map: auraTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  function update(elapsed) {
    const span = 7.0;
    petals.forEach((p) => {
      // Gentle S-curve breeze drift + continuous positive-modulo wrap-around float
      const raw = p.baseY - elapsed * p.fallSpeed + span * 0.5;
      const yOffset = (((raw % span) + span) % span) - span * 0.5;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * p.driftSpeed + p.phase) * p.swayAmp;
      p.mesh.position.y = yOffset;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * p.driftSpeed * 0.7 + p.phase) * 0.2;

      p.mesh.rotation.x = Math.sin(elapsed * 0.72 + p.phase) * p.rotAmp + 0.35;
      p.mesh.rotation.y = elapsed * 0.26 + p.phase;
      p.mesh.rotation.z = Math.cos(elapsed * 0.58 + p.phase) * 0.48;
    });
    dust.rotation.y = -elapsed * 0.02;
  }

  function dispose() {
    petalGeo.dispose();
    textures.forEach((t) => t.dispose());
    materials.forEach((m) => m.dispose());
    dustGeo.dispose();
    auraTex.dispose();
    dustMat.dispose();
  }

  return { group, update, dispose };
}
