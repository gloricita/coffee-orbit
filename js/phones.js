/**
 * Coffee Orbit — Teléfonos 3D orbitando con VideoTexture
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';

/**
 * Helper to create a rounded rectangle THREE.Shape centered at (0, 0).
 */
function createRoundedRectShape(width, height, radius) {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Builds a rounded rectangle plane with clean [0..1] UVs for VideoTexture.
 */
function createScreenGeometry(width, height, radius) {
  const shape = createRoundedRectShape(width, height, radius);
  const geo = new THREE.ShapeGeometry(shape, 12);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv[i * 2] = (px + width / 2) / width;
    uv[i * 2 + 1] = (py + height / 2) / height;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/**
 * Creates an HTMLVideoElement configured for smooth muted looping preview.
 */
function createVideoElement(src) {
  const video = document.createElement('video');
  video.src = src;
  video.crossOrigin = 'anonymous';
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');

  // Attempt autoplay immediately; retry on first pointer interaction if needed
  const tryPlay = () => {
    const p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  };
  video.addEventListener('canplay', tryPlay, { once: true });
  tryPlay();

  return video;
}

/**
 * Creates shared geometries and materials once for all 3 smartphones (3x less GPU overhead).
 */
function createSharedPhoneAssets() {
  const W = 1.16;
  const H = 2.38;
  const D = 0.085;
  const R = 0.165;

  const bodyShape = createRoundedRectShape(W, H, R);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: D,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });
  bodyGeo.center();

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#201d1c'),
    metalness: 0.92,
    roughness: 0.2,
    envMapIntensity: 1.8,
  });

  const btnMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#38322f'),
    metalness: 0.95,
    roughness: 0.18,
    envMapIntensity: 1.8,
  });

  const powerBtnGeo = new THREE.BoxGeometry(0.022, 0.24, 0.032);
  const volBtnGeo = new THREE.BoxGeometry(0.022, 0.16, 0.032);

  const bezelGeo = createScreenGeometry(W - 0.03, H - 0.03, R - 0.015);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#080707'),
    roughness: 0.12,
    metalness: 0.2,
  });

  const screenGeo = createScreenGeometry(W - 0.085, H - 0.085, R - 0.035);

  const islandShape = createRoundedRectShape(0.3, 0.075, 0.037);
  const islandGeo = new THREE.ShapeGeometry(islandShape, 10);
  const islandMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

  // Ultra-lightweight 12-triangle invisible hitbox for instant pointer raycasting
  const hitGeo = new THREE.BoxGeometry(W + 0.08, H + 0.08, D + 0.12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  return {
    W, H, D,
    bodyGeo, frameMat, btnMat, powerBtnGeo, volBtnGeo,
    bezelGeo, bezelMat, screenGeo, islandGeo, islandMat,
    hitGeo, hitMat,
  };
}

/**
 * Builds a single high-craft 3D smartphone reusing shared geometries/materials.
 */
function buildPhoneMesh(videoConfig, index, maxAnisotropy, shared) {
  const phoneGroup = new THREE.Group();
  phoneGroup.name = videoConfig.id || `phone-${index + 1}`;
  phoneGroup.userData = { index, config: videoConfig };

  const { W, H, D } = shared;

  phoneGroup.add(new THREE.Mesh(shared.bodyGeo, shared.frameMat));

  const powerBtn = new THREE.Mesh(shared.powerBtnGeo, shared.btnMat);
  powerBtn.position.set(W / 2 + 0.022, 0.34, 0);
  phoneGroup.add(powerBtn);

  const volUp = new THREE.Mesh(shared.volBtnGeo, shared.btnMat);
  volUp.position.set(-W / 2 - 0.022, 0.44, 0);
  phoneGroup.add(volUp);

  const volDown = new THREE.Mesh(shared.volBtnGeo, shared.btnMat);
  volDown.position.set(-W / 2 - 0.022, 0.22, 0);
  phoneGroup.add(volDown);

  const bezelMesh = new THREE.Mesh(shared.bezelGeo, shared.bezelMat);
  bezelMesh.position.z = D / 2 + 0.019;
  phoneGroup.add(bezelMesh);

  // Crisp anisotropic VideoTexture (Three.js r170 uses requestVideoFrameCallback natively)
  const videoEl = createVideoElement(videoConfig.src);
  const videoTex = new THREE.VideoTexture(videoEl);
  videoTex.colorSpace = THREE.SRGBColorSpace;
  videoTex.minFilter = THREE.LinearFilter;
  videoTex.magFilter = THREE.LinearFilter;
  videoTex.anisotropy = Math.min(maxAnisotropy, 4);
  videoTex.generateMipmaps = false;

  const screenMat = new THREE.MeshBasicMaterial({
    map: videoTex,
    toneMapped: false,
  });
  const screenMesh = new THREE.Mesh(shared.screenGeo, screenMat);
  screenMesh.position.z = D / 2 + 0.022;
  screenMesh.userData.isScreen = true;
  phoneGroup.add(screenMesh);

  const islandMesh = new THREE.Mesh(shared.islandGeo, shared.islandMat);
  islandMesh.position.set(0, H / 2 - 0.145, D / 2 + 0.025);
  phoneGroup.add(islandMesh);

  const hitMesh = new THREE.Mesh(shared.hitGeo, shared.hitMat);
  hitMesh.userData.phoneIndex = index;
  phoneGroup.add(hitMesh);

  return {
    group: phoneGroup,
    videoEl,
    videoTex,
    screenMesh,
    hitMesh,
  };
}

/**
 * Creates the 3 orbiting 3D smartphones around the coffee scene.
 */
export function createPhoneOrbit(videosConfig, orbitSpeed = 0.28, maxAnisotropy = 4) {
  const orbitGroup = new THREE.Group();
  orbitGroup.name = 'PhoneOrbitGroup';

  const shared = createSharedPhoneAssets();
  let radiusX = 2.22;
  let radiusZ = 1.45;
  let tiltY = 0.52;
  let lastElapsed = 0;

  function setViewport(aspect) {
    const t = THREE.MathUtils.clamp((1.15 - aspect) / (1.15 - 0.48), 0, 1);
    radiusX = THREE.MathUtils.lerp(2.22, 1.52, t);
    radiusZ = THREE.MathUtils.lerp(1.45, 1.25, t);
    tiltY = THREE.MathUtils.lerp(0.52, 0.88, t);
    return { radiusX, radiusZ, tiltY };
  }

  const items = videosConfig.slice(0, 3).map((cfg, idx) => {
    const phone = buildPhoneMesh(cfg, idx, maxAnisotropy, shared);
    orbitGroup.add(phone.group);

    // Distributed 120° apart on a cinematic tilted elliptical 3D orbit
    const baseAngle = (idx * Math.PI * 2) / 3 - 0.35;
    return {
      ...phone,
      config: cfg,
      baseAngle,
      floatPhase: idx * 2.1,
      inOrbit: true,
      isFocused: false,
      isHovered: false,
      hasFirstFrame: false,
      depthOffset: 0,
      scaleMultiplier: 1,
      hoverScale: 1,
    };
  });

  // Mark each video as ready once its first frame is decoded so pausing background phones keeps a crisp poster frame
  items.forEach((item) => {
    item.videoEl.addEventListener('loadeddata', () => {
      item.hasFirstFrame = true;
    }, { once: true });
  });

  // Ensure videos start if browser delayed autoplay until first click
  const unlockVideos = () => {
    items.forEach(({ videoEl }) => {
      if (videoEl.paused) {
        videoEl.play().catch(() => {});
      }
    });
  };
  window.addEventListener('pointerdown', unlockVideos, { once: true });

  function getOrbitTransform(item, elapsed = lastElapsed) {
    const angle = item.baseAngle + elapsed * orbitSpeed;
    const x = Math.cos(angle) * radiusX;
    const z = Math.sin(angle) * radiusZ + item.depthOffset;
    const y = Math.sin(angle + 0.4) * tiltY + Math.sin(elapsed * 0.65 + item.floatPhase) * 0.07;
    const ry = -x * 0.22 + Math.sin(elapsed * 0.35 + item.floatPhase) * 0.04;
    const rz = -x * 0.055 + 0.05;
    const rx = Math.sin(elapsed * 0.4 + item.floatPhase) * 0.035;
    return { x, y, z, rx, ry, rz };
  }

  function update(elapsed) {
    lastElapsed = elapsed;

    // Identify the front-most orbiting phone so only 1 background video decodes at a time (3x smoother FPS)
    let frontItem = null;
    let maxZ = -Infinity;
    const anyFocused = items.some((it) => it.isFocused);

    items.forEach((item) => {
      if (item.inOrbit) {
        const t = getOrbitTransform(item, elapsed);
        item.group.position.set(t.x, t.y, t.z);
        item.group.rotation.set(t.rx, t.ry, t.rz);
        const s = item.scaleMultiplier * item.hoverScale;
        item.group.scale.setScalar(s);
        if (t.z > maxZ) {
          maxZ = t.z;
          frontItem = item;
        }
      }
    });

    // Smart video decode throttling: play focused phone, hovered phone, or front-most phone only
    items.forEach((item) => {
      if (!item.hasFirstFrame) return;
      const shouldPlay = item.isFocused || (!anyFocused && (item.isHovered || item === frontItem));
      if (shouldPlay && item.videoEl.paused) {
        item.videoEl.play().catch(() => {});
      } else if (!shouldPlay && !item.videoEl.paused) {
        item.videoEl.pause();
      }
    });
  }

  return { group: orbitGroup, items, update, getOrbitTransform, setViewport };
}
