/**
 * Hardened WeChat Christmas Audio Engine
 * - Uses preloaded Blob-backed native HTML5 <audio> + iOS 17+ audioSession='playback'
 *   so guests on iPhone Silent Mode (静音模式) still hear the BGM out loud!
 * - Unlocks synchronously on the exact click gesture + auto-resumes after interruptions.
 * - Preserves all 4 interactive WebAudio fairy-dust touch & cue SFX intact.
 */
(function (global) {
  'use strict';

  const DEFAULT_BGM_URL = './assets/bgm.m4a';

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function enablePlaybackSession() {
    if (global.navigator && global.navigator.audioSession) {
      try {
        if (global.navigator.audioSession.type !== 'playback') {
          global.navigator.audioSession.type = 'playback';
        }
      } catch (_) {}
    }
  }

  function dataUriToArrayBuffer(dataUri) {
    const commaIdx = dataUri.indexOf(',');
    const b64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
    const bin = global.atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function fetchWithTimeout(url, timeoutMs) {
    if (typeof global.fetch !== 'function') {
      return Promise.reject(new Error('fetch unavailable'));
    }
    const ctrl = typeof global.AbortController === 'function' ? new global.AbortController() : null;
    const timer = ctrl ? global.setTimeout(() => ctrl.abort(), timeoutMs) : null;
    return global
      .fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .finally(() => {
        if (timer) global.clearTimeout(timer);
      });
  }

  class ChristmasAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.sfxBus = null;
      this.delayNode = null;
      this.isMuted = false;
      this.isRunning = false;
      this.needsUnlock = false;
      this.onUnlockStateChange = null;

      this.bgmEl = global.document ? global.document.getElementById('bgm-player') : null;
      this.bgmUrl = DEFAULT_BGM_URL;
      this.blobUrl = null;
      this.isPreloaded = false;
    }

    _ensureBgmEl() {
      if (!this.bgmEl && global.document) {
        this.bgmEl = global.document.getElementById('bgm-player');
      }
      if (!this.bgmEl) {
        this.bgmEl = new Audio();
      }
      this.bgmEl.loop = true;
      this.bgmEl.playsInline = true;
      this.bgmEl.setAttribute('playsinline', '');
      this.bgmEl.setAttribute('webkit-playsinline', '');
      this.bgmEl.setAttribute('x5-playsinline', '');
      this.bgmEl.volume = 0.88;
      return this.bgmEl;
    }

    initContext() {
      enablePlaybackSession();
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.90;
      this.masterGain.connect(this.ctx.destination);

      // Gentle lowpass delay ONLY for fairy-dust touch & gift SFX
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.28;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.24;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.50;
      this.sfxBus.connect(this.masterGain);
      this.sfxBus.connect(this.delayNode);

      return true;
    }

    async preloadBgm(candidates) {
      const list = Array.isArray(candidates) ? candidates : [candidates || DEFAULT_BGM_URL];
      const primary = list[0] || DEFAULT_BGM_URL;
      this.bgmUrl = primary;
      const el = this._ensureBgmEl();

      // Inline data: URI (standalone offline mode) -> memory Blob URL
      if (primary.startsWith('data:')) {
        try {
          const buf = dataUriToArrayBuffer(primary);
          const blob = new Blob([buf], { type: 'audio/mp4' });
          if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
          this.blobUrl = URL.createObjectURL(blob);
          el.src = this.blobUrl;
          el.load();
          this.isPreloaded = true;
          return true;
        } catch (_) {
          el.src = primary;
          el.load();
          this.isPreloaded = true;
          return true;
        }
      }

      // Try fetching candidate URLs in order with timeout -> local RAM Blob URL
      for (let i = 0; i < list.length; i += 1) {
        const url = list[i];
        try {
          const buf = await fetchWithTimeout(url, 6500);
          if (buf && buf.byteLength > 1000) {
            const blob = new Blob([buf], { type: 'audio/mp4' });
            if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
            this.blobUrl = URL.createObjectURL(blob);
            el.src = this.blobUrl;
            el.load();
            this.isPreloaded = true;
            return true;
          }
        } catch (_) {
          // Try next mirror candidate
        }
      }

      // Direct <audio> src fallback (e.g. local file:// protocol where fetch is blocked)
      el.src = primary;
      el.load();
      this.isPreloaded = true;
      return false;
    }

    _setUnlockState(flag) {
      if (this.needsUnlock !== flag) {
        this.needsUnlock = flag;
        if (typeof this.onUnlockStateChange === 'function') {
          this.onUnlockStateChange(flag);
        }
      }
    }

    _playNativeBgm(restart) {
      enablePlaybackSession();
      const el = this._ensureBgmEl();
      if (!el.src) {
        el.src = this.blobUrl || this.bgmUrl;
      }
      el.muted = this.isMuted;
      el.volume = 0.88;

      if (restart) {
        try {
          el.currentTime = 0;
        } catch (_) {}
      }

      if (this.isMuted) {
        this._setUnlockState(false);
        return;
      }

      // Must be invoked synchronously inside the user gesture!
      let playPromise = null;
      try {
        playPromise = el.play();
      } catch (_) {
        this._setUnlockState(true);
        return;
      }

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this._setUnlockState(false);
          })
          .catch(() => {
            this._setUnlockState(true);
          });
      } else {
        this._setUnlockState(false);
      }
    }

    start() {
      this.isRunning = true;
      this._playNativeBgm(false);
      this.initContext();
    }

    restartBgm() {
      this.isRunning = true;
      this._playNativeBgm(true);
      this.initContext();
    }

    tryResumeIfPaused() {
      if (!this.isRunning || this.isMuted) return;
      enablePlaybackSession();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const el = this._ensureBgmEl();
      if (el.paused) {
        this._playNativeBgm(false);
      }
    }

    stopBgm() {
      this.isRunning = false;
      this._setUnlockState(false);
      if (this.bgmEl) {
        this.bgmEl.pause();
        try {
          this.bgmEl.currentTime = 0;
        } catch (_) {}
      }
    }

    toggleMute() {
      // If blocked waiting for unlock, tapping the audio pill unlocks instead of muting
      if (this.needsUnlock && !this.isMuted) {
        this._playNativeBgm(false);
        this.initContext();
        return this.isMuted;
      }

      this.isMuted = !this.isMuted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.isMuted ? 0 : 0.90,
          this.ctx.currentTime,
          0.04
        );
      }
      const el = this._ensureBgmEl();
      el.muted = this.isMuted;
      if (this.isMuted) {
        el.pause();
        this._setUnlockState(false);
      } else if (this.isRunning) {
        this._playNativeBgm(false);
      }
      return this.isMuted;
    }

    playCelestaNote(freq, when, duration, volume, dest) {
      const ctx = this.ctx;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, when);

      // Subtle music-box bell overtone
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, when);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.16, when);
      overtoneGain.gain.exponentialRampToValueAtTime(0.01, when + Math.min(0.28, duration));

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(volume, when + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.35, duration * 1.15));

      osc1.connect(gain);
      osc2.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(dest);

      osc1.start(when);
      osc2.start(when);
      const stopAt = when + Math.max(0.4, duration * 1.25);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    }

    // SFX 1: Envelope unseal sparkle arpeggio
    playUnseal() {
      if (!this.initContext() || this.isMuted) return;
      const now = this.ctx.currentTime;
      const notes = [65, 69, 72, 77, 81, 84];
      notes.forEach((m, i) => {
        this.playCelestaNote(midiToFreq(m), now + i * 0.065, 0.7, 0.24, this.sfxBus);
      });
    }

    // SFX 2: Magical whoosh + fairy chime on act transitions
    playTransition() {
      if (!this.initContext() || this.isMuted) return;
      const now = this.ctx.currentTime;
      const notes = [72, 76, 79, 84];
      notes.forEach((m, i) => {
        this.playCelestaNote(midiToFreq(m), now + i * 0.055, 0.55, 0.16, this.sfxBus);
      });
    }

    // SFX 3: Playful felt gift box pop + sparkle chimes
    playGiftPop() {
      if (!this.initContext() || this.isMuted) return;
      const now = this.ctx.currentTime;

      // Soft wooden/felt pop
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.12);

      // Twinkle chimes
      [77, 81, 84, 89].forEach((m, idx) => {
        this.playCelestaNote(midiToFreq(m), now + 0.07 + idx * 0.06, 0.65, 0.19, this.sfxBus);
      });
    }

    // SFX 4: Warm theater curtain finale chord
    playFinale() {
      if (!this.initContext() || this.isMuted) return;
      const now = this.ctx.currentTime;
      [65, 69, 72, 76, 79, 84].forEach((m, idx) => {
        this.playCelestaNote(midiToFreq(m), now + idx * 0.05, 1.4, 0.21, this.sfxBus);
      });
    }
  }

  global.ChristmasAudioEngine = ChristmasAudioEngine;
})(window);
