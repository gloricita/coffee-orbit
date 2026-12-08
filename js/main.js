/**
 * Coffee Orbit — Motor principal de la escena 3D
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';
import gsap from 'gsap';
import { createTheme } from './themes/index.js';
import { createPhoneOrbit } from './phones.js';
import { createCoffeeAudio } from './audio.js';
import { createInteractions } from './interactions.js';

/**
 * Builds a warm amber/gold/espresso studio environment for PMREM reflections
 * so the liquid coffee and phone edges reflect rich caramel highlights instead of cold white.
 */
function createWarmCoffeeEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#120703');

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const panels = [
    { pos: [-5, 4, 4], rot: [0, 0.7, 0], scale: [7, 5, 1], color: '#ffbe76' },
    { pos: [5, 3, 5], rot: [0, -0.7, 0], scale: [6, 4, 1], color: '#e69546' },
    { pos: [0, 6, 0], rot: [Math.PI / 2, 0, 0], scale: [8, 8, 1], color: '#ffd9a8' },
    { pos: [-4, -3, 3], rot: [-0.5, 0.6, 0], scale: [6, 4, 1], color: '#9c4a18' },
    { pos: [4, -3, -3], rot: [-0.5, -2.2, 0], scale: [6, 4, 1], color: '#c46b28' },
    { pos: [0, 1, -6], rot: [0, 0, 0], scale: [9, 6, 1], color: '#ff9f43' },
  ];

  panels.forEach(({ pos, rot, scale, color }) => {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    envScene.add(mesh);
  });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  panelGeo.dispose();
  return envTex;
}

async function loadConfig() {
  const res = await fetch('./config.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`No se pudo cargar config.json (${res.status})`);
  return res.json();
}

function renderBrandLogos(logos = []) {
  const container = document.getElementById('brand-logos');
  if (!container) return;
  container.innerHTML = '';

  const visibleLogos = logos.filter((l) => l && l.visible !== false && l.src);
  visibleLogos.forEach((logo, idx) => {
    const img = document.createElement('img');
    img.src = logo.src;
    img.alt = logo.alt || `Logo ${idx + 1}`;
    img.loading = 'eager';
    img.onerror = () => {
      img.remove();
      if (container.children.length === 1 && container.firstElementChild.classList.contains('logo-divider')) {
        container.innerHTML = '';
      }
    };

    if (idx > 0) {
      const divider = document.createElement('span');
      divider.className = 'logo-divider';
      container.appendChild(divider);
    }
    container.appendChild(img);
  });
}

function setupFullscreenButton() {
  const btn = document.getElementById('btn-fullscreen');
  const label = document.getElementById('fullscreen-label');
  if (!btn) return;

  const updateState = () => {
    const active = Boolean(document.fullscreenElement);
    btn.classList.toggle('is-fullscreen', active);
    if (label) label.textContent = active ? 'Salir' : 'Pantalla completa';
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback if embedded inside an iframe that restricts native fullscreen
      window.open(window.location.href, '_blank', 'noopener');
    }
  };

  btn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateState);
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      toggleFullscreen();
    }
  });
}

function setupSoundControl(audio, getInteractions) {
  const wrapper = document.getElementById('sound-control');
  const btn = document.getElementById('btn-sound');
  const label = document.getElementById('sound-label');
  const slider = document.getElementById('volume-slider');
  if (!wrapper || !btn) return { sync: () => {} };

  const sync = () => {
    const interactions = getInteractions?.();
    const videoActive = Boolean(interactions?.hasActivePhone());

    if (videoActive) {
      const vol = interactions.getActiveVideoVolume();
      const on = vol > 0;
      wrapper.classList.toggle('is-sound-on', on);
      if (label) label.textContent = on ? 'Video' : 'Silencio';
      if (slider) slider.value = String(Math.round(vol * 100));
    } else {
      const on = audio.isActive();
      wrapper.classList.toggle('is-sound-on', on);
      if (label) label.textContent = on ? 'Música' : 'Silencio';
      if (slider) slider.value = String(Math.round(audio.getVolume() * 100));
    }
  };

  // Unlock ambient music automatically on first gesture anywhere outside the sound control
  const unlockOnce = async (e) => {
    if (wrapper.contains(e.target)) return;
    window.removeEventListener('pointerdown', unlockOnce);
    await audio.unlock();
    sync();
  };
  window.addEventListener('pointerdown', unlockOnce);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    window.removeEventListener('pointerdown', unlockOnce);
    const interactions = getInteractions?.();
    if (interactions?.hasActivePhone()) {
      const cur = interactions.getActiveVideoVolume();
      interactions.setActiveVideoVolume(cur > 0 ? 0 : 0.85);
    } else {
      audio.toggleMute();
    }
    sync();
  });

  if (slider) {
    slider.addEventListener('pointerdown', (e) => e.stopPropagation());
    slider.addEventListener('click', (e) => e.stopPropagation());
    slider.addEventListener('input', (e) => {
      e.stopPropagation();
      window.removeEventListener('pointerdown', unlockOnce);
      const level = Number(slider.value) / 100;
      const interactions = getInteractions?.();
      if (interactions?.hasActivePhone()) {
        interactions.setActiveVideoVolume(level);
      } else {
        audio.setVolume(level);
      }
      sync();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const interactions = getInteractions?.();
      if (interactions?.hasActivePhone()) {
        const cur = interactions.getActiveVideoVolume();
        interactions.setActiveVideoVolume(cur > 0 ? 0 : 0.85);
      } else {
        audio.toggleMute();
      }
      sync();
    }
  });

  sync();
  return { sync };
}

function applySceneColors(sceneCfg = {}) {
  const root = document.documentElement;
  if (sceneCfg.backgroundColor) {
    root.style.setProperty('--bg-color', sceneCfg.backgroundColor);
  }
  if (sceneCfg.glowColor) {
    const c = new THREE.Color(sceneCfg.glowColor);
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    root.style.setProperty('--bg-glow', `rgba(${r}, ${g}, ${b}, 0.36)`);
  }
}

async function init() {
  const config = await loadConfig();
  if (config.projectTitle) {
    document.title = config.projectTitle;
  }
  applySceneColors(config.scene);

  renderBrandLogos(config.logos);
  setupFullscreenButton();

  const container = document.getElementById('scene-container');
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  // Renderer (optimized for crisp visuals & smooth 60 FPS on laptop/integrated GPUs)
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  // Scene & Camera
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(config.scene?.backgroundColor || '#140b07', 0.042);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
  camera.position.set(0, 0.15, 7.6);

  // Warm Studio Environment Reflections (rich amber/caramel highlights on liquid & metal)
  scene.environment = createWarmCoffeeEnvironment(renderer);

  // Warm Cinematic Coffee Lighting
  const ambient = new THREE.AmbientLight('#4a2815', 0.9);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#ffdfb8', 2.4);
  keyLight.position.set(4.5, 5.5, 5.5);
  scene.add(keyLight);

  // Warm golden backlight to make the caramel/crema splash glow
  const rimLightLeft = new THREE.PointLight('#ff9a3c', 18, 16, 1.6);
  rimLightLeft.position.set(-4.2, 1.6, -1.8);
  scene.add(rimLightLeft);

  const rimLightRight = new THREE.PointLight('#e89948', 12, 14, 1.6);
  rimLightRight.position.set(4.2, -1.2, 1.8);
  scene.add(rimLightRight);

  const bottomWarmFill = new THREE.PointLight('#a64d19', 10, 12, 1.8);
  bottomWarmFill.position.set(0, -3.5, 2.5);
  scene.add(bottomWarmFill);

  // Master stage group for smooth mouse parallax
  const stage = new THREE.Group();
  scene.add(stage);

  // 1. Modular swappable theme (coffee liquid, roasted beans, particles)
  const theme = createTheme(config.theme, { scene, renderer, config });
  stage.add(theme.group);

  // 2. Orbiting 3D smartphones with crisp anisotropic VideoTexture
  const orbitSpeed = config.scene?.orbitSpeed ?? 0.24;
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const phoneOrbit = createPhoneOrbit(config.videos || [], orbitSpeed, maxAnisotropy);
  stage.add(phoneOrbit.group);

  // 3. Relaxing ambient music + active-audio volume slider
  const audio = createCoffeeAudio(config.audio);
  let interactions = null;
  const soundUi = setupSoundControl(audio, () => interactions);

  // 4. Phone selection, GSAP focus/return animations, and video playback
  interactions = createInteractions({
    camera,
    domElement: renderer.domElement,
    phoneOrbit,
    audio,
    onFocusChange: () => soundUi.sync(),
  });

  // Smooth mouse parallax
  const parallaxStrength = config.scene?.parallaxStrength ?? 0.55;
  const pointer = { x: 0, y: 0 };
  const smoothed = { x: 0, y: 0 };

  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  });

  // Crisp responsive resize & mobile-friendly 3D framing (desktop, tablet, portrait/landscape mobile)
  const baseFogDensity = 0.042;
  const applyResponsiveCamera = (w, h) => {
    const aspect = w / h;
    camera.aspect = aspect;
    const { radiusX, radiusZ } = phoneOrbit.setViewport(aspect);

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Ensure the full horizontal orbit width (radiusX + phone half-width + breathing margin) fits on narrow screens
    const orbitHalfSpan = radiusX + 0.82;
    const neededZForWidth = orbitHalfSpan / (Math.max(aspect, 0.35) * tanHalfFov) + radiusZ * 0.35;
    const targetCamZ = Math.max(7.6, Math.min(14.5, neededZForWidth));
    camera.position.z = targetCamZ;
    camera.updateProjectionMatrix();

    // Keep fog consistent when camera pulls back on tall portrait screens
    scene.fog.density = baseFogDensity * (7.6 / targetCamZ);
    interactions?.syncFocusedLayout?.();
  };

  const handleResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    applyResponsiveCamera(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
  };
  applyResponsiveCamera(width, height);
  window.addEventListener('resize', handleResize);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(handleResize).observe(container);
  }

  // Unified GSAP + Three.js render loop (single synced rAF per frame, zero timer jitter)
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((time, deltaTime) => {
    const delta = Math.min(deltaTime * 0.001, 0.05);
    const elapsed = time;

    theme.update(elapsed, delta);
    phoneOrbit.update(elapsed, delta);

    // Frame-rate independent smooth camera parallax (calmer while watching a selected video)
    const activeFactor = interactions.hasActivePhone() ? 0.18 : 1.0;
    const damp = 1 - Math.exp(-4.5 * delta);
    smoothed.x += (pointer.x * activeFactor - smoothed.x) * damp;
    smoothed.y += (pointer.y * activeFactor - smoothed.y) * damp;

    camera.position.x = smoothed.x * parallaxStrength * 0.85;
    camera.position.y = 0.15 - smoothed.y * parallaxStrength * 0.55;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  });

  // Hide loader smoothly
  const loader = document.getElementById('loader');
  if (loader) {
    setTimeout(() => loader.classList.add('hidden'), 280);
  }
}

init().catch((err) => {
  console.error('Error iniciando Coffee Orbit:', err);
});
