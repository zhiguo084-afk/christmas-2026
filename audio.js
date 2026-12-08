/**
 * Warm Music-Box Christmas Audio Engine (WebAudio + optional MP3 override)
 * Zero external assets required; supports drop-in custom MP3 via CUSTOM_BGM_URL.
 */
(function (global) {
  'use strict';

  const CUSTOM_BGM_URL = null; // 如需替换自定义配乐，可改为 './assets/bgm.mp3'

  // MIDI note -> frequency helper
  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // "All I Want for Christmas Is You" in G Major (4/4 shuffle feel, ~155 BPM, 18-bar / 72-beat loop)
  // Format: [beatOffset, midiNote, durationBeats, velocity]
  const MELODY_LOOP_BEATS = 72;
  const MELODY_NOTES = [
    // Bars 1-2 (G): "I don't want a lot for Christ-mas"
    [0.0, 67, 0.67, 0.78],   // I (G4)
    [0.67, 71, 0.67, 0.80],  // don't (B4)
    [1.33, 74, 1.0, 0.84],   // want (D5)
    [2.33, 78, 0.67, 0.84],  // a (F#5)
    [3.0, 79, 1.0, 0.90],    // lot (G5)
    [4.0, 78, 0.67, 0.82],   // for (F#5)
    [4.67, 76, 1.0, 0.84],   // Christ- (E5)
    [5.67, 74, 1.8, 0.82],   // -mas (D5)

    // Bars 3-4 (Gmaj7 -> G7): "There is just one thing I need"
    [8.0, 81, 1.0, 0.88],    // There (A5)
    [9.0, 79, 0.67, 0.82],   // is (G5)
    [9.67, 79, 1.0, 0.84],   // just (G5)
    [10.67, 78, 0.67, 0.80], // one (F#5)
    [11.33, 79, 0.67, 0.84], // thing (G5)
    [12.0, 78, 0.67, 0.80],  // I (F#5)
    [12.67, 76, 1.0, 0.82],  // nee- (E5)
    [13.67, 74, 1.8, 0.80],  // -eed (D5)

    // Bars 5-6 (C -> C6): "I don't care a-bout the pre-sents"
    [16.0, 71, 0.67, 0.78],  // I (B4)
    [16.67, 74, 0.67, 0.80], // don't (D5)
    [17.33, 79, 1.0, 0.86],  // care (G5)
    [18.33, 81, 0.67, 0.86], // a- (A5)
    [19.0, 83, 1.0, 0.92],   // -bout (B5)
    [20.0, 81, 0.67, 0.84],  // the (A5)
    [20.67, 79, 1.0, 0.86],  // pre- (G5)
    [21.67, 76, 1.8, 0.82],  // -sents (E5)

    // Bars 7-8 (Cm6): "Un-der-neath the Christ-mas tree"
    [24.0, 72, 0.67, 0.80],  // Un- (C5)
    [24.67, 74, 0.67, 0.82], // -der- (D5)
    [25.33, 79, 1.0, 0.86],  // -neath (G5)
    [26.33, 79, 0.67, 0.82], // the (G5)
    [27.0, 81, 1.0, 0.88],   // Christ- (A5)
    [28.0, 79, 0.67, 0.84],  // -mas (G5)
    [28.67, 75, 1.0, 0.86],  // tree- (Eb5)
    [29.67, 74, 1.8, 0.80],  // -ee (D5)

    // Bars 9-10 (G/D -> B7/D#): "I just want you for my own"
    [32.0, 79, 1.0, 0.86],   // I (G5)
    [33.0, 81, 1.0, 0.88],   // just (A5)
    [34.0, 78, 1.0, 0.85],   // want (F#5)
    [35.0, 76, 0.67, 0.82],  // you (E5)
    [35.67, 78, 0.67, 0.84], // for (F#5)
    [36.33, 76, 0.67, 0.82], // my (E5)
    [37.0, 75, 2.4, 0.88],   // own (D#5)

    // Bars 11-12 (Em7 -> Cm6): "More than you could e-ver know"
    [40.0, 83, 1.0, 0.92],   // More (B5)
    [41.0, 81, 0.67, 0.86],  // than (A5)
    [41.67, 79, 1.0, 0.86],  // you (G5)
    [42.67, 76, 0.67, 0.82], // could (E5)
    [43.33, 79, 0.67, 0.84], // e- (G5)
    [44.0, 78, 0.67, 0.82],  // -ver (F#5)
    [44.67, 76, 0.67, 0.82], // kno- (E5)
    [45.33, 75, 2.0, 0.86],  // -ow (Eb5)

    // Bars 13-14 (G/D -> E7): "Make my wish come true... Ba-by"
    [48.67, 74, 0.67, 0.82], // Make (D5)
    [49.33, 76, 0.67, 0.84], // my (E5)
    [50.0, 83, 1.33, 0.92],  // wish (B5)
    [51.33, 81, 0.67, 0.86], // come (A5)
    [52.0, 83, 2.2, 0.92],   // true (B5)
    [54.67, 83, 0.67, 0.86], // Ba- (B5)
    [55.33, 86, 0.67, 0.90], // -by (D6)

    // Bars 15-16 (Am7 -> D7): "All I want for Christ-mas... is..."
    [56.0, 83, 1.0, 0.92],   // All (B5)
    [57.0, 81, 0.67, 0.88],  // I (A5)
    [57.67, 79, 1.0, 0.88],  // want (G5)
    [58.67, 76, 0.67, 0.84], // for (E5)
    [59.33, 79, 0.67, 0.86], // Christ- (G5)
    [60.0, 74, 1.33, 0.84],  // -mas (D5)
    [61.67, 81, 2.0, 0.92],  // is... (A5)

    // Bars 17-18 (G -> Em7 -> Am7 -> D7): "YOU!" + sparkling celesta turnaround
    [64.0, 79, 2.5, 0.95],   // YOU! (G5)
    [67.0, 86, 0.67, 0.74],  // turnaround D6
    [67.67, 83, 0.67, 0.72], // B5
    [68.33, 81, 0.67, 0.72], // A5
    [69.0, 79, 0.67, 0.72],  // G5
    [69.67, 76, 0.67, 0.70], // E5
    [70.33, 78, 1.3, 0.74],  // F#5
  ];

  // Warm Motown-style bass & chord accompaniment
  const HARMONY_NOTES = [
    // Bar 1-2: G
    [0.0, 55, 2.0, 0.34], [1.0, 59, 1.2, 0.22], [2.0, 62, 1.5, 0.24], [3.0, 67, 1.2, 0.22],
    [4.0, 55, 2.0, 0.32], [5.0, 59, 1.2, 0.22], [6.0, 62, 1.5, 0.24], [7.0, 67, 1.2, 0.22],
    // Bar 3: Gmaj7 | Bar 4: G7
    [8.0, 55, 2.0, 0.34], [9.0, 59, 1.2, 0.22], [10.0, 62, 1.5, 0.24], [11.0, 66, 1.2, 0.22],
    [12.0, 55, 2.0, 0.34], [13.0, 59, 1.2, 0.22], [14.0, 62, 1.5, 0.24], [15.0, 65, 1.2, 0.24],
    // Bar 5-6: C -> C6
    [16.0, 48, 2.0, 0.36], [17.0, 55, 1.2, 0.24], [18.0, 60, 1.5, 0.24], [19.0, 64, 1.2, 0.22],
    [20.0, 48, 2.0, 0.34], [21.0, 55, 1.2, 0.24], [22.0, 60, 1.5, 0.24], [23.0, 69, 1.2, 0.22],
    // Bar 7-8: Cm6
    [24.0, 48, 2.0, 0.36], [25.0, 55, 1.2, 0.24], [26.0, 63, 1.5, 0.25], [27.0, 69, 1.2, 0.22],
    [28.0, 48, 2.0, 0.34], [29.0, 55, 1.2, 0.24], [30.0, 63, 1.5, 0.25], [31.0, 67, 1.2, 0.22],
    // Bar 9: G/D | Bar 10: B7/D#
    [32.0, 50, 2.0, 0.35], [33.0, 59, 1.2, 0.24], [34.0, 62, 1.5, 0.24], [35.0, 67, 1.2, 0.22],
    [36.0, 51, 2.0, 0.35], [37.0, 59, 1.2, 0.24], [38.0, 66, 1.5, 0.24], [39.0, 69, 1.2, 0.24],
    // Bar 11: Em7 | Bar 12: Cm6
    [40.0, 52, 2.0, 0.36], [41.0, 59, 1.2, 0.24], [42.0, 62, 1.5, 0.24], [43.0, 67, 1.2, 0.22],
    [44.0, 48, 2.0, 0.35], [45.0, 55, 1.2, 0.24], [46.0, 63, 1.5, 0.25], [47.0, 69, 1.2, 0.22],
    // Bar 13: G/D | Bar 14: E7
    [48.0, 50, 2.0, 0.35], [49.0, 59, 1.2, 0.24], [50.0, 62, 1.5, 0.24], [51.0, 67, 1.2, 0.22],
    [52.0, 52, 2.0, 0.36], [53.0, 59, 1.2, 0.24], [54.0, 62, 1.5, 0.24], [55.0, 68, 1.2, 0.24],
    // Bar 15: Am7 | Bar 16: D7
    [56.0, 57, 2.0, 0.36], [57.0, 60, 1.2, 0.24], [58.0, 64, 1.5, 0.24], [59.0, 67, 1.2, 0.22],
    [60.0, 50, 2.0, 0.38], [61.0, 57, 1.2, 0.24], [62.0, 60, 1.5, 0.25], [63.0, 66, 1.4, 0.25],
    // Bar 17: G -> Em7 | Bar 18: Am7 -> D7
    [64.0, 55, 2.0, 0.38], [65.0, 59, 1.2, 0.24], [66.0, 52, 2.0, 0.34], [67.0, 59, 1.2, 0.22],
    [68.0, 57, 2.0, 0.34], [69.0, 60, 1.2, 0.22], [70.0, 50, 2.0, 0.36], [71.0, 66, 1.2, 0.24],
  ];

  class ChristmasAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicBus = null;
      this.sfxBus = null;
      this.delayNode = null;
      this.isMuted = false;
      this.isRunning = false;
      this.customAudio = null;
      this.schedulerTimer = null;
      this.beatSec = 60 / 155;
      this.noiseBuffer = null;
      this.loopIndex = 0;
      this.startTime = 0;
      this.scheduledUntilLoop = -1;
    }

    initContext() {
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
      this.masterGain.gain.value = this.isMuted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      // Gentle lowpass delay for dreamy music-box space
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.28;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.26;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.masterGain);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.55;
      this.musicBus.connect(this.masterGain);
      this.musicBus.connect(this.delayNode);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.72;
      this.sfxBus.connect(this.masterGain);
      this.sfxBus.connect(this.delayNode);

      // Reusable short noise buffer for delicate festive sleigh-bell shimmer
      const bufSize = Math.floor(this.ctx.sampleRate * 0.07);
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      return true;
    }

    start() {
      if (!this.initContext()) return;
      if (this.isRunning) return;
      this.isRunning = true;

      if (CUSTOM_BGM_URL) {
        if (!this.customAudio) {
          this.customAudio = new Audio(CUSTOM_BGM_URL);
          this.customAudio.loop = true;
          this.customAudio.volume = this.isMuted ? 0 : 0.65;
        }
        this.customAudio.play().catch(() => {});
        return;
      }

      this.startTime = this.ctx.currentTime + 0.08;
      this.scheduledUntilLoop = -1;
      this.scheduleAhead();
      this.schedulerTimer = global.setInterval(() => this.scheduleAhead(), 400);
    }

    stopBgm() {
      this.isRunning = false;
      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
      if (this.customAudio) {
        this.customAudio.pause();
        this.customAudio.currentTime = 0;
      }
    }

    toggleMute() {
      this.isMuted = !this.isMuted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.isMuted ? 0 : 0.85,
          this.ctx.currentTime,
          0.04
        );
      }
      if (this.customAudio) {
        this.customAudio.volume = this.isMuted ? 0 : 0.65;
      }
      return this.isMuted;
    }

    scheduleAhead() {
      if (!this.isRunning || !this.ctx) return;
      const now = this.ctx.currentTime;
      const loopDuration = MELODY_LOOP_BEATS * this.beatSec;
      const currentLoop = Math.max(0, Math.floor((now - this.startTime) / loopDuration));

      for (let loop = Math.max(currentLoop, this.scheduledUntilLoop + 1); loop <= currentLoop + 1; loop++) {
        const loopStart = this.startTime + loop * loopDuration;
        for (const [beat, midi, dur, vel] of MELODY_NOTES) {
          const t = loopStart + beat * this.beatSec;
          if (t >= now - 0.05) {
            this.playCelestaNote(midiToFreq(midi), t, dur * this.beatSec, vel * 0.44, this.musicBus);
          }
        }
        for (const [beat, midi, dur, vel] of HARMONY_NOTES) {
          const t = loopStart + beat * this.beatSec;
          if (t >= now - 0.05) {
            this.playWarmPadNote(midiToFreq(midi), t, dur * this.beatSec, vel * 0.21, this.musicBus);
          }
        }
        for (let b = 0; b < MELODY_LOOP_BEATS; b += 1) {
          const t = loopStart + b * this.beatSec;
          if (t >= now - 0.05) {
            this.playSleighBell(t, b % 2 === 1 ? 0.038 : 0.024, this.musicBus);
          }
          if (b % 4 === 3) {
            const tBounce = loopStart + (b + 0.67) * this.beatSec;
            if (tBounce >= now - 0.05) {
              this.playSleighBell(tBounce, 0.016, this.musicBus);
            }
          }
        }
        this.scheduledUntilLoop = loop;
      }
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

    playWarmPadNote(freq, when, duration, volume, dest) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, when);

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(volume, when + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + duration + 0.05);
    }

    playSleighBell(when, volume, dest) {
      if (!this.noiseBuffer) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(6200, when);
      filter.Q.setValueAtTime(3.0, when);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0001, volume), when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.065);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(when);
      src.stop(when + 0.07);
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
