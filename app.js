/**
 * Zach's Christmas Blind-Box Night — Interactive 2.5D Story Timeline & Particle Engine
 */
(function () {
  'use strict';

  const TOTAL_DURATION_MS = 22800; // ~22.8s full animated invitation

  function resolveAssetUrl(path) {
    return (window.__INLINE_ASSETS__ && window.__INLINE_ASSETS__[path]) || path;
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
  // Canvas Particle System (Snowflakes + Golden Fairy Sparkles)
  // =========================================================================
  const snowflakes = [];
  const sparkles = [];
  let stageW = 390;
  let stageH = 693;

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const maxDpr = window.innerWidth < 540 ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    stageW = Math.max(1, rect.width);
    stageH = Math.max(1, rect.height);
    canvas.width = Math.round(stageW * dpr);
    canvas.height = Math.round(stageH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initSnowflakes() {
    snowflakes.length = 0;
    const count = window.innerWidth < 540 ? 24 : 40;
    for (let i = 0; i < count; i++) {
      snowflakes.push({
        x: Math.random() * stageW,
        y: Math.random() * stageH,
        r: 1.2 + Math.random() * 2.8,
        vy: 16 + Math.random() * 28,
        vx: -8 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.55,
        isGold: Math.random() < 0.28,
      });
    }
  }

  function spawnSparkleBurst(cxRatio, cyRatio, count, speedScale = 1) {
    const cx = stageW * cxRatio;
    const cy = stageH * cyRatio;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (30 + Math.random() * 145) * speedScale;
      sparkles.push({
        x: cx + (Math.random() - 0.5) * 24,
        y: cy + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 1.8 + Math.random() * 3.4,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.9,
        star: Math.random() < 0.38,
      });
    }
  }

  function drawStar(x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = `rgba(255, 240, 178, ${alpha})`;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(angle) * r * 1.9, Math.sin(angle) * r * 1.9);
      ctx.lineTo(Math.cos(angle + Math.PI / 4) * r * 0.55, Math.sin(angle + Math.PI / 4) * r * 0.55);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  let lastFxTime = performance.now();
  function renderParticles(now) {
    const dt = Math.min(0.05, (now - lastFxTime) / 1000);
    lastFxTime = now;

    ctx.clearRect(0, 0, stageW, stageH);

    // Ambient snow & gold dust
    for (const f of snowflakes) {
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

    // Burst sparkles
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparkles.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      const alpha = (1 - p) * 0.95;
      s.vy += 45 * dt; // soft fairy gravity
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (s.star) {
        drawStar(s.x, s.y, s.size * (1 - p * 0.4), alpha);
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
  // Two-Stage Staged Image Preloader + GPU img.decode()
  // =========================================================================
  function preloadAssets() {
    const sceneImgs = Array.from(document.querySelectorAll('.scene-img[data-src]'));
    const total = sceneImgs.length + 1; // cover + 4 scenes
    let loadedCount = 0;
    let readyFired = false;

    function updateProgress() {
      if (readyFired) return;
      const pct = Math.min(100, Math.round((loadedCount / total) * 100));
      openBtnText.textContent = `正在加载圣诞惊喜 ${pct}%`;
    }

    function markReady() {
      if (readyFired) return;
      readyFired = true;
      btnOpen.disabled = false;
      openBtnText.textContent = '轻触拆开邀请函';
    }

    function loadSceneImg(imgEl) {
      return new Promise((resolve) => {
        const rawPath = imgEl.getAttribute('data-src');
        const resolved = resolveAssetUrl(rawPath);
        let retried = false;

        function finish() {
          loadedCount += 1;
          updateProgress();
          resolve();
        }

        imgEl.onload = () => {
          if (typeof imgEl.decode === 'function') {
            imgEl.decode().catch(() => {}).finally(finish);
          } else {
            finish();
          }
        };

        imgEl.onerror = () => {
          if (!retried && !resolved.startsWith('data:')) {
            retried = true;
            setTimeout(() => {
              imgEl.src = `${resolved}?retry=1`;
            }, 400);
          } else {
            finish();
          }
        };

        imgEl.src = resolved;
      });
    }

    function waitForCover() {
      return new Promise((resolve) => {
        if (!coverImg) {
          loadedCount += 1;
          updateProgress();
          resolve();
          return;
        }
        if (window.__INLINE_ASSETS__ && window.__INLINE_ASSETS__['./assets/cover_envelope.jpg']) {
          coverImg.src = window.__INLINE_ASSETS__['./assets/cover_envelope.jpg'];
        }
        if (coverImg.complete && coverImg.naturalWidth > 0) {
          loadedCount += 1;
          updateProgress();
          resolve();
          return;
        }
        const onDone = () => {
          loadedCount += 1;
          updateProgress();
          resolve();
        };
        coverImg.addEventListener('load', onDone, { once: true });
        coverImg.addEventListener('error', onDone, { once: true });
      });
    }

    // Stage 1: Cover gets full bandwidth first, then Stage 2: scenes in batches of 2
    waitForCover().then(async () => {
      for (let i = 0; i < sceneImgs.length; i += 2) {
        const batch = sceneImgs.slice(i, i + 2);
        await Promise.all(batch.map(loadSceneImg));
      }
      markReady();
    });

    // Extreme network fallback only after 25s
    setTimeout(markReady, 25000);
  }

  // =========================================================================
  // Audio Button Sync
  // =========================================================================
  function syncAudioUI() {
    const muted = audio.isMuted;
    audioIcon.textContent = muted ? '🔇' : '🔊';
    audioLabel.textContent = muted ? '已静音' : '音效开';
    btnFinaleAudio.textContent = muted ? '🔇 音乐：关闭' : '🔊 音乐：开启';
  }

  function handleAudioToggle() {
    audio.toggleMute();
    syncAudioUI();
  }

  btnAudio.addEventListener('click', handleAudioToggle);
  btnFinaleAudio.addEventListener('click', handleAudioToggle);

  // =========================================================================
  // Timeline Story Engine
  // =========================================================================
  let timelineRaf = null;
  let timelineStart = 0;
  let triggeredCues = new Set();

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
        // Force animation restart cleanly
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
    progressFill.style.width = '0%';
    finaleCard.classList.remove('is-visible');
    curtainOverlay.classList.remove('is-revealing', 'is-open');
    portalFlash.classList.remove('is-flashing');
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
    const pct = Math.min(100, (elapsed / TOTAL_DURATION_MS) * 100);
    progressFill.style.width = `${pct.toFixed(2)}%`;

    // ACT 1: Intro (0.0s - 4.8s)
    runCue('act1-start', () => {
      actIndicator.textContent = '序章 · 圣诞之约';
      showScene(1);
      spawnSparkleBurst(0.38, 0.56, 26, 0.9);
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
        showOverlay(0); // clear old text cleanly before gift pops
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

    // ACT 4: Gift 3 - Time & Location + Curtain Finale (16.6s - 22.2s)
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
        // Open velvet curtains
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
      progressFill.style.width = '100%';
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
  // Cover Open & Replay Handlers
  // =========================================================================
  btnOpen.addEventListener('click', () => {
    if (btnOpen.disabled) return;
    audio.start();
    audio.playUnseal();
    syncAudioUI();

    spawnSparkleBurst(0.5, 0.52, 54, 1.3);
    coverStage.classList.add('is-opening');

    // Start video timeline right as cover dissolves
    setTimeout(() => {
      coverStage.classList.add('hidden');
      startPlayback();
    }, 520);
  });

  btnReplay.addEventListener('click', () => {
    audio.playUnseal();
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
  preloadAssets();
})();
