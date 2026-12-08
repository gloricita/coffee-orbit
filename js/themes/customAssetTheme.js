/**
 * Coffee Orbit — Tema "custom" (Modelo 3D .glb/.gltf o imagen .png/.webp/.svg flotando en 3D)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function isModelPath(src = '', explicitType = '') {
  if (explicitType === 'model') return true;
  if (explicitType === 'image') return false;
  return /\.(glb|gltf)(\?|#|$)/i.test(src);
}

function createSoftSparkleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 245, 225, 0.9)');
  grad.addColorStop(0.5, 'rgba(255, 210, 165, 0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Normalizes a loaded GLTF scene so it is centered at (0,0,0) with max dimension = 1.
 */
function normalizeModel(root) {
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 1 / maxDim;
  root.position.sub(center);
  root.scale.multiplyScalar(scale);
  wrapper.add(root);
  return wrapper;
}

export function createCustomAssetTheme({ config, customOverride } = {}) {
  const group = new THREE.Group();
  group.name = 'CustomAssetThemeGroup';

  const opts = {
    ...(config?.themeOptions?.custom || {}),
    ...(customOverride || {}),
  };

  const assetSrc = opts.src || '';
  const assetType = opts.type || ''; // 'model' | 'image' | '' (auto-detect)
  const count = Math.max(4, Math.min(36, opts.count || 16));
  const baseItemScale = opts.scale || 0.72;
  const spin3D = opts.spin !== false;

  const itemsHolder = new THREE.Group();
  group.add(itemsHolder);

  const floaters = [];
  const disposables = [];
  let isDisposed = false;

  function populateOrbit(createInstanceFn, isFlatImage = false) {
    if (isDisposed) return;
    itemsHolder.clear();
    floaters.length = 0;

    for (let i = 0; i < count; i++) {
      const obj = createInstanceFn(i);
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.35;
      const radius = 1.6 + (i % 5) * 0.56;
      const baseY = ((i % 7) - 3) * 0.62;
      const baseZ = Math.sin(angle * 1.85 + i) * 1.8 - 0.45;
      const scale = baseItemScale * (0.68 + ((i * 31) % 10) * 0.068);

      obj.position.set(Math.cos(angle) * radius, baseY, baseZ);
      obj.scale.setScalar(scale);
      if (!isFlatImage) {
        obj.rotation.set(i * 0.5, i * 0.85, i * 0.25);
      } else {
        obj.rotation.set(0, 0, ((i % 5) - 2) * 0.14);
      }

      itemsHolder.add(obj);
      floaters.push({
        obj,
        baseX: Math.cos(angle) * radius,
        baseY,
        baseZ,
        phase: i * 0.85,
        speed: 0.3 + (i % 4) * 0.1,
        rotSpeedY: 0.28 + (i % 4) * 0.1,
        rotSpeedX: 0.14 + (i % 3) * 0.07,
        isFlatImage,
      });
    }
  }

  function populateFallbackGems() {
    const geo = new THREE.OctahedronGeometry(0.32, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.accentColor || '#e8b574'),
      metalness: 0.78,
      roughness: 0.22,
      envMapIntensity: 1.6,
    });
    disposables.push(geo, mat);
    populateOrbit(() => new THREE.Mesh(geo, mat), false);
  }

  if (assetSrc) {
    if (isModelPath(assetSrc, assetType)) {
      const loader = new GLTFLoader();
      loader.load(
        assetSrc,
        (gltf) => {
          if (isDisposed) return;
          const prototype = normalizeModel(gltf.scene);
          populateOrbit(() => prototype.clone(true), false);
        },
        undefined,
        () => {
          if (!isDisposed) populateFallbackGems();
        }
      );
    } else {
      const texLoader = new THREE.TextureLoader();
      texLoader.load(
        assetSrc,
        (tex) => {
          if (isDisposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          const img = tex.image;
          const aspect = img && img.width && img.height ? img.width / img.height : 1;
          const w = aspect >= 1 ? 0.95 : 0.95 * aspect;
          const h = aspect >= 1 ? 0.95 / aspect : 0.95;

          const planeGeo = new THREE.PlaneGeometry(w, h);
          const planeMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.03,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
          disposables.push(tex, planeGeo, planeMat);
          populateOrbit(() => new THREE.Mesh(planeGeo, planeMat), true);
        },
        undefined,
        () => {
          if (!isDisposed) populateFallbackGems();
        }
      );
    }
  } else {
    populateFallbackGems();
  }

  // Subtle ambient dust particles
  const dustCount = 70;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9.5;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 7.0;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 5.5 - 0.6;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparkTex = createSoftSparkleTexture();
  const dustMat = new THREE.PointsMaterial({
    size: 0.1,
    map: sparkTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);
  disposables.push(dustGeo, sparkTex, dustMat);

  function update(elapsed) {
    floaters.forEach((f) => {
      f.obj.position.x = f.baseX + Math.sin(elapsed * f.speed + f.phase) * 0.16;
      f.obj.position.y = f.baseY + Math.cos(elapsed * f.speed * 0.85 + f.phase) * 0.16;

      if (f.isFlatImage) {
        // Gentle 3D sway while keeping the image clearly facing the viewer
        f.obj.rotation.y = Math.sin(elapsed * 0.55 + f.phase) * 0.35;
        f.obj.rotation.z = Math.cos(elapsed * 0.45 + f.phase) * 0.12;
      } else if (spin3D) {
        f.obj.rotation.y += 0.006 * f.rotSpeedY;
        f.obj.rotation.x += 0.003 * f.rotSpeedX;
      }
    });
    dust.rotation.y = elapsed * 0.02;
  }

  function dispose() {
    isDisposed = true;
    disposables.forEach((d) => d.dispose?.());
  }

  return { group, update, dispose };
}
