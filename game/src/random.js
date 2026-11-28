// GOBBLE DASH — random.js
// Seeded RNG (mulberry32) plus small helpers. The whole game draws its
// randomness from one seeded generator so screenshot / shot mode is
// deterministic: same seed, same scene, every time.

(function (global) {
  'use strict';

  // mulberry32 — tiny, fast, deterministic seeded PRNG.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A module-level RNG the game uses for live play (seeded from the clock).
  var liveRng = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);

  var Random = {
    // Make a fresh seeded generator (used by shot mode).
    seeded: function (seed) { return mulberry32(seed); },

    // Live-play helpers (unseeded path).
    next: function () { return liveRng(); },
    range: function (min, max) { return min + liveRng() * (max - min); },
    int: function (min, max) { return Math.floor(liveRng() * (max - min + 1)) + min; },
    pick: function (arr) { return arr[Math.floor(liveRng() * arr.length)]; },
    chance: function (p) { return liveRng() < p; },

    // Seeded helpers that take an explicit generator (deterministic scenes).
    sRange: function (rng, min, max) { return min + rng() * (max - min); },
    sInt: function (rng, min, max) { return Math.floor(rng() * (max - min + 1)) + min; },
    sPick: function (rng, arr) { return arr[Math.floor(rng() * arr.length)]; },

    // Fisher–Yates shuffle with the live RNG (used for ambient variety).
    shuffle: function (arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(liveRng() * (i + 1));
        var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    },

    // Re-seed the live generator (used when a run restarts).
    reseed: function (seed) { liveRng = mulberry32(seed >>> 0); }
  };

  global.GOBBLE_RANDOM = Random;
})(typeof window !== 'undefined' ? window : globalThis);
