/**
 * Coffee Orbit — Tema 3D: Humo Sutil de Café Caliente y Granos Flotantes
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

function createBeanTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#3a1d0f');
  grad.addColorStop(0.5, '#4d2815');
  grad.addColorStop(1, '#2a1308');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.0 + 0.4;
    ctx.fillStyle = Math.random() > 0.5
      ? 'rgba(20, 8, 3, 0.22)'
      : 'rgba(135, 78, 38, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const creaseGrad = ctx.createLinearGradient(size * 0.44, 0, size * 0.56, 0);
  creaseGrad.addColorStop(0, 'rgba(195, 138, 86, 0)');
  creaseGrad.addColorStop(0.5, 'rgba(195, 138, 86, 0.35)');
  creaseGrad.addColorStop(1, 'rgba(195, 138, 86, 0)');
  ctx.fillStyle = creaseGrad;
  ctx.fillRect(size * 0.44, 0, size * 0.12, size);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  return { colorTex };
}

function createCoffeeBeanGeometry() {
  const geo = new THREE.SphereGeometry(0.24, 16, 12);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.x *= 0.92;
    v.y *= 1.38;
    v.z *= 0.68;

    if (v.z > 0) {
      v.z *= 0.52;
      const sCurveOffset = Math.sin(v.y * 5.2) * 0.022;
      const distFromCrease = Math.abs(v.x - sCurveOffset);
      const creaseMask = Math.exp(-Math.pow(distFromCrease / 0.038, 2));
      const poleFade = Math.max(0, 1 - Math.pow(v.y / 0.34, 4));
      v.z -= creaseMask * 0.085 * poleFade;
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Pre-bakes a smooth, tileable soft-cloud noise texture on CPU once at startup
 * so the GPU steam shader runs in 2 fast texture lookups instead of heavy fBm loops.
 */
function createSteamNoiseTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Soft overlapping radial clouds wrapped seamlessly across edges
  for (let i = 0; i < 65; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const r = 24 + Math.random() * 44;
    const alpha = 0.08 + Math.random() * 0.1;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const x = cx + ox * size;
        const y = cy + oy * size;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        g.addColorStop(0.5, `rgba(255, 255, 255, ${alpha * 0.45})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createGlowSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 232, 198, 1)');
  grad.addColorStop(0.35, 'rgba(232, 174, 108, 0.5)');
  grad.addColorStop(1, 'rgba(232, 174, 108, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

const STEAM_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uSwaySpeed;
  uniform float uSwayDir;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float h = smoothstep(0.0, 1.0, uv.y);
    float globalSway = sin(uTime * uSwaySpeed + uPhase) * 0.46 * uSwayDir;
    float sWave = sin(uv.y * 5.0 - uTime * 0.8 + uPhase) * 0.36 * h;

    pos.x *= mix(0.42, 1.48, h);
    pos.x += sWave + globalSway * h;
    pos.z += cos(uv.y * 3.8 - uTime * 0.6 + uPhase) * 0.16 * h;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const STEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uNoiseTex;
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;

  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;

    // Graceful S-curve center drifting gently right and left
    float sway = sin(uTime * 0.34 + uPhase) * 0.12;
    float sCenter = 0.5 + sin(uv.y * 5.6 - uTime * 0.72 + uPhase) * (0.11 + 0.09 * uv.y) + sway * uv.y;

    float width = mix(0.11, 0.32, pow(uv.y, 0.85));
    float dist = abs(uv.x - sCenter);
    float ribbon = exp(-pow(dist / width, 2.0));

    // Ultra-fast 2-tap scrolling vapor texture (60 FPS on any integrated GPU)
    vec2 uv1 = vec2((uv.x - sCenter) * 1.35 + 0.5, uv.y * 1.15 - uTime * 0.11 + uPhase * 0.17);
    vec2 uv2 = vec2((uv.x - sCenter) * 2.1 + 0.5 + sin(uv.y * 3.0) * 0.08, uv.y * 1.75 - uTime * 0.17 + uPhase * 0.31);

    float n1 = texture2D(uNoiseTex, uv1).r;
    float n2 = texture2D(uNoiseTex, uv2).r;
    float wisp = smoothstep(0.14, 0.82, n1 * 0.65 + n2 * 0.55);

    float fadeBottom = smoothstep(0.0, 0.2, uv.y);
    float fadeTop = 1.0 - smoothstep(0.58, 1.0, uv.y);
    float edgeFade = smoothstep(0.0, 0.12, uv.x) * smoothstep(1.0, 0.88, uv.x);

    float alpha = ribbon * wisp * fadeBottom * fadeTop * edgeFade * uOpacity;
    vec3 color = mix(uColorEdge, uColorCore, clamp(ribbon * (0.55 + n2 * 0.7), 0.0, 1.0));

    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * Modular Coffee Steam Theme — implements the swappable theme interface:
 * createTheme({ scene, config }) -> { group, update(elapsed, delta) }
 */
export function createCoffeeSteamTheme() {
  const group = new THREE.Group();
  group.name = 'CoffeeSteamThemeGroup';

  const steamGroup = new THREE.Group();
  const steamUniformsList = [];
  const noiseTex = createSteamNoiseTexture();

  // 3 lightweight layered S-curve steam ribbons (high visual depth, minimal GPU cost)
  const steamLayers = [
    { x: 0.0, y: 0.05, z: -0.35, w: 3.1, h: 6.2, rotY: 0.0, phase: 0.0, swaySpeed: 0.36, swayDir: 1.0, opacity: 0.42 },
    { x: -0.16, y: 0.1, z: -0.12, w: 2.7, h: 5.8, rotY: 0.35, phase: 1.9, swaySpeed: 0.31, swayDir: -1.0, opacity: 0.34 },
    { x: 0.18, y: 0.0, z: -0.52, w: 3.3, h: 6.1, rotY: -0.38, phase: 3.7, swaySpeed: 0.4, swayDir: 1.0, opacity: 0.3 },
  ];

  const colorCore = new THREE.Color('#fff1dc');
  const colorEdge = new THREE.Color('#d89c62');

  steamLayers.forEach((layer) => {
    const geo = new THREE.PlaneGeometry(layer.w, layer.h, 16, 32);
    const uniforms = {
      uNoiseTex: { value: noiseTex },
      uTime: { value: 0 },
      uPhase: { value: layer.phase },
      uSwaySpeed: { value: layer.swaySpeed },
      uSwayDir: { value: layer.swayDir },
      uOpacity: { value: layer.opacity },
      uColorCore: { value: colorCore },
      uColorEdge: { value: colorEdge },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: STEAM_VERTEX_SHADER,
      fragmentShader: STEAM_FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(layer.x, layer.y, layer.z);
    mesh.rotation.y = layer.rotY;
    steamGroup.add(mesh);
    steamUniformsList.push(uniforms);
  });

  group.add(steamGroup);

  // --- Floating 3D Roasted Coffee Beans ---
  const { colorTex } = createBeanTextures();
  const beanGeo = createCoffeeBeanGeometry();
  const beanMat = new THREE.MeshStandardMaterial({
    map: colorTex,
    roughness: 0.52,
    metalness: 0.08,
    envMapIntensity: 1.2,
  });

  const beanPositions = [
    { pos: [-2.85, -0.25, 1.35], scale: 1.12 },
    { pos: [-1.85, 1.25, 0.95], scale: 1.05 },
    { pos: [-2.25, -1.15, 1.55], scale: 0.98 },
    { pos: [-0.25, 1.95, 1.35], scale: 1.08 },
    { pos: [2.85, -0.45, 0.95], scale: 1.14 },
    { pos: [3.25, 0.65, 0.35], scale: 1.0 },
    { pos: [2.15, -1.75, 1.25], scale: 0.95 },
    { pos: [-1.45, -0.05, 1.45], scale: 0.92 },
    { pos: [1.65, 1.85, -0.25], scale: 0.96 },
    { pos: [-2.65, 1.95, -0.75], scale: 0.88 },
    { pos: [0.65, -2.05, 1.15], scale: 0.9 },
    { pos: [2.45, 1.45, 0.65], scale: 0.85 },
    { pos: [-3.35, 0.65, -0.45], scale: 0.92 },
    { pos: [-0.95, -2.25, 0.45], scale: 0.88 },
    { pos: [3.35, -1.25, -0.35], scale: 0.94 },
    { pos: [-1.75, 2.35, -0.15], scale: 0.82 },
  ];

  const beans = [];
  beanPositions.forEach((item, idx) => {
    const bean = new THREE.Mesh(beanGeo, beanMat);
    bean.position.set(...item.pos);
    bean.scale.setScalar(item.scale);
    bean.rotation.set(
      (idx * 1.1) % (Math.PI * 2),
      (idx * 1.7) % (Math.PI * 2),
      (idx * 0.8) % (Math.PI * 2)
    );
    group.add(bean);

    beans.push({
      mesh: bean,
      base: new THREE.Vector3(...item.pos),
      rotSpeed: new THREE.Vector3(
        (idx % 2 === 0 ? 1 : -1) * (0.12 + (idx % 4) * 0.04),
        (idx % 3 === 0 ? 1 : -1) * (0.16 + (idx % 3) * 0.05),
        0.08
      ),
      phase: idx * 0.9,
      floatAmp: 0.08 + (idx % 4) * 0.03,
      floatSpeed: 0.55 + (idx % 3) * 0.18,
    });
  });

  // --- Warm Rising Aroma Dust Particles ---
  const particleCount = 90;
  const pPositions = new Float32Array(particleCount * 3);
  const pSpeeds = new Float32Array(particleCount);
  const pPhases = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    const inColumn = i < particleCount * 0.5;
    pPositions[i * 3] = inColumn ? (Math.random() - 0.5) * 2.6 : (Math.random() - 0.5) * 9.5;
    pPositions[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.4;
    pSpeeds[i] = 0.1 + Math.random() * 0.18;
    pPhases[i] = Math.random() * Math.PI * 2;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));

  const particleMat = new THREE.PointsMaterial({
    map: createGlowSpriteTexture(),
    size: 0.11,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: new THREE.Color('#f5c994'),
  });

  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  function update(elapsed, delta) {
    for (let i = 0; i < steamUniformsList.length; i++) {
      steamUniformsList[i].uTime.value = elapsed;
    }

    steamGroup.rotation.z = Math.sin(elapsed * 0.24) * 0.05;

    for (let i = 0; i < beans.length; i++) {
      const b = beans[i];
      b.mesh.position.y = b.base.y + Math.sin(elapsed * b.floatSpeed + b.phase) * b.floatAmp;
      b.mesh.rotation.x += b.rotSpeed.x * delta;
      b.mesh.rotation.y += b.rotSpeed.y * delta;
      b.mesh.rotation.z += b.rotSpeed.z * delta;
    }

    // Gentle drift of aroma particles without per-frame CPU->GPU buffer uploads
    particles.rotation.y = elapsed * 0.035;
    particles.position.y = Math.sin(elapsed * 0.35) * 0.18;
  }

  return { group, update };
}
