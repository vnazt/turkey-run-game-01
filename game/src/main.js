// GOBBLE DASH — main.js
// Game loop (fixed 60 Hz timestep), state machine (title / play / pause /
// caught / escaped), wiring between all modules, and the deterministic
// shot mode (?shot=start|play|caught|escaped&seed=N) used for screenshots.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;
  var Input = global.GOBBLE_INPUT;
  var AudioSys = global.GOBBLE_AUDIO;
  var Turkey = global.GOBBLE_TURKEY;
  var Farmer = global.GOBBLE_FARMER;
  var Obstacles = global.GOBBLE_OBSTACLES;
  var Pickups = global.GOBBLE_PICKUPS;
  var Level = global.GOBBLE_LEVEL;
  var HUD = global.GOBBLE_HUD;
  var Scenes = global.GOBBLE_SCENES;

  var canvas, ctx;
  var dpr = 1;

  // ---- Game state ------------------------------------------------------
  var S = {
    state: 'title',        // title | play | pause | caught | escaped
    time: 0,
    score: 0,
    lives: C.PLAYER_LIVES,
    best: 0,
    newRecord: false,
    timeS: 0,
    shake: 0,              // screen shake magnitude
    hitStop: 0,            // freeze timer after a hit
    muted: false,
    shot: null,            // shot mode name or null
    shotFrozen: false,
    turkey: null,
    farmer: null,
    obstacles: null,
    pickups: null,
    level: null,
    titleTurkey: null,     // mascot turkey for title / end screens
    titleButton: null,
    pauseButtons: null,
    endButton: null,
    input: null            // logical-coordinate input view
  };

  // Logical-coordinate view over the raw input (divides by DPR).
  function makeInputView() {
    return {
      hover: function (x, y, w, h) {
        var mx = Input.mouseX() / dpr;
        var my = Input.mouseY() / dpr;
        return mx >= x && mx <= x + w && my >= y && my <= y + h;
      },
      mouseX: function () { return Input.mouseX() / dpr; },
      mouseY: function () { return Input.mouseY() / dpr; }
    };
  }

  // ---- Persistence -----------------------------------------------------
  function loadBest() {
    try {
      var v = window.localStorage.getItem('gobbleDashBest');
      S.best = v ? parseInt(v, 10) || 0 : 0;
    } catch (e) { S.best = 0; }
  }
  function saveBest() {
    try { window.localStorage.setItem('gobbleDashBest', String(Math.floor(S.best))); } catch (e) { /* best-effort */ }
  }

  // ---- Run lifecycle ---------------------------------------------------
  function startRun() {
    Input.clear(); // no stale held key may leak from the previous run
    S.turkey.reset();
    S.farmer.reset();
    S.obstacles.reset();
    S.pickups.reset();
    S.level.reset();
    S.score = 0;
    S.lives = C.PLAYER_LIVES;
    S.timeS = 0;
    S.newRecord = false;
    S.shake = 0;
    S.hitStop = 0;
    S.state = 'play';
    AudioSys.unlock();
    AudioSys.startMusic();
  }

  function endRun(escaped) {
    S.state = escaped ? 'escaped' : 'caught';
    if (Math.floor(S.score) > S.best) {
      S.best = Math.floor(S.score);
      S.newRecord = true;
      saveBest();
    }
    AudioSys.stopMusic();
    if (escaped) AudioSys.victory(); else AudioSys.caught();
  }

  function backToTitle() {
    S.state = 'title';
    S.level.reset();
    S.level.stageIdx = 0;
    AudioSys.stopMusic();
  }

  // ---- Collision / damage ----------------------------------------------
  function hurtPlayer() {
    var t = S.turkey;
    if (t.isInvulnerable()) return;
    if (t.shield) {
      t.shield = false;
      t.invulnT = 0.8;
      t.burstFeathers(8);
      S.shake = 6;
      S.hitStop = 0.05;
      AudioSys.hit();
      return;
    }
    S.lives--;
    t.hurt();
    S.farmer.surge(C.FARMER_SURGE);
    S.shake = 14;
    S.hitStop = 0.09;
    AudioSys.hit();
    if (S.lives <= 0) endRun(false);
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function checkCollisions() {
    var pb = S.turkey.box();
    var obs = S.obstacles.boxes();
    for (var i = 0; i < obs.length; i++) {
      if (boxesOverlap(pb, obs[i])) {
        // Beams only hurt when NOT sliding; knives/flyers hurt when standing tall.
        if (obs[i].kind === 'beam' && S.turkey.sliding) continue;
        if (obs[i].kind === 'knifeFly' && S.turkey.sliding) continue;
        hurtPlayer();
        return;
      }
    }
    var hats = S.farmer.hatBoxes();
    for (var j = 0; j < hats.length; j++) {
      if (boxesOverlap(pb, hats[j])) { hurtPlayer(); return; }
    }
    // Pickups
    var ev = S.pickups.collect(pb);
    if (ev) {
      if (ev.kind === 'corn') {
        S.score += ev.points;
        AudioSys.pickup(ev.combo);
        if (ev.combo >= 4) S.farmer.fallBack(C.FARMER_FALLBACK * 0.5);
      } else if (ev.kind === 'shield') {
        S.turkey.shield = true;
        AudioSys.shield();
      } else if (ev.kind === 'pie') {
        S.lives = Math.min(C.PLAYER_LIVES, S.lives + 1);
        AudioSys.pie();
      } else if (ev.kind === 'feather') {
        S.turkey.dashCd = 0;
        AudioSys.pickup(3);
      }
    }
  }

  // ---- Update ----------------------------------------------------------
  function update(dt) {
    S.time += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 40);
    if (S.hitStop > 0) { S.hitStop -= dt; return; } // freeze frame

    if (S.state === 'title') {
      S.titleTurkey.runPhase += dt * 4;
      return;
    }
    if (S.state === 'pause' || S.state === 'caught' || S.state === 'escaped') return;

    // --- play ---
    S.timeS += dt;
    var speed = S.level.speed;

    // Input: jump / flap / slide / dash
    if (Input.anyPressed(Input.JUMP_KEYS)) {
      if (S.turkey.jump()) {
        if (S.turkey.jumps === 1) AudioSys.jump(); else AudioSys.flap();
      }
    }
    if (Input.anyDown(Input.SLIDE_KEYS)) S.turkey.startSlide();
    if (Input.anyPressed(Input.DASH_KEYS)) {
      if (S.turkey.startDash()) { AudioSys.dash(); S.farmer.fallBack(C.FARMER_FALLBACK); }
    }

    S.turkey.update(dt, Input);
    S.turkey.panicked = S.farmer.gap < 8;
    var reached = S.level.update(dt, S.obstacles, S.pickups);
    S.obstacles.update(dt, S.level.speed, AudioSys);
    S.pickups.update(dt, S.level.speed);

    // Score trickles in with distance
    S.score += (S.level.speed * dt / C.PX_PER_M) * C.SCORE_METER;

    // Farmer
    S.farmer.update(dt, S.level.distanceM, function () { endRun(false); });

    checkCollisions();

    if (reached && S.state === 'play') endRun(true);
  }

  // ---- Render ----------------------------------------------------------
  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, C.CANVAS_W, C.CANVAS_H);

    ctx.save();
    if (S.shake > 0) {
      ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    }

    if (S.state === 'title') {
      Scenes.drawTitle(ctx, S, S.time);
    } else if (S.state === 'pause') {
      drawPlayScene(ctx);
      Scenes.drawPause(ctx, S);
    } else if (S.state === 'caught') {
      Scenes.drawCaught(ctx, S);
    } else if (S.state === 'escaped') {
      Scenes.drawEscaped(ctx, S);
    } else {
      drawPlayScene(ctx);
    }
    ctx.restore();
  }

  function drawPlayScene(ctx) {
    S.level.drawBackground(ctx, S.time);
    S.level.drawGate(ctx, S.level.distanceM);
    S.pickups.draw(ctx);
    S.obstacles.draw(ctx);
    S.farmer.draw(ctx);
    S.turkey.draw(ctx);
    HUD.draw(ctx, {
      score: S.score,
      distanceM: S.level.distanceM,
      stageName: S.level.stage().name,
      lives: S.lives,
      farmerGap: S.farmer.gap,
      combo: S.pickups.combo,
      multiplier: S.pickups.multiplier,
      dashCd: S.turkey.dashCd,
      banner: S.level.banner,
      bannerT: S.level.bannerT
    });
  }

  // ---- Input routing (buttons, pause, mute) ----------------------------
  function routeInput() {
    // Mute (any state)
    if (Input.anyPressed(Input.MUTE_KEYS)) {
      S.muted = AudioSys.toggleMute();
      var mb = document.getElementById('muteBtn');
      if (mb) mb.textContent = S.muted ? '🔇 Muted' : '🔊 Sound';
    }
    var clicked = Input.wasClicked();

    if (S.state === 'title') {
      if (Input.anyPressed(['Space', 'Enter'])) { AudioSys.click(); startRun(); return; }
      if (clicked && S.titleButton && S.titleButton.contains(S.input.mouseX(), S.input.mouseY())) {
        AudioSys.click(); startRun(); return;
      }
    } else if (S.state === 'play') {
      if (Input.anyPressed(Input.PAUSE_KEYS)) { S.state = 'pause'; AudioSys.stopMusic(); return; }
    } else if (S.state === 'pause') {
      if (Input.anyPressed(Input.PAUSE_KEYS)) { S.state = 'play'; AudioSys.startMusic(); return; }
      if (clicked && S.pauseButtons) {
        var mx = S.input.mouseX(), my = S.input.mouseY();
        for (var i = 0; i < S.pauseButtons.length; i++) {
          var b = S.pauseButtons[i];
          if (b.contains(mx, my)) {
            AudioSys.click();
            if (b.action === 'resume') { S.state = 'play'; AudioSys.startMusic(); }
            else if (b.action === 'restart') startRun();
            else if (b.action === 'mute') { S.muted = AudioSys.toggleMute(); }
            return;
          }
        }
      }
    } else if (S.state === 'caught' || S.state === 'escaped') {
      if (Input.anyPressed(Input.RESTART_KEYS)) { AudioSys.click(); startRun(); return; }
      if (clicked && S.endButton && S.endButton.contains(S.input.mouseX(), S.input.mouseY())) {
        AudioSys.click(); startRun(); return;
      }
      if (Input.anyPressed(['Escape'])) { backToTitle(); return; }
    }
  }

  // ---- Shot mode (deterministic staged scenes) -------------------------
  function applyShotMode() {
    var q = new URLSearchParams(window.location.search);
    var shot = q.get('shot');
    if (!shot) return;
    var seed = parseInt(q.get('seed') || String(C.SHOT_SEED_DEFAULT), 10) || C.SHOT_SEED_DEFAULT;
    global.GOBBLE_RANDOM.reseed(seed);
    S.shot = shot;
    S.shotFrozen = true;

    if (shot === 'start') {
      S.state = 'title';
      S.best = 18420;
      S.time = 1.0;
    } else if (shot === 'play') {
      // Act 3 kitchen, mid-run: turkey + farmer + bursting oven + swinging knife.
      var p = C.SHOT_PLAY;
      startRun();
      S.level.distanceM = p.distanceM;
      S.level.stageIdx = 2;
      S.level.banner = C.STAGES[2].name;
      S.level.bannerT = 2.2;
      S.score = p.score;
      S.lives = p.lives;
      S.farmer.gap = p.farmerGap;
      S.pickups.combo = 5;
      S.pickups.multiplier = 2;
      S.turkey.dashCd = 0;
      S.turkey.panicked = true;
      S.turkey.runPhase = 2.4;
      S.time = 1.0;
      // Staged obstacles: bursting oven + swinging knife + beam + crate.
      // Positions re-spaced for the v2 1.6x oven and bigger knives: nothing
      // may crop or overlap the frame's key elements. Layout budget (x):
      // farmer ~120–210, turkey ~230–330, beam 420–510, shield 560,
      // crate 620–690, oven 740–916 (flame to ~976), flyer 960–1090,
      // swinging knife 1100–1220 (tip sweeps to ~1233, inside the frame).
      var oven = S.obstacles.spawn('oven', 740);
      oven.ovenState = 'burst';
      oven.burstT = 0.5;
      var knife = S.obstacles.spawn('knife', 1100);
      knife.swingPhase = 0.6;
      S.obstacles.spawn('crate', 620);
      var flyer = S.obstacles.spawn('knifeFly', 960);
      flyer.yOff = -92;
      var beam = S.obstacles.spawn('beam', 420);
      void beam;
      // Staged pickups: corn chain + shield.
      S.pickups.spawnCornChain(480);
      S.pickups.spawnSpecial(560);
      S.turkey.burstFeathers(10);
      S.state = 'play';
    } else if (shot === 'caught') {
      var c = C.SHOT_CAUGHT;
      S.state = 'caught';
      S.score = c.score;
      S.distanceM = c.distanceM;
      S.timeS = c.timeS;
      S.best = 18420;
      S.newRecord = false;
      S.time = 1.0;
    } else if (shot === 'escaped') {
      var e = C.SHOT_ESCAPED;
      S.state = 'escaped';
      S.score = e.score;
      S.distanceM = e.distanceM;
      S.timeS = e.timeS;
      S.best = e.score;
      S.newRecord = true;
      S.time = 1.0;
    }
    // Shot screens render from fixed stats (state fields, not level).
    if (shot === 'caught' || shot === 'escaped') {
      S.distanceM = (shot === 'caught' ? C.SHOT_CAUGHT.distanceM : C.SHOT_ESCAPED.distanceM);
    }
  }

  // ---- Main loop -------------------------------------------------------
  var lastT = 0;
  var acc = 0;
  var STEP = 1 / 60;

  function frame(tms) {
    var now = tms / 1000;
    if (!lastT) lastT = now;
    var dt = Math.min(0.1, now - lastT);
    lastT = now;

    if (!S.shotFrozen) {
      acc += dt;
      while (acc >= STEP) {
        routeInput();
        update(STEP);
        acc -= STEP;
      }
    } else {
      // Frozen staged scene: still route nothing, render once per frame.
      S.time = 1.0;
    }
    render();
    Input.endFrame();
    requestAnimationFrame(frame);
  }

  // ---- Boot ------------------------------------------------------------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(C.CANVAS_W * dpr);
    canvas.height = Math.round(C.CANVAS_H * dpr);
  }

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);

    S.turkey = new Turkey();
    S.farmer = new Farmer();
    S.obstacles = new Obstacles();
    S.pickups = new Pickups();
    S.level = new Level();
    S.titleTurkey = new Turkey();
    S.input = makeInputView();
    loadBest();
    Input.attach(canvas);

    // DOM chrome buttons (hidden in shot mode via CSS class).
    var pauseBtn = document.getElementById('pauseBtn');
    var muteBtn = document.getElementById('muteBtn');
    if (pauseBtn) pauseBtn.addEventListener('click', function () {
      if (S.state === 'play') { S.state = 'pause'; AudioSys.stopMusic(); }
      else if (S.state === 'pause') { S.state = 'play'; AudioSys.startMusic(); }
    });
    if (muteBtn) muteBtn.addEventListener('click', function () {
      S.muted = AudioSys.toggleMute();
      muteBtn.textContent = S.muted ? '🔇 Muted' : '🔊 Sound';
    });

    applyShotMode();
    if (!S.shot) {
      S.level.reset();
    }

    // Expose a read-only-ish handle for automated playtests (no cheats).
    window.__GOBBLE_STATE__ = S;
    window.__GOBBLE_CONFIG__ = C;

    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
