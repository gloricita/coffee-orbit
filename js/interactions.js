/**
 * Coffee Orbit — Interacción de teléfonos 3D y transiciones GSAP
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

import * as THREE from 'three';
import gsap from 'gsap';

export function createInteractions({ camera, domElement, phoneOrbit, audio, onFocusChange }) {
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  let activeItem = null;
  let hoveredItem = null;
  let isTransitioning = false;
  let activeVideoVolume = 0.85;

  const closeBtn = document.getElementById('btn-close-video');
  const videoCaption = document.getElementById('video-caption');
  const captionTitle = document.getElementById('caption-title');
  const captionSubtitle = document.getElementById('caption-subtitle');

  function updatePointer(event) {
    const rect = domElement.getBoundingClientRect();
    pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  // Raycast ONLY against the 3 simple 12-triangle hitboxes (100x faster than ExtrudeGeometry)
  const hitMeshes = phoneOrbit.items.map((item) => item.hitMesh);

  function getHitItem(event) {
    updatePointer(event);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return null;
    const idx = hits[0].object.userData.phoneIndex;
    return phoneOrbit.items[idx] || null;
  }

  function showFocusHud(config) {
    if (closeBtn) closeBtn.classList.add('visible');
    if (videoCaption && config) {
      if (captionTitle) captionTitle.textContent = config.title || '';
      if (captionSubtitle) captionSubtitle.textContent = config.subtitle || '';
      videoCaption.classList.toggle('visible', Boolean(config.title || config.subtitle));
    }
  }

  function hideFocusHud() {
    if (closeBtn) closeBtn.classList.remove('visible');
    if (videoCaption) videoCaption.classList.remove('visible');
  }

  function focusPhone(item) {
    if (isTransitioning || activeItem === item) return;

    // If another phone is active, return it first
    if (activeItem) {
      returnToOrbit(() => focusPhone(item));
      return;
    }

    isTransitioning = true;
    activeItem = item;
    item.inOrbit = false;
    item.isFocused = true;
    domElement.style.cursor = 'default';

    // Gently duck ambient coffee liquid sound so video audio takes center stage
    audio?.setDucked(true);

    // Prepare selected video: restart from 0, unmute at current video volume, play once
    const video = item.videoEl;
    video.loop = false;
    video.volume = activeVideoVolume;
    video.muted = activeVideoVolume <= 0;
    video.currentTime = 0;
    video.play().catch(() => {
      // Fallback if browser requires muted playback
      video.muted = true;
      video.play().catch(() => {});
    });
    onFocusChange?.(true);

    const onEnded = () => {
      if (activeItem === item) {
        returnToOrbit();
      }
    };
    item._onEnded = onEnded;
    video.addEventListener('ended', onEnded, { once: true });

    // Responsive focus distance relative to live camera Z & aspect ratio so the phone always fits cleanly
    const getFocusPose = () => {
      const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const aspect = Math.max(camera.aspect || 1, 0.35);
      // Fit phone height (~2.38) inside ~70% of viewport height and width (~1.16) inside ~76% of viewport width
      const distForHeight = 2.38 / (2 * tanHalfFov * 0.70);
      const distForWidth = 1.16 / (2 * tanHalfFov * aspect * 0.76);
      const dist = Math.max(4.45, distForHeight, distForWidth);
      const targetZ = camera.position.z - dist;
      const targetY = aspect < 0.85 ? 0.14 : 0.08;
      return { targetZ, targetY, targetScale: 1.0 };
    };

    const { targetZ, targetY, targetScale } = getFocusPose();

    gsap.killTweensOf([item.group.position, item.group.rotation, item.group.scale]);

    const tl = gsap.timeline({
      defaults: { duration: 0.95, ease: 'power3.inOut' },
      onComplete: () => {
        isTransitioning = false;
      },
    });

    // Bring selected phone front and center
    tl.to(item.group.position, { x: 0, y: targetY, z: targetZ }, 0);
    tl.to(item.group.rotation, { x: 0, y: 0, z: 0 }, 0);
    tl.to(item.group.scale, { x: targetScale, y: targetScale, z: targetScale }, 0);

    // Gently push non-selected phones into subtle background presence
    phoneOrbit.items.forEach((other) => {
      if (other !== item) {
        gsap.to(other, {
          depthOffset: -1.6,
          scaleMultiplier: 0.76,
          duration: 0.85,
          ease: 'power2.out',
        });
      }
    });

    showFocusHud(item.config);
  }

  function returnToOrbit(onCompleteCallback) {
    if (!activeItem || isTransitioning) return;

    isTransitioning = true;
    const item = activeItem;
    activeItem = null;
    item.isFocused = false;
    hideFocusHud();

    // Clean up ended listener & pause video on crisp cover frame while back in orbit
    const video = item.videoEl;
    if (item._onEnded) {
      video.removeEventListener('ended', item._onEnded);
      item._onEnded = null;
    }
    video.pause();
    video.muted = true;
    video.loop = false;
    if (video.duration > 0.4) {
      try {
        video.currentTime = 0.25;
      } catch {
        // ignore if not seekable
      }
    }

    // Restore subtle coffee ambient sound
    audio?.setDucked(false);
    onFocusChange?.(false);

    // Animate smoothly back to the phone's live orbital slot
    const target = phoneOrbit.getOrbitTransform(item);
    gsap.killTweensOf([item.group.position, item.group.rotation, item.group.scale]);

    const tl = gsap.timeline({
      defaults: { duration: 0.85, ease: 'power3.inOut' },
      onComplete: () => {
        item.inOrbit = true;
        isTransitioning = false;
        if (typeof onCompleteCallback === 'function') {
          onCompleteCallback();
        }
      },
    });

    tl.to(item.group.position, { x: target.x, y: target.y, z: target.z }, 0);
    tl.to(item.group.rotation, { x: target.rx, y: target.ry, z: target.rz }, 0);
    tl.to(item.group.scale, { x: 1, y: 1, z: 1 }, 0);

    // Restore other phones to full orbital prominence
    phoneOrbit.items.forEach((other) => {
      gsap.to(other, {
        depthOffset: 0,
        scaleMultiplier: 1,
        duration: 0.8,
        ease: 'power2.out',
      });
    });
  }

  // Hover feedback
  domElement.addEventListener('pointermove', (e) => {
    if (isTransitioning) return;
    const hit = getHitItem(e);

    if (hit !== hoveredItem) {
      if (hoveredItem && hoveredItem !== activeItem) {
        hoveredItem.isHovered = false;
        gsap.to(hoveredItem, { hoverScale: 1, duration: 0.25, ease: 'power2.out' });
      }
      hoveredItem = hit;
      if (hoveredItem && hoveredItem !== activeItem) {
        hoveredItem.isHovered = true;
        gsap.to(hoveredItem, { hoverScale: 1.055, duration: 0.25, ease: 'power2.out' });
      }
    }

    if (activeItem) {
      domElement.style.cursor = hit === activeItem ? 'default' : 'pointer';
    } else {
      domElement.style.cursor = hit ? 'pointer' : 'default';
    }
  });

  // Click to select phone OR click outside to return to orbit
  domElement.addEventListener('click', (e) => {
    const hit = getHitItem(e);
    if (hit) {
      if (hit !== activeItem) {
        focusPhone(hit);
      }
    } else if (activeItem) {
      returnToOrbit();
    }
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => returnToOrbit());
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeItem) {
      returnToOrbit();
    }
  });

  function setActiveVideoVolume(level) {
    activeVideoVolume = Math.max(0, Math.min(1, level));
    if (activeItem) {
      activeItem.videoEl.volume = activeVideoVolume;
      activeItem.videoEl.muted = activeVideoVolume <= 0;
    }
  }

  function getActiveVideoVolume() {
    return activeVideoVolume;
  }

  function syncFocusedLayout() {
    if (!activeItem || isTransitioning) return;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = Math.max(camera.aspect || 1, 0.35);
    const distForHeight = 2.38 / (2 * tanHalfFov * 0.70);
    const distForWidth = 1.16 / (2 * tanHalfFov * aspect * 0.76);
    const dist = Math.max(4.45, distForHeight, distForWidth);
    activeItem.group.position.z = camera.position.z - dist;
    activeItem.group.position.y = aspect < 0.85 ? 0.14 : 0.08;
  }

  return {
    focusPhone,
    returnToOrbit,
    hasActivePhone: () => Boolean(activeItem),
    setActiveVideoVolume,
    getActiveVideoVolume,
    syncFocusedLayout,
  };
}
