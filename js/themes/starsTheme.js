/**
 * Coffee Orbit — Tema "stars" (Estrellas 3D, polvo estelar y aura cósmica)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

function createStarGeometry(outerR = 0.24, innerR = 0.1, depth = 0.06) {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  geo.center();
  return geo;
}

function createSoftGlowTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, outerColor);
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
  const palette = opts.colors || ['#ffd97d', '#fff3c4', '#a8c7ff', '#f5b963'];
  const count = opts.count || 22;

  const starGeo = createStarGeometry();
  const materials = palette.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.35,
        metalness: 0.82,
        roughness: 0.2,
        envMapIntensity: 1.6,
      })
  );

  // Subtle central nebula glow
  const glowTex = createSoftGlowTexture('rgba(168, 200, 255, 0.42)', 'rgba(85, 110, 210, 0.14)');
  const nebulaMat = new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.55,
  });
  const nebula = new THREE.Sprite(nebulaMat);
  nebula.scale.set(6.4, 6.4, 1);
  nebula.position.set(0, 0.1, -1.8);
  group.add(nebula);

  const stars = [];
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(starGeo, materials[i % materials.length]);
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
    const radius = 1.6 + (i % 5) * 0.55;
    const baseY = ((i % 7) - 3) * 0.65;
    const baseZ = Math.sin(angle * 1.7) * 1.9 - 0.5;
    const scale = 0.55 + ((i * 37) % 10) * 0.095;

    mesh.position.set(Math.cos(angle) * radius, baseY, baseZ);
    mesh.scale.setScalar(scale);
    mesh.rotation.set(i * 0.5, i * 0.9, i * 0.3);
    group.add(mesh);

    stars.push({
      mesh,
      baseX: Math.cos(angle) * radius,
      baseY,
      baseZ,
      phase: i * 0.85,
      speed: 0.35 + (i % 4) * 0.12,
      rotSpeedX: 0.18 + (i % 3) * 0.08,
      rotSpeedY: 0.3 + (i % 4) * 0.1,
      baseScale: scale,
    });
  }

  // Twinkling stardust
  const dustCount = 120;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 0.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustTex = createSoftGlowTexture('rgba(255, 250, 225, 0.95)', 'rgba(180, 210, 255, 0.35)');
  const dustMat = new THREE.PointsMaterial({
    size: 0.11,
    map: dustTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  function update(elapsed) {
    stars.forEach((s) => {
      s.mesh.position.x = s.baseX + Math.sin(elapsed * s.speed + s.phase) * 0.14;
      s.mesh.position.y = s.baseY + Math.cos(elapsed * s.speed * 0.85 + s.phase) * 0.16;
      s.mesh.rotation.x += 0.004 * s.rotSpeedX;
      s.mesh.rotation.y += 0.007 * s.rotSpeedY;
      const pulse = 1 + Math.sin(elapsed * 1.4 + s.phase) * 0.06;
      s.mesh.scale.setScalar(s.baseScale * pulse);
    });
    dust.rotation.y = elapsed * 0.025;
    dust.rotation.x = Math.sin(elapsed * 0.15) * 0.04;
    nebula.material.opacity = 0.48 + Math.sin(elapsed * 0.7) * 0.08;
  }

  function dispose() {
    starGeo.dispose();
    materials.forEach((m) => m.dispose());
    glowTex.dispose();
    nebulaMat.dispose();
    dustGeo.dispose();
    dustTex.dispose();
    dustMat.dispose();
  }

  return { group, update, dispose };
}
