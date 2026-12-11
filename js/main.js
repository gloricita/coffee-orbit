/**
 * Coffee Orbit — Motor principal de la escena 3D
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';
import gsap from 'gsap';
import { createTheme, THEME_CATALOG, getThemeMeta } from './themes/index.js';
import { createPhoneOrbit } from './phones.js?v=4';
import { createCoffeeAudio } from './audio.js?v=5';
import { createInteractions } from './interactions.js?v=5';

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

function applySceneColors(sceneCfg = {}, scene = null) {
  const root = document.documentElement;
  if (sceneCfg.backgroundColor) {
    root.style.setProperty('--bg-color', sceneCfg.backgroundColor);
    if (scene?.fog) {
      scene.fog.color.set(sceneCfg.backgroundColor);
    }
  }
  if (sceneCfg.glowColor) {
    const c = new THREE.Color(sceneCfg.glowColor);
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    root.style.setProperty('--bg-glow', `rgba(${r}, ${g}, ${b}, 0.36)`);
  }
}

function setupThemeStudio({ initialTheme, initialColors, onSelectTheme, onColorsChange, onCustomFile }) {
  const panel = document.getElementById('theme-studio');
  const closeBtn = document.getElementById('btn-close-studio');
  const grid = document.getElementById('studio-themes');
  const bgInput = document.getElementById('studio-bg-color');
  const glowInput = document.getElementById('studio-glow-color');
  const fileInput = document.getElementById('studio-custom-file');
  const copyBtn = document.getElementById('btn-copy-config');
  if (!panel || !grid) return;

  let currentTheme = initialTheme;
  let currentBg = initialColors.backgroundColor;
  let currentGlow = initialColors.glowColor;
  let currentCustomName = '';

  const buttons = new Map();
  Object.values(THEME_CATALOG).forEach((entry) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'studio-theme-btn';
    btn.textContent = entry.label;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      currentTheme = entry.id;
      currentBg = entry.backgroundColor;
      currentGlow = entry.glowColor;
      if (bgInput) bgInput.value = currentBg;
      if (glowInput) glowInput.value = currentGlow;
      syncActive();
      onSelectTheme(entry.id, { backgroundColor: currentBg, glowColor: currentGlow });
    });
    grid.appendChild(btn);
    buttons.set(entry.id, btn);
  });

  const syncActive = () => {
    buttons.forEach((btn, id) => {
      btn.classList.toggle('is-active', id === currentTheme);
    });
  };

  if (bgInput) {
    bgInput.value = currentBg;
    bgInput.addEventListener('input', (e) => {
      e.stopPropagation();
      currentBg = bgInput.value;
      onColorsChange({ backgroundColor: currentBg, glowColor: currentGlow });
    });
  }

  if (glowInput) {
    glowInput.value = currentGlow;
    glowInput.addEventListener('input', (e) => {
      e.stopPropagation();
      currentGlow = glowInput.value;
      onColorsChange({ backgroundColor: currentBg, glowColor: currentGlow });
    });
  }

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      currentCustomName = file.name;
      currentTheme = 'custom';
      syncActive();
      const blobUrl = URL.createObjectURL(file);
      const isModel = /\.(glb|gltf)$/i.test(file.name);
      onCustomFile({ src: blobUrl, type: isModel ? 'model' : 'image' });
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const snippet = {
        theme: currentTheme,
        scene: {
          backgroundColor: currentBg,
          glowColor: currentGlow,
        },
        ...(currentTheme === 'custom' && currentCustomName
          ? { themeOptions: { custom: { src: `assets/custom/${currentCustomName}` } } }
          : {}),
      };
      try {
        await navigator.clipboard.writeText(JSON.stringify(snippet, null, 2));
        copyBtn.textContent = '¡Copiado!';
        setTimeout(() => {
          copyBtn.textContent = 'Copiar ajuste para config.json';
        }, 1600);
      } catch {
        copyBtn.textContent = 'Copia desde consola';
      }
    });
  }

  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.addEventListener('click', (e) => e.stopPropagation());

  const toggle = () => {
    panel.hidden = !panel.hidden;
  };
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      panel.hidden = true;
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 't' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      toggle();
    }
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get('panel') === '1' || params.get('edit') === '1') {
    panel.hidden = false;
  }

  syncActive();
}

async function init() {
  const config = await loadConfig();
  if (config.projectTitle) {
    document.title = config.projectTitle;
  }

  // Allow instant theme preview via URL query (?theme=stars, ?theme=petals, ?theme=color-lights, ?theme=custom)
  const urlParams = new URLSearchParams(window.location.search);
  const urlTheme = urlParams.get('theme');
  const activeThemeId = urlTheme && THEME_CATALOG[urlTheme] ? urlTheme : config.theme || 'coffee-steam';
  const themeMeta = getThemeMeta(activeThemeId);

  const initialBg = urlTheme
    ? urlParams.get('bg') || themeMeta.backgroundColor
    : config.scene?.backgroundColor || themeMeta.backgroundColor;
  const initialGlow = urlTheme
    ? urlParams.get('glow') || themeMeta.glowColor
    : config.scene?.glowColor || themeMeta.glowColor;

  applySceneColors({ backgroundColor: initialBg, glowColor: initialGlow });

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
  scene.fog = new THREE.FogExp2(initialBg, 0.042);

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

  // 1. Modular swappable theme (coffee, stars, petals, color-lights, or custom 3D model/image)
  let theme = createTheme(activeThemeId, { scene, renderer, config });
  stage.add(theme.group);

  let activeBlobUrl = null;
  const switchTheme = (nextThemeId, colors, customOverride = null) => {
    if (theme) {
      stage.remove(theme.group);
      theme.dispose?.();
    }
    if (activeBlobUrl && (!customOverride || customOverride.src !== activeBlobUrl)) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }
    if (customOverride?.src?.startsWith('blob:')) {
      activeBlobUrl = customOverride.src;
    }
    theme = createTheme(nextThemeId, { scene, renderer, config, customOverride });
    stage.add(theme.group);
    if (colors) {
      applySceneColors(colors, scene);
    }
  };

  setupThemeStudio({
    initialTheme: activeThemeId,
    initialColors: { backgroundColor: initialBg, glowColor: initialGlow },
    onSelectTheme: (themeId, colors) => switchTheme(themeId, colors),
    onColorsChange: (colors) => applySceneColors(colors, scene),
    onCustomFile: (customOverride) => switchTheme('custom', null, customOverride),
  });

  // 2. Orbiting 3D smartphones with crisp anisotropic VideoTexture
  const orbitSpeed = config.scene?.orbitSpeed ?? 0.24;
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const phoneOrbit = createPhoneOrbit(config.videos || [], orbitSpeed, maxAnisotropy);
  stage.add(phoneOrbit.group);

  // 3. Relaxing ambient music + active-audio volume slider
  const audio = createCoffeeAudio(config.audio);
  let interactions = null;
  const soundUi = setupSoundControl(audio, () => interactions);

  // 4. Phone selection, GSAP focus/return animations, and native video handoff (pauses WebGL during playback)
  let isRenderPaused = false;
  interactions = createInteractions({
    camera,
    domElement: renderer.domElement,
    phoneOrbit,
    audio,
    onFocusChange: () => soundUi.sync(),
    setRenderPaused: (paused) => {
      isRenderPaused = Boolean(paused);
    },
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

  // Unified GSAP + Three.js render loop (pauses cleanly while native video plays for 0% GPU contention)
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add((time, deltaTime) => {
    if (isRenderPaused) return;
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
  const loader = document.getElementById('loader');
  if (loader) {
    loader.innerHTML =
      '<div style="max-width:340px;padding:18px 22px;border-radius:16px;background:rgba(24,13,8,0.92);border:1px solid rgba(255,205,155,0.22);color:#f3e1cc;font:500 13px/1.5 system-ui,sans-serif;text-align:center;">No se pudo iniciar el escenario 3D en este navegador.<br><span style="opacity:0.75;font-size:12px;">Recarga la página o activa la aceleración de gráficos en Chrome.</span></div>';
  }
});
