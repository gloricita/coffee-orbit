/**
 * Coffee Orbit — Tema "stars" (Estrellas 3D redondeadas, gorditas y luminosas)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

/**
 * Sculpts a smooth, plump, pillowy 3D 5-point star with rounded tips, soft inner valleys,
 * and generous curved bevels so it looks rich and glossy from every angle.
 */
function createPlumpRoundedStarGeometry(outerR = 0.255, innerR = 0.092) {
  const shape = new THREE.Shape();
  const points = 5;
  const total = points * 2;
  const pts = [];

  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    pts.push(new THREE.Vector2(Math.cos(angle) * r, Math.sin(angle) * r));
  }

  // Smooth rounded star tips & soft inner valleys (keeps crisp 5-point silhouette like glossy puffed star)
  const lerpPt = (a, b, t) => new THREE.Vector2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  const start = lerpPt(pts[total - 1], pts[0], 0.72);
  shape.moveTo(start.x, start.y);

  for (let i = 0; i < total; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % total];
    const cornerExit = lerpPt(curr, next, 0.28);
    const nextEntry = lerpPt(curr, next, 0.72);
    shape.quadraticCurveTo(curr.x, curr.y, cornerExit.x, cornerExit.y);
    shape.lineTo(nextEntry.x, nextEntry.y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelSegments: 7,
    steps: 1,
    bevelSize: 0.036,
    bevelThickness: 0.085,
    curveSegments: 14,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a luminous 4-point star-glint + soft radial halo texture for additive radiance.
 */
function createStarFlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const cx = 80;
  const cy = 80;

  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 76);
  halo.addColorStop(0, 'rgba(255, 250, 232, 0.85)');
  halo.addColorStop(0.28, 'rgba(255, 224, 145, 0.44)');
  halo.addColorStop(0.6, 'rgba(255, 200, 110, 0.14)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 160, 160);

  // Delicate 4-point sparkle glint
  ctx.save();
  ctx.translate(cx, cy);
  for (let r = 0; r < 2; r++) {
    ctx.rotate((r * Math.PI) / 2);
    const glint = ctx.createLinearGradient(-70, 0, 70, 0);
    glint.addColorStop(0, 'rgba(255,255,255,0)');
    glint.addColorStop(0.45, 'rgba(255,250,230,0.35)');
    glint.addColorStop(0.5, 'rgba(255,255,245,0.82)');
    glint.addColorStop(0.55, 'rgba(255,250,230,0.35)');
    glint.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glint;
    ctx.fillRect(-70, -1.4, 140, 2.8);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.38, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarsTheme({ config } = {}) {
  const group = new THREE.Group();
  group.name = 'StarsThemeGroup';

  const opts = config?.themeOptions?.stars || {};
  const palette = opts.colors || ['#ffd45c', '#ffe794', '#ffbe42', '#fff0b8'];
  const count = opts.count || 22;

  const starGeo = createPlumpRoundedStarGeometry();
  const flareTex = createStarFlareTexture();

  // Glossy luminous ceramic/gold finish matching soft rounded glowing stars
  const materials = palette.map(
    (hex) =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex),
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.62,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 2.0,
      })
  );

  const flareMaterials = palette.map(
    (hex) =>
      new THREE.SpriteMaterial({
        map: flareTex,
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
  );

  // Subtle central nebula glow
  const glowTex = createSoftGlowTexture('rgba(168, 200, 255, 0.42)', 'rgba(85, 110, 210, 0.14)');
  const nebulaMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.54,
  });
  const nebula = new THREE.Sprite(nebulaMat);
  nebula.scale.set(6.8, 6.8, 1);
  nebula.position.set(0, 0.1, -2.0);
  group.add(nebula);

  const stars = [];
  for (let i = 0; i < count; i++) {
    const colorIdx = i % palette.length;
    const holder = new THREE.Group();

    const mesh = new THREE.Mesh(starGeo, materials[colorIdx]);
    holder.add(mesh);

    const flare = new THREE.Sprite(flareMaterials[colorIdx].clone());
    flare.scale.set(1.25, 1.25, 1);
    flare.position.z = -0.05;
    holder.add(flare);

    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
    const radius = 1.65 + (i % 5) * 0.58;
    const baseY = ((i % 7) - 3) * 0.64;
    const baseZ = Math.sin(angle * 1.7 + i * 0.5) * 2.05 - 0.5;
    const scale = 0.54 + ((i * 37) % 10) * 0.075;

    holder.position.set(Math.cos(angle) * radius, baseY, baseZ);
    holder.scale.setScalar(scale);
    group.add(holder);

    stars.push({
      holder,
      mesh,
      flare,
      baseX: Math.cos(angle) * radius,
      baseY,
      baseZ,
      phase: i * 0.85,
      speed: 0.32 + (i % 4) * 0.1,
      twinkleSpeed: 1.4 + (i % 5) * 0.32,
      baseTiltZ: ((i % 5) - 2) * 0.14,
      baseScale: scale,
    });
  }

  // Twinkling stardust across deep space
  const dustCount = 150;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 11;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 7 - 0.9;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustTex = createSoftGlowTexture('rgba(255, 252, 235, 1)', 'rgba(255, 224, 150, 0.38)');
  const dustMat = new THREE.PointsMaterial({
    size: 0.13,
    map: dustTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  function update(elapsed) {
    stars.forEach((s) => {
      s.holder.position.x = s.baseX + Math.sin(elapsed * s.speed + s.phase) * 0.14;
      s.holder.position.y = s.baseY + Math.cos(elapsed * s.speed * 0.85 + s.phase) * 0.16;

      // Gentle 3D sway keeping every star facing the viewer so it never flattens edge-on
      s.mesh.rotation.y = Math.sin(elapsed * 0.55 + s.phase) * 0.42;
      s.mesh.rotation.x = Math.cos(elapsed * 0.45 + s.phase) * 0.28;
      s.mesh.rotation.z = s.baseTiltZ + Math.sin(elapsed * 0.38 + s.phase) * 0.14;

      const twinkle = 0.5 + 0.5 * Math.sin(elapsed * s.twinkleSpeed + s.phase);
      s.holder.scale.setScalar(s.baseScale * (0.96 + twinkle * 0.1));
      s.flare.material.opacity = 0.38 + twinkle * 0.4;
      const flareScale = 1.08 + twinkle * 0.38;
      s.flare.scale.set(flareScale, flareScale, 1);
    });
    dust.rotation.y = elapsed * 0.024;
    dust.rotation.x = Math.sin(elapsed * 0.15) * 0.04;
    nebula.material.opacity = 0.5 + Math.sin(elapsed * 0.7) * 0.08;
  }

  function dispose() {
    starGeo.dispose();
    flareTex.dispose();
    materials.forEach((m) => m.dispose());
    flareMaterials.forEach((m) => m.dispose());
    stars.forEach((s) => s.flare.material.dispose());
    glowTex.dispose();
    nebulaMat.dispose();
    dustGeo.dispose();
    dustTex.dispose();
    dustMat.dispose();
  }

  return { group, update, dispose };
}
