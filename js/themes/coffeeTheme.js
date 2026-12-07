/**
 * Coffee Orbit — Tema 3D opcional: Café Líquido y Granos Flotantes
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

/**
 * Generates a procedural roasted coffee bean color + bump texture on an offscreen canvas.
 */
function createBeanTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  // Base dark roasted mahogany gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#3a1d0f');
  grad.addColorStop(0.5, '#4d2815');
  grad.addColorStop(1, '#2a1308');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic speckles & roast grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.2 + 0.4;
    ctx.fillStyle = Math.random() > 0.5
      ? 'rgba(20, 8, 3, 0.22)'
      : 'rgba(135, 78, 38, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lighter chaff line along the crease region (center U)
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

/**
 * Creates a realistic 3D roasted coffee bean geometry with flat underside and S-curve crease.
 */
function createCoffeeBeanGeometry() {
  const geo = new THREE.SphereGeometry(0.24, 28, 22);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // Elongate along Y, widen slightly along X, flatten along Z
    v.x *= 0.92;
    v.y *= 1.38;
    v.z *= 0.68;

    // Flatten the front/ventral face (z > 0) and carve the iconic S-shaped crease
    if (v.z > 0) {
      v.z *= 0.52;
      const sCurveOffset = Math.sin(v.y * 5.2) * 0.022;
      const distFromCrease = Math.abs(v.x - sCurveOffset);
      const creaseMask = Math.exp(-Math.pow(distFromCrease / 0.038, 2));
      // Pinch inward along the center crease, tapering near the poles
      const poleFade = Math.max(0, 1 - Math.pow(v.y / 0.34, 4));
      v.z -= creaseMask * 0.085 * poleFade;
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculptural organic liquid ribbon/splash along a 3D Catmull-Rom curve
 * with variable width, ribbon flatness, twist, and tapered liquid tips.
 */
function buildLiquidRibbonGeometry(points, options = {}) {
  const {
    tubularSegments = 96,
    radialSegments = 20,
    maxRadius = 0.34,
    flatness = 0.38,
    twistTurns = 0.65,
    rippleAmp = 0.14,
    rippleFreq = 6.0,
  } = options;

  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    // Smooth liquid taper: pointed tips at both ends, lush surging body in middle
    const env = Math.sin(t * Math.PI);
    const bodyProfile = Math.pow(env, 0.58) * (0.78 + 0.28 * Math.sin(t * Math.PI * 3.0 + 0.4));
    const rBase = maxRadius * bodyProfile;

    // Slight organic twist along the ribbon
    const twist = t * Math.PI * 2 * twistTurns;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;

      // Elliptical cross-section with fluid edge ripples
      const wave = 1 + rippleAmp * Math.sin(theta * 2 + t * rippleFreq * Math.PI) * env;
      const localX = Math.cos(theta) * rBase * wave;
      const localY = Math.sin(theta) * rBase * flatness * wave;

      // Rotate cross-section by twist
      const rx = localX * cosT - localY * sinT;
      const ry = localX * sinT + localY * cosT;

      vertex.copy(P).addScaledVector(N, rx).addScaledVector(B, ry);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(t, u);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Soft radial glow sprite for warm floating aroma dust.
 */
function createGlowSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 224, 175, 1)');
  grad.addColorStop(0.35, 'rgba(232, 162, 84, 0.55)');
  grad.addColorStop(1, 'rgba(232, 162, 84, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Modular Coffee Theme — implements the swappable theme interface:
 * createTheme({ scene, config }) -> { group, update(elapsed, delta) }
 */
export function createCoffeeTheme() {
  const group = new THREE.Group();
  group.name = 'CoffeeThemeGroup';

  // --- Materials for liquid coffee (deep espresso + golden crema) ---
  const espressoMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2b1005'),
    emissive: new THREE.Color('#260b02'),
    emissiveIntensity: 0.55,
    roughness: 0.09,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.9,
    envMapIntensity: 1.45,
    sheen: 0.65,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color('#d9843b'),
  });

  const cremaMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b56625'),
    emissive: new THREE.Color('#4a1f06'),
    emissiveIntensity: 0.65,
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transmission: 0.22,
    thickness: 0.9,
    ior: 1.38,
    envMapIntensity: 2.1,
  });

  // --- Sculptural Liquid Splash Group (inspired by the sweeping arc in the reference) ---
  const splashGroup = new THREE.Group();
  const animatedRibbons = [];

  const ribbonSpecs = [
    // 1. Primary sweeping dark espresso wave (bottom-right -> foreground bottom -> curling up left)
    {
      material: espressoMat,
      points: [
        new THREE.Vector3(2.55, -1.75, 0.35),
        new THREE.Vector3(1.15, -2.05, 1.05),
        new THREE.Vector3(-0.75, -1.85, 1.15),
        new THREE.Vector3(-2.35, -1.05, 0.55),
        new THREE.Vector3(-2.85, 0.45, -0.25),
        new THREE.Vector3(-2.15, 1.85, -0.45),
        new THREE.Vector3(-0.95, 2.35, -0.65),
      ],
      opts: { maxRadius: 0.56, flatness: 0.34, twistTurns: 0.72, rippleAmp: 0.16, rippleFreq: 5.0 },
      phase: 0.0,
      speed: 0.75,
    },
    // 2. Golden caramel/crema inner wave glowing behind the left sweep
    {
      material: cremaMat,
      points: [
        new THREE.Vector3(-1.35, -1.65, 0.55),
        new THREE.Vector3(-2.25, -0.55, 0.15),
        new THREE.Vector3(-2.55, 0.85, -0.35),
        new THREE.Vector3(-1.75, 1.95, -0.55),
        new THREE.Vector3(-0.65, 2.15, -0.85),
      ],
      opts: { maxRadius: 0.42, flatness: 0.3, twistTurns: 0.55, rippleAmp: 0.18, rippleFreq: 6.0 },
      phase: 1.2,
      speed: 0.85,
    },
    // 3. Right-side rising espresso counter-splash framing the right phone
    {
      material: espressoMat,
      points: [
        new THREE.Vector3(0.95, -1.95, -0.45),
        new THREE.Vector3(2.35, -1.15, -0.65),
        new THREE.Vector3(2.95, 0.25, -0.75),
        new THREE.Vector3(2.45, 1.55, -0.55),
        new THREE.Vector3(1.55, 2.15, -0.95),
      ],
      opts: { maxRadius: 0.44, flatness: 0.36, twistTurns: -0.6, rippleAmp: 0.15, rippleFreq: 5.5 },
      phase: 2.3,
      speed: 0.7,
    },
    // 4. Lower foreground liquid whip splashing out toward bottom-left
    {
      material: cremaMat,
      points: [
        new THREE.Vector3(0.45, -1.85, 1.0),
        new THREE.Vector3(-1.05, -1.55, 1.35),
        new THREE.Vector3(-2.55, -0.85, 1.15),
        new THREE.Vector3(-3.35, -0.25, 0.85),
      ],
      opts: { maxRadius: 0.24, flatness: 0.4, twistTurns: 0.45, rippleAmp: 0.12, rippleFreq: 4.0 },
      phase: 3.1,
      speed: 0.95,
    },
    // 5. High delicate crema filament arcing across the back
    {
      material: cremaMat,
      points: [
        new THREE.Vector3(-2.35, 1.45, -0.95),
        new THREE.Vector3(-0.85, 2.25, -1.35),
        new THREE.Vector3(0.95, 2.05, -1.45),
        new THREE.Vector3(2.45, 1.25, -1.15),
      ],
      opts: { maxRadius: 0.18, flatness: 0.45, twistTurns: 0.8, rippleAmp: 0.14, rippleFreq: 7.0 },
      phase: 4.2,
      speed: 0.9,
    },
  ];

  ribbonSpecs.forEach((spec) => {
    const geo = buildLiquidRibbonGeometry(spec.points, spec.opts);
    const mesh = new THREE.Mesh(geo, spec.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    splashGroup.add(mesh);

    // Store base positions for subtle zero-gravity liquid breathing
    const basePos = new Float32Array(geo.attributes.position.array);
    animatedRibbons.push({
      mesh,
      basePos,
      phase: spec.phase,
      speed: spec.speed,
    });
  });

  group.add(splashGroup);

  // --- Floating Glossy Coffee Droplets ---
  const droplets = [];
  const dropGeo = new THREE.SphereGeometry(1, 14, 12);
  const dropletCenters = [
    [-3.15, 0.85, 0.45], [-2.95, 1.65, -0.15], [-2.55, 2.25, -0.45], [-1.55, 2.55, -0.55],
    [-3.45, -0.15, 0.75], [-2.85, -1.35, 0.95], [-1.95, -2.05, 1.15], [-0.45, -2.35, 1.25],
    [1.65, -2.15, 0.75], [2.75, -1.45, -0.25], [3.25, -0.35, -0.55], [3.15, 0.95, -0.65],
    [2.65, 1.95, -0.55], [1.85, 2.35, -0.85], [-2.05, 0.25, 1.25], [2.25, 0.45, 0.75],
    [-1.25, 1.85, 0.85], [0.55, 2.45, -0.95], [-0.15, -2.15, -0.65], [2.95, -0.95, 0.45],
    [-3.05, -0.65, -0.35], [-2.35, 1.15, 0.75], [2.05, -1.65, 0.95], [1.25, 2.25, -0.45],
  ];

  dropletCenters.forEach(([x, y, z], idx) => {
    const r = 0.032 + (idx % 5) * 0.014;
    const mat = idx % 3 === 0 ? cremaMat : espressoMat;
    const drop = new THREE.Mesh(dropGeo, mat);
    drop.position.set(x, y, z);
    drop.scale.set(r * 0.85, r * 1.35, r * 0.85);
    drop.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    group.add(drop);
    droplets.push({
      mesh: drop,
      base: new THREE.Vector3(x, y, z),
      phase: idx * 0.73,
      amp: 0.06 + (idx % 4) * 0.025,
      speed: 0.8 + (idx % 3) * 0.25,
    });
  });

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
    bean.castShadow = true;
    bean.receiveShadow = true;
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

  // --- Warm Golden Dust / Aroma Particles ---
  const particleCount = 110;
  const pPositions = new Float32Array(particleCount * 3);
  const pSpeeds = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 9.5;
    pPositions[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5.5 - 0.5;
    pSpeeds[i] = 0.08 + Math.random() * 0.16;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));

  const particleMat = new THREE.PointsMaterial({
    map: createGlowSpriteTexture(),
    size: 0.12,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: new THREE.Color('#f2b872'),
  });

  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  function update(elapsed, delta) {
    // Gentle zero-gravity sway on the overall splash sculpture
    splashGroup.rotation.z = Math.sin(elapsed * 0.35) * 0.04;
    splashGroup.rotation.y = Math.cos(elapsed * 0.25) * 0.06;
    splashGroup.position.y = Math.sin(elapsed * 0.55) * 0.07;

    // Subtle organic liquid ripple on each ribbon
    for (let r = 0; r < animatedRibbons.length; r++) {
      const { mesh, basePos, phase, speed } = animatedRibbons[r];
      const posAttr = mesh.geometry.attributes.position;
      const arr = posAttr.array;
      const t = elapsed * speed + phase;

      for (let i = 0; i < arr.length; i += 3) {
        const bx = basePos[i];
        const by = basePos[i + 1];
        const bz = basePos[i + 2];
        const wave = Math.sin(t + bx * 1.15 + by * 0.9) * 0.032;
        arr[i] = bx + wave * 0.55;
        arr[i + 1] = by + wave;
        arr[i + 2] = bz + Math.cos(t + by * 1.1) * 0.025;
      }
      posAttr.needsUpdate = true;
    }

    // Floating droplets
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      d.mesh.position.y = d.base.y + Math.sin(elapsed * d.speed + d.phase) * d.amp;
      d.mesh.position.x = d.base.x + Math.cos(elapsed * d.speed * 0.7 + d.phase) * d.amp * 0.5;
    }

    // Tumbling & floating coffee beans
    for (let i = 0; i < beans.length; i++) {
      const b = beans[i];
      b.mesh.position.y = b.base.y + Math.sin(elapsed * b.floatSpeed + b.phase) * b.floatAmp;
      b.mesh.rotation.x += b.rotSpeed.x * delta;
      b.mesh.rotation.y += b.rotSpeed.y * delta;
      b.mesh.rotation.z += b.rotSpeed.z * delta;
    }

    // Slowly rising warm golden dust
    const pAttr = particles.geometry.attributes.position;
    for (let i = 0; i < particleCount; i++) {
      let y = pAttr.getY(i) + pSpeeds[i] * delta;
      if (y > 3.4) y = -3.4;
      pAttr.setY(i, y);
    }
    pAttr.needsUpdate = true;
  }

  return { group, update };
}
