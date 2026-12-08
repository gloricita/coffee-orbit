/**
 * Coffee Orbit — Tema "color-lights" (Orbes luminosos y bokeh de colores)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

function createBokehTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createColorLightsTheme({ config } = {}) {
  const group = new THREE.Group();
  group.name = 'ColorLightsThemeGroup';

  const opts = config?.themeOptions?.colorLights || {};
  const palette = opts.colors || ['#ff4fd8', '#38e8ff', '#ffb84d', '#9b6bff', '#4dffb8'];
  const count = opts.count || 24;

  const orbGeo = new THREE.SphereGeometry(0.14, 18, 18);
  const bokehTex = createBokehTexture();

  const orbMaterials = palette.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.95,
        roughness: 0.18,
        metalness: 0.25,
      })
  );

  const haloMaterials = palette.map(
    (hex) =>
      new THREE.SpriteMaterial({
        map: bokehTex,
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
  );

  const orbs = [];
  for (let i = 0; i < count; i++) {
    const colorIdx = i % palette.length;
    const holder = new THREE.Group();

    const core = new THREE.Mesh(orbGeo, orbMaterials[colorIdx]);
    const halo = new THREE.Sprite(haloMaterials[colorIdx]);
    halo.scale.set(1.05, 1.05, 1);

    holder.add(core);
    holder.add(halo);

    const angle = (i / count) * Math.PI * 2;
    const radius = 1.55 + (i % 5) * 0.58;
    const baseY = ((i % 7) - 3) * 0.62;
    const baseZ = Math.sin(angle * 1.9 + i) * 1.85 - 0.5;
    const scale = 0.55 + ((i * 41) % 10) * 0.095;

    holder.position.set(Math.cos(angle) * radius, baseY, baseZ);
    holder.scale.setScalar(scale);
    group.add(holder);

    orbs.push({
      holder,
      baseX: Math.cos(angle) * radius,
      baseY,
      baseZ,
      phase: i * 0.78,
      speed: 0.32 + (i % 4) * 0.1,
      baseScale: scale,
    });
  }

  // Soft background bokeh dust
  const dustCount = 85;
  const positions = new Float32Array(dustCount * 3);
  const colors = new Float32Array(dustCount * 3);
  const tmpColor = new THREE.Color();
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 0.8;
    tmpColor.set(palette[i % palette.length]);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.16,
    map: bokehTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  function update(elapsed) {
    orbs.forEach((o) => {
      o.holder.position.x = o.baseX + Math.sin(elapsed * o.speed + o.phase) * 0.22;
      o.holder.position.y = o.baseY + Math.cos(elapsed * o.speed * 0.9 + o.phase) * 0.22;
      const pulse = 1 + Math.sin(elapsed * 1.3 + o.phase) * 0.12;
      o.holder.scale.setScalar(o.baseScale * pulse);
    });
    dust.rotation.y = elapsed * 0.03;
  }

  function dispose() {
    orbGeo.dispose();
    bokehTex.dispose();
    orbMaterials.forEach((m) => m.dispose());
    haloMaterials.forEach((m) => m.dispose());
    dustGeo.dispose();
    dustMat.dispose();
  }

  return { group, update, dispose };
}
