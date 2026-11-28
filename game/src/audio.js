// GOBBLE DASH — audio.js
// All sound is synthesised with WebAudio: no audio files, no network.
// SFX are short oscillator/noise envelopes; the music is a quiet plucky
// banjo-ish sequencer. Everything is behind a mute toggle (M / button).

(function (global) {
  'use strict';

  var ctx = null;
  var muted = false;
  var musicTimer = null;
  var musicStep = 0;
  var masterGain = null;

  // A cheerful plucky loop (C major pentatonic-ish), 8th notes at 132 bpm.
  var MELODY = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 440, 523, 0, 587, 659, 0];
  var BASS = [131, 0, 0, 0, 196, 0, 0, 0, 175, 0, 0, 0, 196, 0, 0, 0];

  function ensureCtx() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.5;
      masterGain.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    var c = ensureCtx();
    if (!c) return;
    try {
      var t0 = c.currentTime;
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol || 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(masterGain);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* audio is best-effort */ }
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    var c = ensureCtx();
    if (!c) return;
    try {
      var t0 = c.currentTime;
      var len = Math.max(1, Math.floor(c.sampleRate * dur));
      var buf = c.createBuffer(1, len, c.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = c.createBufferSource();
      src.buffer = buf;
      var f = c.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.8;
      var g = c.createGain();
      g.gain.setValueAtTime(vol || 0.25, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(masterGain);
      src.start(t0);
    } catch (e) { /* best-effort */ }
  }

  function musicTick() {
    if (muted) return;
    var m = MELODY[musicStep % MELODY.length];
    var b = BASS[musicStep % BASS.length];
    if (m) tone(m, 0.16, 'triangle', 0.10);
    if (b) tone(b, 0.3, 'sine', 0.08);
    musicStep++;
  }

  var AudioSys = {
    // Call once from a user gesture (Play click / first keypress).
    unlock: function () {
      var c = ensureCtx();
      if (c && c.state === 'suspended') c.resume();
    },
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    setMuted: function (m) { muted = !!m; if (masterGain) masterGain.gain.value = muted ? 0 : 0.5; },

    startMusic: function () {
      var c = ensureCtx();
      if (c && c.state === 'suspended') c.resume();
      if (musicTimer) return;
      musicStep = 0;
      var stepMs = (global.GOBBLE_CONFIG && global.GOBBLE_CONFIG.MUSIC_STEP_MS) || 227;
      musicTimer = setInterval(musicTick, stepMs); // ~132 bpm 8th notes
    },
    stopMusic: function () {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    },

    jump: function () { noise(0.18, 0.2, 900); tone(300, 0.15, 'sine', 0.12, 620); },
    flap: function () { noise(0.12, 0.16, 1400); },
    land: function () { noise(0.08, 0.14, 500); },
    pickup: function (combo) {
      var base = 660 + (Math.min(combo || 1, 3) - 1) * 110;
      tone(base, 0.09, 'square', 0.10);
      tone(base * 1.5, 0.12, 'square', 0.08);
    },
    shield: function () { tone(440, 0.2, 'triangle', 0.14, 880); },
    pie: function () { tone(523, 0.15, 'triangle', 0.14); tone(784, 0.25, 'triangle', 0.14); },
    dash: function () { noise(0.22, 0.22, 2200); },
    hit: function () { tone(140, 0.25, 'sawtooth', 0.25, 60); noise(0.2, 0.25, 300); },
    farmerYell: function () { tone(180, 0.35, 'sawtooth', 0.12, 90); },
    ovenWhoosh: function () { noise(0.45, 0.28, 700); },
    knifeWhoosh: function () { noise(0.2, 0.16, 3000); },
    caught: function () {
      tone(392, 0.3, 'triangle', 0.16); tone(311, 0.3, 'triangle', 0.16);
      tone(262, 0.6, 'triangle', 0.16);
    },
    victory: function () {
      var notes = [523, 659, 784, 1047, 784, 1047];
      for (var i = 0; i < notes.length; i++) {
        (function (n, d) { setTimeout(function () { tone(n, 0.25, 'triangle', 0.16); }, d); })(notes[i], i * 130);
      }
    },
    click: function () { tone(880, 0.05, 'square', 0.08); }
  };

  global.GOBBLE_AUDIO = AudioSys;
})(typeof window !== 'undefined' ? window : globalThis);
