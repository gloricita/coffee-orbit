/**
 * Coffee Orbit — Música ambiental suave estilo café lounge (piano eléctrico Rhodes en Web Audio API + soporte MP3 opcional)
 * Idea creativa y desarrollo: Lozano en conjunto con Devin.
 */

export function createCoffeeAudio(audioConfig = {}) {
  // Normalized slider level (0..1); default ~0.35 so user has plenty of headroom to turn it up
  let volumeLevel = Math.max(0, Math.min(1, audioConfig.volume != null ? audioConfig.volume * 2.2 : 0.35));
  let enabled = audioConfig.enabled !== false;
  let isUnlocked = false;
  let isMuted = false;
  let isDucked = false;

  let ctx = null;
  let masterGain = null;
  let musicBus = null;
  let loopTimer = null;
  let barIndex = 0;

  // Optional external MP3 if user places a custom file at config.audio.src
  let customAudio = null;
  let usingCustomFile = false;

  // Soft café-lounge jazz chord progression (Dm9 -> G13 -> Cmaj9 -> Am9)
  const PROGRESSION = [
    {
      chord: [146.83, 220.00, 261.63, 329.63, 349.23], // Dm9
      melody: [
        { beat: 0.5, freq: 523.25, dur: 1.5, vel: 0.55 },
        { beat: 2.0, freq: 659.25, dur: 1.4, vel: 0.45 },
        { beat: 3.0, freq: 587.33, dur: 1.2, vel: 0.4 },
      ],
    },
    {
      chord: [196.00, 246.94, 293.66, 329.63, 349.23], // G13
      melody: [
        { beat: 0.75, freq: 493.88, dur: 1.5, vel: 0.5 },
        { beat: 2.25, freq: 587.33, dur: 1.6, vel: 0.45 },
      ],
    },
    {
      chord: [130.81, 196.00, 246.94, 293.66, 329.63], // Cmaj9
      melody: [
        { beat: 0.5, freq: 659.25, dur: 1.7, vel: 0.55 },
        { beat: 2.0, freq: 587.33, dur: 1.2, vel: 0.42 },
        { beat: 3.0, freq: 523.25, dur: 1.4, vel: 0.48 },
      ],
    },
    {
      chord: [110.00, 196.00, 246.94, 261.63, 329.63], // Am9
      melody: [
        { beat: 0.5, freq: 493.88, dur: 1.6, vel: 0.48 },
        { beat: 2.5, freq: 440.00, dur: 1.8, vel: 0.44 },
      ],
    },
  ];

  function playRhodesNote(freq, startTime, duration, velocity = 0.5) {
    if (!ctx || !musicBus) return;

    const noteGain = ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(velocity * 0.22, startTime + 0.035);
    noteGain.gain.exponentialRampToValueAtTime(velocity * 0.08, startTime + duration * 0.45);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    // Warm electric-piano fundamental
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(freq, startTime);

    // Delicate Rhodes bell tine (soft 2nd/3rd harmonic that decays quickly)
    const tine = ctx.createOscillator();
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(freq * 2, startTime);

    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(velocity * 0.06, startTime);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.min(0.45, duration * 0.35));

    body.connect(noteGain);
    tine.connect(tineGain);
    tineGain.connect(noteGain);
    noteGain.connect(musicBus);

    body.start(startTime);
    tine.start(startTime);
    body.stop(startTime + duration + 0.05);
    tine.stop(startTime + duration + 0.05);
  }

  function scheduleBar() {
    if (!ctx || ctx.state === 'closed') return;
    const beatSec = 0.92; // Relaxed ~65 BPM
    const barSec = beatSec * 4;

    if (ctx.state === 'running' && !isMuted) {
      const now = ctx.currentTime + 0.05;
      const bar = PROGRESSION[barIndex % PROGRESSION.length];

      // Gentle arpeggiated warm chord strum
      bar.chord.forEach((freq, idx) => {
        playRhodesNote(freq, now + idx * 0.075, barSec * 0.95, 0.36);
      });

      // Soft melodic phrases floating over the chord
      bar.melody.forEach((n) => {
        playRhodesNote(n.freq, now + n.beat * beatSec, n.dur * beatSec, n.vel);
      });

      barIndex = (barIndex + 1) % PROGRESSION.length;
    }

    loopTimer = setTimeout(scheduleBar, barSec * 1000);
  }

  function buildLoungeMusic() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);

    // Warm low-pass filter so piano tone is mellow and intimate
    const warmFilter = ctx.createBiquadFilter();
    warmFilter.type = 'lowpass';
    warmFilter.frequency.value = 1850;
    warmFilter.Q.value = 0.5;
    warmFilter.connect(masterGain);

    // Subtle soft echo / room ambience delay
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.38;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.26;

    musicBus = ctx.createGain();
    musicBus.gain.value = 1.0;

    musicBus.connect(warmFilter);
    musicBus.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wetGain);
    wetGain.connect(warmFilter);
  }

  function startSchedulerIfNeeded() {
    if (!loopTimer && ctx && ctx.state === 'running') {
      scheduleBar();
    }
  }

  function applyGain(fadeSec = 0.35) {
    const effective = !enabled || isMuted || !isUnlocked || volumeLevel <= 0
      ? 0
      : isDucked
        ? volumeLevel * 0.12
        : volumeLevel;

    if (usingCustomFile && customAudio) {
      customAudio.volume = Math.max(0, Math.min(1, effective));
      if (effective > 0 && customAudio.paused) {
        customAudio.play().catch(() => {});
      } else if (effective === 0 && !customAudio.paused) {
        customAudio.pause();
      }
      return;
    }

    if (ctx && masterGain) {
      // Scale synthesized Rhodes bus cleanly up to 0.85 gain at 100% slider
      const synthGain = effective * 0.85;
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(synthGain, now, Math.max(0.03, fadeSec * 0.3));
    }
  }

  let checkedCustomFile = false;

  async function trySwitchToCustomAudioFile() {
    if (checkedCustomFile || !audioConfig.src) return;
    checkedCustomFile = true;
    try {
      const res = await fetch(audioConfig.src, { method: 'HEAD' });
      if (!res.ok) return;
      customAudio = new Audio(audioConfig.src);
      customAudio.loop = true;
      customAudio.volume = 0;
      usingCustomFile = true;
      // Fade out synthesized music and switch to user's custom MP3
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      }
      applyGain(0.5);
    } catch {
      // No custom MP3 present; continue with built-in lounge piano
    }
  }

  function unlock() {
    if (!enabled) return Promise.resolve();
    isUnlocked = true;

    // CRITICAL: Create & resume AudioContext SYNCHRONOUSLY inside the user click/tap gesture
    // (never after an async network fetch, otherwise Chrome blocks audio on remote hosts like GitHub Pages)
    if (!usingCustomFile) {
      buildLoungeMusic();
    }

    if (ctx && ctx.state === 'suspended') {
      return ctx
        .resume()
        .then(() => {
          startSchedulerIfNeeded();
          applyGain(0.6);
          trySwitchToCustomAudioFile();
        })
        .catch(() => {});
    }

    startSchedulerIfNeeded();
    applyGain(0.6);
    trySwitchToCustomAudioFile();
    return Promise.resolve();
  }

  function setDucked(ducked) {
    isDucked = ducked;
    applyGain(0.4);
  }

  function setVolume(level) {
    volumeLevel = Math.max(0, Math.min(1, level));
    if (volumeLevel > 0) {
      isMuted = false;
      if (!isUnlocked) {
        unlock();
        return;
      }
    } else {
      isMuted = true;
    }
    applyGain(0.12);
  }

  function getVolume() {
    return isMuted ? 0 : volumeLevel;
  }

  function toggleMute() {
    if (!isUnlocked) {
      isMuted = false;
      if (volumeLevel <= 0) volumeLevel = 0.35;
      unlock();
      return !isMuted;
    }
    isMuted = !isMuted;
    if (!isMuted && volumeLevel <= 0) volumeLevel = 0.35;
    applyGain(0.25);
    return !isMuted;
  }

  function isActive() {
    return enabled && isUnlocked && !isMuted && volumeLevel > 0;
  }

  function dispose() {
    if (loopTimer) clearTimeout(loopTimer);
    if (customAudio) {
      customAudio.pause();
      customAudio = null;
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    unlock,
    setDucked,
    setVolume,
    getVolume,
    toggleMute,
    isActive,
    dispose,
  };
}
