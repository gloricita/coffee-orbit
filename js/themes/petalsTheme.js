/**
 * Coffee Orbit — Tema "petals" (Pétalos 3D suaves flotando con brisa)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

function createCurvedPetalGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.26);
  shape.bezierCurveTo(0.22, -0.18, 0.28, 0.12, 0.06, 0.28);
  shape.bezierCurveTo(0.02, 0.31, -0.02, 0.31, -0.06, 0.28);
  shape.bezierCurveTo(-0.28, 0.12, -0.22, -0.18, 0, -0.26);

  const geo = new THREE.ShapeGeometry(shape, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Natural organic cup curvature along both axes
    const z = -(x * x) * 0.75 + Math.sin((y + 0.26) * 3.8) * 0.045;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSoftAuraTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 215, 228, 0.85)');
  grad.addColorStop(0.45, 'rgba(235, 130, 170, 0.24)');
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
  const palette = opts.colors || ['#f7a8b8', '#f26d8a', '#ffd6e0', '#e38ca6', '#fff0f3'];
  const count = opts.count || 28;

  const petalGeo = createCurvedPetalGeometry();
  const materials = palette.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.12,
        roughness: 0.42,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
  );

  const petals = [];
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(petalGeo, materials[i % materials.length]);
    const angle = (i / count) * Math.PI * 2;
    const radius = 1.45 + (i % 5) * 0.56;
    const baseY = ((i % 9) - 4) * 0.55;
    const baseZ = Math.sin(angle * 2.1 + i) * 1.85 - 0.35;
    const scale = 0.72 + ((i * 29) % 10) * 0.085;

    mesh.position.set(Math.cos(angle) * radius, baseY, baseZ);
    mesh.scale.setScalar(scale);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    group.add(mesh);

    petals.push({
      mesh,
      baseX: Math.cos(angle) * radius,
      baseY,
      baseZ,
      phase: i * 0.9,
      driftSpeed: 0.28 + (i % 4) * 0.09,
      swayAmp: 0.25 + (i % 3) * 0.1,
      fallSpeed: 0.14 + (i % 5) * 0.04,
      rotAmp: 0.35 + (i % 3) * 0.15,
    });
  }

  // Soft silk-like pollen sparkles
  const dustCount = 75;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9.5;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.0;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 5.5 - 0.5;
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
    const span = 6.8;
    petals.forEach((p) => {
      // Gentle S-curve breeze drift + continuous positive-modulo wrap-around float
      const raw = p.baseY - elapsed * p.fallSpeed + span * 0.5;
      const yOffset = (((raw % span) + span) % span) - span * 0.5;
      p.mesh.position.x = p.baseX + Math.sin(elapsed * p.driftSpeed + p.phase) * p.swayAmp;
      p.mesh.position.y = yOffset;
      p.mesh.position.z = p.baseZ + Math.cos(elapsed * p.driftSpeed * 0.7 + p.phase) * 0.18;

      p.mesh.rotation.x = Math.sin(elapsed * 0.75 + p.phase) * p.rotAmp + 0.3;
      p.mesh.rotation.y = elapsed * 0.28 + p.phase;
      p.mesh.rotation.z = Math.cos(elapsed * 0.6 + p.phase) * 0.45;
    });
    dust.rotation.y = -elapsed * 0.02;
  }

  function dispose() {
    petalGeo.dispose();
    materials.forEach((m) => m.dispose());
    dustGeo.dispose();
    auraTex.dispose();
    dustMat.dispose();
  }

  return { group, update, dispose };
}
