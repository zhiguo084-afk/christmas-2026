/**
 * Zach's Christmas Blind-Box Night — Hardened 2.5D Story Timeline, Multi-CDN Loader & GPU Particle Engine
 */
(function () {
  'use strict';

  const TOTAL_DURATION_MS = 22800; // ~22.8s full animated invitation
  const GITHUB_REPO = 'zhiguo084-afk/christmas-2026';

  function getAssetCandidates(rawPath) {
    if (window.__INLINE_ASSETS__ && window.__INLINE_ASSETS__[rawPath]) {
      return [window.__INLINE_ASSETS__[rawPath]];
    }
    const cleanRel = rawPath.replace(/^\.\//, '');
    const list = [rawPath, `${rawPath}?r=1`];
    if (window.location && window.location.hostname && window.location.hostname.endsWith('github.io')) {
      list.push(`https://fastly.jsdelivr.net/gh/${GITHUB_REPO}@main/${cleanRel}`);
      list.push(`https://gcore.jsdelivr.net/gh/${GITHUB_REPO}@main/${cleanRel}`);
    }
    return list;
  }

  // DOM References
  const stageEl = document.getElementById('stage');
  const coverStage = document.getElementById('cover-stage');
  const coverImg = document.getElementById('cover-img');
  const videoStage = document.getElementById('video-stage');
  const hud = document.getElementById('hud');
  const progressFill = document.getElementById('progress-fill');
  const actIndicator = document.getElementById('act-indicator');
  const btnOpen = document.getElementById('btn-open');
  const openBtnText = document.getElementById('open-btn-text');
  const btnAudio = document.getElementById('btn-audio');
  const audioIcon = document.getElementById('audio-icon');
  const audioLabel = document.getElementById('audio-label');
  const btnReplay = document.getElementById('btn-replay');
  const btnFinaleAudio = document.getElementById('btn-finale-audio');
  const portalFlash = document.getElementById('portal-flash');
  const curtainOverlay = document.getElementById('curtain-overlay');
  const finaleCard = document.getElementById('finale-card');
  const soundToast = document.getElementById('sound-toast');
  const canvas = document.getElementById('fx-canvas');
  const ctx = canvas.getContext('2d');

  const scenes = {
    1: document.getElementById('scene-1'),
    2: document.getElementById('scene-2'),
    3: document.getElementById('scene-3'),
    4: document.getElementById('scene-4'),
  };

  const overlays = {
    1: document.getElementById('overlay-1'),
    2: document.getElementById('overlay-2'),
    3: document.getElementById('overlay-3'),
    4: document.getElementById('overlay-4'),
  };

  const audio = new window.ChristmasAudioEngine();

  // =========================================================================
  // Pre-rendered Golden Star Sprite (Eliminates per-frame trig on Low Power Mode)
  // =========================================================================
  const starSprite = document.createElement('canvas');
  starSprite.width = 32;
  starSprite.height = 32;
  (function buildStarSprite() {
    const sctx = starSprite.getContext('2d');
    const cx = 16;
    const cy = 16;
    const r = 7;
    sctx.translate(cx, cy);
    sctx.fillStyle = '#fff0b2';
    sctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const angle = (i * Math.PI) / 2;
      sctx.lineTo(Math.cos(angle) * r * 1.9, Math.sin(angle) * r * 1.9);
      sctx.lineTo(Math.cos(angle + Math.PI / 4) * r * 0.55, Math.sin(angle + Math.PI / 4) * r * 0.55);
    }
    sctx.closePath();
    sctx.fill();
  })();

  // =========================================================================
  // Canvas Particle System (DPR-capped for silky 30/60fps even on Low Power Mode)
  // =========================================================================
  const snowflakes = [];
  const sparkles = [];
  let stageW = 390;
  let stageH = 693;

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const maxDpr = window.innerWidth < 540 ? 1 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    stageW = Math.max(1, rect.width);
    stageH = Math.max(1, rect.height);
    canvas.width = Math.round(stageW * dpr);
    canvas.height = Math.round(stageH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initSnowflakes() {
    snowflakes.length = 0;
    const count = window.innerWidth < 540 ? 22 : 38;
    for (let i = 0; i < count; i += 1) {
      snowflakes.push({
        x: Math.random() * stageW,
        y: Math.random() * stageH,
        r: 1.2 + Math.random() * 2.6,
        vy: 16 + Math.random() * 26,
        vx: -8 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.52,
        isGold: Math.random() < 0.28,
      });
    }
  }

  function spawnSparkleBurst(cxRatio, cyRatio, count, speedScale = 1) {
    const cx = stageW * cxRatio;
    const cy = stageH * cyRatio;
    const actualCount = window.innerWidth < 540 ? Math.round(count * 0.75) : count;
    for (let i = 0; i < actualCount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (30 + Math.random() * 145) * speedScale;
      sparkles.push({
        x: cx + (Math.random() - 0.5) * 24,
        y: cy + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 1.8 + Math.random() * 3.4,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.85,
        star: Math.random() < 0.38,
      });
    }
  }

  let lastFxTime = performance.now();
  function renderParticles(now) {
    const dt = Math.min(0.05, (now - lastFxTime) / 1000);
    lastFxTime = now;

    ctx.clearRect(0, 0, stageW, stageH);

    // Ambient snow & gold dust
    for (let i = 0; i < snowflakes.length; i += 1) {
      const f = snowflakes[i];
      f.phase += dt * 1.6;
      f.x += (f.vx + Math.sin(f.phase) * 10) * dt;
      f.y += f.vy * dt;

      if (f.y > stageH + 10) {
        f.y = -10;
        f.x = Math.random() * stageW;
      }
      if (f.x < -10) f.x = stageW + 10;
      if (f.x > stageW + 10) f.x = -10;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.isGold
        ? `rgba(255, 224, 134, ${f.alpha})`
        : `rgba(255, 250, 245, ${f.alpha})`;
      ctx.fill();
    }

    // Burst sparkles using cached offscreen sprite
    for (let i = sparkles.length - 1; i >= 0; i -= 1) {
      const s = sparkles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparkles.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      const alpha = (1 - p) * 0.95;
      s.vy += 45 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.star) {
        const drawSize = s.size * (1 - p * 0.4) * 3.8;
        ctx.globalAlpha = alpha;
        ctx.drawImage(starSprite, s.x - drawSize * 0.5, s.y - drawSize * 0.5, drawSize, drawSize);
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 232, 148, ${alpha})`;
        ctx.fill();
      }
    }

    requestAnimationFrame(renderParticles);
  }

  // =========================================================================
  // Resilient Multi-CDN Preloader + GPU img.decode() + Retry Recovery
  // =========================================================================
  let isReadyToOpen = false;
  let isRetryMode = false;
  let hasOpened = false;
  let failedSceneImgs = [];

  function loadImgWithFallback(imgEl, rawPath, perAttemptTimeoutMs) {
    const candidates = getAssetCandidates(rawPath);

    return new Promise((resolve) => {
      let attempt = 0;

      function tryNext() {
        if (attempt >= candidates.length) {
          resolve(false);
          return;
        }
        const url = candidates[attempt];
        attempt += 1;
        let settled = false;

        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          imgEl.onload = null;
          imgEl.onerror = null;
          tryNext();
        }, perAttemptTimeoutMs);

        imgEl.onload = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (imgEl.naturalWidth <= 0) {
            tryNext();
            return;
          }
          if (typeof imgEl.decode === 'function') {
            imgEl.decode().catch(() => {}).finally(() => resolve(true));
          } else {
            resolve(true);
          }
        };

        imgEl.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          tryNext();
        };

        imgEl.src = url;
      }

      tryNext();
    });
  }

  function ensureCoverLoaded() {
    return new Promise((resolve) => {
      if (!coverImg) {
        resolve(true);
        return;
      }
      if (window.__INLINE_ASSETS__ && window.__INLINE_ASSETS__['./assets/cover_envelope.jpg']) {
        coverImg.src = window.__INLINE_ASSETS__['./assets/cover_envelope.jpg'];
      }
      if (coverImg.complete && coverImg.naturalWidth > 0) {
        resolve(true);
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(stallTimer);
        resolve(true);
      };
      const stallTimer = setTimeout(() => {
        if (done) return;
        done = true;
        loadImgWithFallback(coverImg, './assets/cover_envelope.jpg', 5500).then(() => resolve(true));
      }, 5500);

      coverImg.addEventListener('load', finish, { once: true });
      coverImg.addEventListener('error', () => {
        if (done) return;
        done = true;
        clearTimeout(stallTimer);
        loadImgWithFallback(coverImg, './assets/cover_envelope.jpg', 5500).then(() => resolve(true));
      }, { once: true });
    });
  }

  async function runPreload(targetSceneImgs) {
    const sceneImgs = targetSceneImgs || Array.from(document.querySelectorAll('.scene-img[data-src]'));
    const includeCover = !targetSceneImgs;
    const includeBgm = !audio.isPreloaded;
    const total = sceneImgs.length + (includeCover ? 1 : 0) + (includeBgm ? 1 : 0);
    let loadedCount = 0;

    isReadyToOpen = false;
    isRetryMode = false;
    btnOpen.disabled = true;
    coverStage.classList.remove('is-ready');

    function updateProgress() {
      const pct = Math.min(100, Math.round((loadedCount / Math.max(1, total)) * 100));
      openBtnText.textContent = `正在加载圣诞惊喜 ${pct}%`;
    }

    updateProgress();

    if (includeCover) {
      await ensureCoverLoaded();
      loadedCount += 1;
      updateProgress();
    }

    const bgmPromise = includeBgm
      ? audio.preloadBgm(getAssetCandidates('./assets/bgm.m4a')).finally(() => {
          loadedCount += 1;
          updateProgress();
        })
      : Promise.resolve();

    const failed = [];
    for (let i = 0; i < sceneImgs.length; i += 2) {
      const batch = sceneImgs.slice(i, i + 2);
      const results = await Promise.all(
        batch.map(async (imgEl) => {
          const ok = await loadImgWithFallback(imgEl, imgEl.getAttribute('data-src'), 5500);
          loadedCount += 1;
          updateProgress();
          return { imgEl, ok };
        })
      );
      results.forEach((r) => {
        if (!r.ok) failed.push(r.imgEl);
      });
    }

    await bgmPromise;
    failedSceneImgs = failed;

    if (failed.length > 0) {
      isRetryMode = true;
      btnOpen.disabled = false;
      openBtnText.textContent = '网络较慢 · 点此重试加载';
      return;
    }

    isReadyToOpen = true;
    btnOpen.disabled = false;
    coverStage.classList.add('is-ready');
    openBtnText.textContent = '轻触拆开邀请函';
  }

  // =========================================================================
  // Audio Button Sync & Auto-Recovery
  // =========================================================================
  let soundToastTimer = null;

  function showSoundToast() {
    if (!soundToast || audio.isMuted || audio.needsUnlock) return;
    soundToast.classList.add('is-visible');
    if (soundToastTimer) clearTimeout(soundToastTimer);
    soundToastTimer = setTimeout(() => {
      soundToast.classList.remove('is-visible');
    }, 3400);
  }

  function syncAudioUI() {
    const muted = audio.isMuted;
    const blocked = audio.needsUnlock && !muted;
    btnAudio.classList.toggle('needs-unlock', blocked);

    if (blocked) {
      audioIcon.textContent = '👆';
      audioLabel.textContent = '点此开启音乐';
      btnFinaleAudio.textContent = '👆 点此开启音乐';
      return;
    }

    audioIcon.textContent = muted ? '🔇' : '🎵';
    audioLabel.textContent = muted ? '已静音' : '音乐开';
    btnFinaleAudio.textContent = muted ? '🔇 音乐：关闭' : '🎵 音乐：开启';
  }

  audio.onUnlockStateChange = () => {
    syncAudioUI();
  };

  function handleAudioToggle() {
    audio.toggleMute();
    syncAudioUI();
  }

  btnAudio.addEventListener('click', handleAudioToggle);
  btnFinaleAudio.addEventListener('click', handleAudioToggle);

  // Recover audio automatically on WeChat bridge ready, returning from background, or any tap if paused
  document.addEventListener('WeixinJSBridgeReady', () => {
    audio.tryResumeIfPaused();
  }, false);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      audio.tryResumeIfPaused();
    }
  });

  videoStage.addEventListener('touchstart', () => {
    audio.tryResumeIfPaused();
  }, { passive: true });

  videoStage.addEventListener('click', () => {
    audio.tryResumeIfPaused();
  });

  // =========================================================================
  // Timeline Story Engine (Zero-reflow GPU scaleX progress bar)
  // =========================================================================
  let timelineRaf = null;
  let timelineStart = 0;
  let triggeredCues = new Set();

  function setProgress(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    progressFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
  }

  function triggerPortalFlash() {
    portalFlash.classList.remove('is-flashing');
    void portalFlash.offsetWidth;
    portalFlash.classList.add('is-flashing');
  }

  function showScene(actNum) {
    Object.keys(scenes).forEach((k) => {
      const num = Number(k);
      const el = scenes[num];
      if (num === actNum) {
        el.classList.remove('is-leaving');
        const img = el.querySelector('.scene-img');
        if (img) {
          img.style.animation = 'none';
          void img.offsetWidth;
          img.style.animation = '';
        }
        el.classList.add('is-active');
      } else if (el.classList.contains('is-active')) {
        el.classList.remove('is-active');
        el.classList.add('is-leaving');
      } else {
        el.classList.remove('is-leaving');
      }
    });
  }

  function showOverlay(actNum) {
    Object.keys(overlays).forEach((k) => {
      const num = Number(k);
      overlays[num].classList.toggle('is-visible', num === actNum);
    });
  }

  function resetTimelineUI() {
    triggeredCues.clear();
    setProgress(0);
    finaleCard.classList.remove('is-visible');
    curtainOverlay.classList.remove('is-revealing', 'is-open');
    portalFlash.classList.remove('is-flashing');
    if (soundToast) soundToast.classList.remove('is-visible');
    Object.values(scenes).forEach((el) => el.classList.remove('is-active', 'is-leaving'));
    Object.values(overlays).forEach((el) => el.classList.remove('is-visible'));
  }

  function runCue(id, fn) {
    if (triggeredCues.has(id)) return;
    triggeredCues.add(id);
    fn();
  }

  function stepTimeline(now) {
    const elapsed = now - timelineStart;
    setProgress(elapsed / TOTAL_DURATION_MS);

    // ACT 1: Intro (0.0s - 4.8s)
    runCue('act1-start', () => {
      actIndicator.textContent = '序章 · 圣诞之约';
      showScene(1);
      spawnSparkleBurst(0.38, 0.56, 26, 0.9);
      showSoundToast();
    });

    if (elapsed >= 450) {
      runCue('act1-text', () => {
        showOverlay(1);
      });
    }

    // ACT 2: Gift 1 - Blind Box Rule (4.8s - 10.6s)
    if (elapsed >= 4700) {
      runCue('act2-flash', () => {
        triggerPortalFlash();
        audio.playTransition();
        spawnSparkleBurst(0.5, 0.5, 36, 1.15);
      });
    }
    if (elapsed >= 4900) {
      runCue('act2-start', () => {
        actIndicator.textContent = '礼遇一 · 入场暗号';
        showScene(2);
        showOverlay(0);
      });
    }
    if (elapsed >= 5800) {
      runCue('act2-gift', () => {
        audio.playGiftPop();
        spawnSparkleBurst(0.66, 0.56, 44, 1.1);
        showOverlay(2);
      });
    }

    // ACT 3: Gift 2 - Feast & Drinks (10.6s - 16.6s)
    if (elapsed >= 10500) {
      runCue('act3-flash', () => {
        triggerPortalFlash();
        audio.playTransition();
        spawnSparkleBurst(0.5, 0.5, 34, 1.1);
      });
    }
    if (elapsed >= 10700) {
      runCue('act3-start', () => {
        actIndicator.textContent = '礼遇二 · 夜宴时光';
        showScene(3);
        showOverlay(0);
      });
    }
    if (elapsed >= 11600) {
      runCue('act3-gift', () => {
        audio.playGiftPop();
        spawnSparkleBurst(0.48, 0.56, 44, 1.1);
        showOverlay(3);
      });
    }

    // ACT 4: Gift 3 - Time & Location + Curtain Finale (16.6s - 22.8s)
    if (elapsed >= 16400) {
      runCue('act4-curtain', () => {
        curtainOverlay.classList.add('is-revealing');
        curtainOverlay.classList.remove('is-open');
        audio.playTransition();
      });
    }
    if (elapsed >= 16650) {
      runCue('act4-start', () => {
        actIndicator.textContent = '礼遇三 · 赴约坐标';
        showScene(4);
        showOverlay(0);
        requestAnimationFrame(() => {
          curtainOverlay.classList.add('is-open');
        });
      });
    }
    if (elapsed >= 17500) {
      runCue('act4-gift', () => {
        audio.playGiftPop();
        spawnSparkleBurst(0.64, 0.64, 48, 1.2);
        showOverlay(4);
      });
    }

    // FINAL KEEPSAKE CARD (20.8s+)
    if (elapsed >= 20800) {
      runCue('act4-finale-card', () => {
        actIndicator.textContent = '🎄 Zach 敬候光临';
        curtainOverlay.classList.remove('is-revealing');
        showOverlay(0);
        finaleCard.classList.add('is-visible');
        audio.playFinale();
        spawnSparkleBurst(0.5, 0.45, 52, 1.25);
      });
    }

    if (elapsed < TOTAL_DURATION_MS) {
      timelineRaf = requestAnimationFrame(stepTimeline);
    } else {
      setProgress(1);
      timelineRaf = null;
    }
  }

  function startPlayback() {
    if (timelineRaf) {
      cancelAnimationFrame(timelineRaf);
      timelineRaf = null;
    }
    resetTimelineUI();
    videoStage.classList.remove('hidden');
    hud.classList.remove('hidden');
    timelineStart = performance.now();
    timelineRaf = requestAnimationFrame(stepTimeline);
  }

  // =========================================================================
  // Cover Open (Button OR Envelope Star Seal) & Replay Handlers
  // =========================================================================
  function openInvitation() {
    if (hasOpened) return;
    if (isRetryMode) {
      runPreload(failedSceneImgs.length > 0 ? failedSceneImgs : null);
      return;
    }
    if (!isReadyToOpen || btnOpen.disabled) return;

    hasOpened = true;
    // Synchronous audio unlock on the very first lines of user gesture!
    audio.start();
    audio.playUnseal();
    syncAudioUI();

    spawnSparkleBurst(0.5, 0.52, 54, 1.3);
    coverStage.classList.add('is-opening');

    setTimeout(() => {
      coverStage.classList.add('hidden');
      startPlayback();
    }, 520);
  }

  btnOpen.addEventListener('click', (e) => {
    e.stopPropagation();
    openInvitation();
  });

  // Also allow tapping directly on the envelope / golden star seal once loaded
  coverStage.addEventListener('click', () => {
    if (isReadyToOpen || isRetryMode) {
      openInvitation();
    }
  });

  btnReplay.addEventListener('click', () => {
    audio.restartBgm();
    audio.playUnseal();
    syncAudioUI();
    spawnSparkleBurst(0.5, 0.5, 36, 1.1);
    startPlayback();
  });

  // Boot
  resizeCanvas();
  initSnowflakes();
  window.addEventListener('resize', () => {
    resizeCanvas();
    initSnowflakes();
  });
  requestAnimationFrame(renderParticles);
  runPreload();
})();
