// GOBBLE DASH — config.js
// All tuning constants for the game: canvas, stages, speeds, spawn rates,
// palette and gameplay numbers. Nothing here draws or updates anything;
// every other module reads these values so the game can be tuned in one place.

(function (global) {
  'use strict';

  var CONFIG = {
    // Canvas (internal resolution; scaled by DPR / window size)
    CANVAS_W: 1280,
    CANVAS_H: 720,
    GROUND_Y: 600,          // y of the ground line
    GRAVITY: 2600,          // px / s^2
    JUMP_VEL: -980,         // px / s
    FLAP_VEL: -640,         // mid-air flap (second jump)
    SLIDE_TIME: 0.55,       // seconds a slide lasts
    DASH_SPEED: 1150,       // px / s during a dash
    DASH_TIME: 0.28,        // seconds a dash lasts
    DASH_COOLDOWN: 2.2,     // seconds between dashes

    // Run / distance
    RUN_LENGTH_M: 1400,     // metres to the freedom gate
    PX_PER_M: 27,           // world pixels per metre (avg ~19 m/s -> ~74 s run)
    BASE_SPEED: 380,        // px / s at run start
    MAX_SPEED: 640,         // px / s near the gate
    SPEED_RAMP: 0.9,        // extra px/s per metre travelled

    // Player
    PLAYER_X: 300,          // fixed screen x of the turkey
    PLAYER_W: 78,
    PLAYER_H: 96,
    PLAYER_LIVES: 3,
    INVULN_TIME: 1.2,       // seconds of grace after a hit

    // Farmer (chaser)
    FARMER_START_GAP: 18,   // metres behind the turkey at run start
    FARMER_MIN_GAP: 4,      // he never gets closer than this by drift alone
    FARMER_MAX_GAP: 26,     // he never falls further back than this
    FARMER_SURGE: 4.5,      // metres he closes on a stumble
    FARMER_FALLBACK: 2.0,   // metres he loses on a corn chain / dash
    FARMER_THROW_EVERY: 7,  // seconds between telegraphed hat throws
    FARMER_THROW_WINDUP: 0.9, // seconds of wind-up telegraph

    // Spawning (seconds between spawns, shrinking per stage)
    SPAWN: {
      obstacleMin: 1.15,
      obstacleMax: 2.1,
      pickupMin: 0.9,
      pickupMax: 1.7,
      cornChainChance: 0.45
    },

    // Stages: [startM, endM, name, sky, ground, accent]
    STAGES: [
      { from: 0,    to: 400,  name: 'ACT 1 — THE FARMYARD', sky: '#ffe9b8', ground: '#8a5a2b', accent: '#e07b39' },
      { from: 400,  to: 900,  name: 'ACT 2 — THE BARN',     sky: '#f7c873', ground: '#6e4520', accent: '#b8432f' },
      { from: 900,  to: 1400, name: 'ACT 3 — THE KITCHEN',   sky: '#3a2b4d', ground: '#4a3226', accent: '#ff5a2a' }
    ],

    // Palette — warm autumn, high contrast
    PALETTE: {
      cream: '#fff3d6',
      pumpkin: '#f97316',
      barnRed: '#b8432f',
      gold: '#f5b301',
      leaf: '#4d7c3a',
      brown: '#5b3a1e',
      dark: '#2b1a0e',
      skyDay: '#ffe9b8',
      skyDusk: '#f7c873',
      skyNight: '#3a2b4d',
      white: '#ffffff'
    },

    // Scoring
    SCORE_CORN: 10,
    SCORE_METER: 2,         // points per metre survived
    COMBO_WINDOW: 4.0,      // seconds to keep a corn chain alive
    COMBO_MAX: 3,           // x3 multiplier cap

    // Audio
    MUSIC_STEP_MS: 227,     // ~132 bpm 8th notes for the banjo loop

    // Shot mode (deterministic staged scenes for screenshots)
    SHOT_SEED_DEFAULT: 7,
    SHOT_PLAY: { distanceM: 1080, score: 12480, lives: 2, farmerGap: 7, combo: 3 },
    SHOT_CAUGHT: { score: 8420, distanceM: 632, timeS: 41.2 },
    SHOT_ESCAPED: { score: 21860, distanceM: 1400, timeS: 73.8 },

    // HUD text sizes
    FONT: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif'
  };

  global.GOBBLE_CONFIG = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
