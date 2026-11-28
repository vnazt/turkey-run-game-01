// GOBBLE DASH — level.js
// Stages, parallax backgrounds, distance tracking and the spawner. One
// continuous run crosses three stages: Farmyard (0–400 m) -> Barn
// (400–900 m) -> Kitchen (900–1400 m, freedom gate at the end). Difficulty
// (speed + spawn density) rises per stage.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;
  var R = global.GOBBLE_RANDOM;

  function Level() {
    this.reset();
  }

  Level.prototype.reset = function () {
    this.distanceM = 0;
    this.speed = C.BASE_SPEED;
    this.stageIdx = 0;
    this.banner = null;      // {text, t} stage-change banner
    this.bannerT = 0;
    this.spawnObsT = 1.2;
    this.spawnPickT = 1.6;
    this.leaves = [];        // drifting leaves (Farmyard)
    this.dust = [];          // dust motes (Barn)
    this.steam = [];         // kitchen steam puffs
    for (var i = 0; i < 26; i++) {
      this.leaves.push({ x: R.range(0, C.CANVAS_W), y: R.range(0, 500), s: R.range(0.4, 1), ph: R.range(0, 6.28) });
      this.dust.push({ x: R.range(0, C.CANVAS_W), y: R.range(0, 560), s: R.range(0.5, 1.4), ph: R.range(0, 6.28) });
      this.steam.push({ x: R.range(0, C.CANVAS_W), y: R.range(380, 560), s: R.range(0.6, 1.3), ph: R.range(0, 6.28) });
    }
    this.showBanner(C.STAGES[0].name);
  };

  Level.prototype.stage = function () { return C.STAGES[this.stageIdx]; };

  Level.prototype.showBanner = function (text) {
    this.banner = text;
    this.bannerT = 2.2;
  };

  // Advance distance; returns true when the freedom gate is reached.
  Level.prototype.update = function (dt, obstacles, pickups) {
    var prevStage = this.stageIdx;
    this.speed = Math.min(C.MAX_SPEED, C.BASE_SPEED + this.distanceM * C.SPEED_RAMP);
    this.distanceM += (this.speed * dt) / C.PX_PER_M;
    // Never overshoot the gate: the HUD must read exactly "0 m TO FREEDOM".
    if (this.distanceM > C.RUN_LENGTH_M) this.distanceM = C.RUN_LENGTH_M;

    // Stage transitions
    for (var s = 0; s < C.STAGES.length; s++) {
      if (this.distanceM >= C.STAGES[s].from && this.distanceM < C.STAGES[s].to) {
        this.stageIdx = s;
      }
    }
    if (this.stageIdx !== prevStage) {
      this.showBanner(C.STAGES[this.stageIdx].name);
    }
    if (this.bannerT > 0) this.bannerT -= dt;

    // Ambient particles drift
    var parts = this.stageIdx === 0 ? this.leaves : (this.stageIdx === 1 ? this.dust : this.steam);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.x -= (this.speed * 0.25 * p.s + 12) * dt;
      p.ph += dt * 2;
      p.y += Math.sin(p.ph) * 8 * dt;
      if (p.x < -20) { p.x = C.CANVAS_W + 10; p.y = R.range(0, 520); }
    }

    // Spawner — density rises per stage
    var density = 1 - this.stageIdx * 0.16;
    this.spawnObsT -= dt;
    if (this.spawnObsT <= 0) {
      obstacles.spawn(obstacles.pickKind(this.stageIdx), C.CANVAS_W + 40);
      this.spawnObsT = R.range(C.SPAWN.obstacleMin, C.SPAWN.obstacleMax) * density;
    }
    this.spawnPickT -= dt;
    if (this.spawnPickT <= 0) {
      pickups.spawn(C.CANVAS_W + 40);
      this.spawnPickT = R.range(C.SPAWN.pickupMin, C.SPAWN.pickupMax);
    }

    return this.distanceM >= C.RUN_LENGTH_M;
  };

  // ---- Background drawing (3 parallax layers per stage) --------------
  Level.prototype.drawBackground = function (ctx, time) {
    var st = this.stage();
    var W = C.CANVAS_W, H = C.CANVAS_H, gy = C.GROUND_Y;

    // Sky
    var sky = ctx.createLinearGradient(0, 0, 0, gy);
    if (this.stageIdx === 0) { sky.addColorStop(0, '#ffe9b8'); sky.addColorStop(1, '#ffd98a'); }
    else if (this.stageIdx === 1) { sky.addColorStop(0, '#f7c873'); sky.addColorStop(1, '#e8a34c'); }
    else { sky.addColorStop(0, '#8a5a34'); sky.addColorStop(1, '#b0713a'); }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, gy + 120);

    // Sun / moon
    if (this.stageIdx < 2) {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(1080, 110, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,62,0.35)';
      ctx.beginPath(); ctx.arc(1080, 110, 72, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(1080, 110, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a34';
      ctx.beginPath(); ctx.arc(1064, 100, 34, 0, Math.PI * 2); ctx.fill();
    }

    // Far layer (0.2x): hills / barn roofline / kitchen windows
    ctx.fillStyle = this.stageIdx === 2 ? '#6b4423' : '#d9a05b';
    if (this.stageIdx === 0) {
      ctx.beginPath();
      ctx.moveTo(0, 470);
      for (var hx = 0; hx <= W; hx += 80) ctx.lineTo(hx, 470 - Math.abs(Math.sin(hx * 0.01 + 1)) * 60);
      ctx.lineTo(W, gy); ctx.lineTo(0, gy); ctx.closePath(); ctx.fill();
      // Corn field rows
      ctx.fillStyle = '#c98a2e';
      for (var cx = 20; cx < W; cx += 64) {
        ctx.fillRect(cx, 430, 8, 90);
        ctx.beginPath(); ctx.ellipse(cx + 4, 420, 14, 22, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (this.stageIdx === 1) {
      // Barn roofline
      ctx.beginPath();
      ctx.moveTo(0, 420); ctx.lineTo(240, 300); ctx.lineTo(520, 420); ctx.lineTo(760, 300);
      ctx.lineTo(1040, 420); ctx.lineTo(1280, 320); ctx.lineTo(1280, gy); ctx.lineTo(0, gy);
      ctx.closePath(); ctx.fill();
      // Hanging lanterns
      for (var lx = 120; lx < W; lx += 260) {
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.arc(lx, 380 + Math.sin(time * 2 + lx) * 3, 12, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Kitchen windows: 3 small, dim, high up — the oven and knife own the frame.
      var winXs = [90, 560, 980];
      for (var wi = 0; wi < winXs.length; wi++) {
        var wx = winXs[wi];
        ctx.fillStyle = '#e0a83c';
        ctx.fillRect(wx, 240, 66, 78);
        ctx.fillStyle = '#6b4423';
        ctx.fillRect(wx + 30, 240, 5, 78);
        ctx.fillRect(wx, 276, 66, 5);
      }
      // Hanging pots
      ctx.strokeStyle = '#2b1a0e'; ctx.lineWidth = 4;
      for (var px = 200; px < W; px += 300) {
        ctx.beginPath(); ctx.moveTo(px, 180); ctx.lineTo(px, 220); ctx.stroke();
        ctx.fillStyle = '#8a8a8a';
        ctx.beginPath(); ctx.arc(px, 240, 26, 0, Math.PI); ctx.fill();
      }
    }

    // Mid layer (0.5x): fences / crates / counters
    if (this.stageIdx === 0) {
      ctx.fillStyle = '#8a5a2b';
      for (var fx = 0; fx < W; fx += 120) {
        ctx.fillRect(fx, 500, 10, 60);
        ctx.fillRect(fx + 60, 500, 10, 60);
      }
      ctx.fillRect(0, 512, W, 8);
      ctx.fillRect(0, 540, W, 8);
      // Scarecrow
      ctx.fillStyle = '#b8432f';
      ctx.fillRect(880, 470, 60, 90);
      ctx.fillStyle = '#f5b301';
      ctx.beginPath(); ctx.arc(910, 460, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(888, 430, 44, 8);
    } else if (this.stageIdx === 1) {
      ctx.fillStyle = '#6e4520';
      for (var bx = 40; bx < W; bx += 240) {
        ctx.fillRect(bx, 500, 90, 60);
        ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = 3;
        ctx.strokeRect(bx + 3, 503, 84, 54);
      }
      // Hay bales
      ctx.fillStyle = '#e8c25a';
      for (var hy = 100; hy < W; hy += 320) {
        ctx.beginPath(); ctx.arc(hy, 540, 34, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Kitchen counters
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(0, 520, W, 40);
      ctx.fillStyle = '#96622c';
      ctx.fillRect(0, 520, W, 10);
      // Pots and pans on the counter
      ctx.fillStyle = '#8a8a8a';
      for (var kx = 60; kx < W; kx += 260) {
        ctx.fillRect(kx, 486, 70, 34);
        ctx.beginPath(); ctx.arc(kx + 35, 486, 24, Math.PI, 0); ctx.fill();
      }
    }

    // Ground
    ctx.fillStyle = st.ground;
    ctx.fillRect(0, gy, W, H - gy);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, gy, W, 8);
    // Ground texture ticks
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (var gx = 0; gx < W; gx += 46) {
      ctx.fillRect(gx, gy + 30, 22, 4);
      ctx.fillRect(gx + 20, gy + 70, 26, 4);
    }
    if (this.stageIdx === 2) {
      // Warm light spilling across the kitchen floor — keeps the floor bright.
      ctx.fillStyle = 'rgba(255,170,60,0.18)';
      ctx.fillRect(0, gy, W, 26);
      ctx.fillStyle = 'rgba(255,210,120,0.10)';
      ctx.fillRect(0, gy, W, 10);
    }

    // Ambient particles
    var parts = this.stageIdx === 0 ? this.leaves : (this.stageIdx === 1 ? this.dust : this.steam);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (this.stageIdx === 0) {
        ctx.fillStyle = ['#e07b39', '#f5b301', '#b8432f'][i % 3];
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ph);
        ctx.fillRect(-4, -3, 8, 6); ctx.restore();
      } else if (this.stageIdx === 1) {
        ctx.fillStyle = 'rgba(255,220,150,0.5)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.5 * p.s, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 10 * p.s, 0, Math.PI * 2); ctx.fill();
      }
    }
  };

  // Freedom gate — drawn at the end of the run (Act 3, near 1400 m).
  Level.prototype.drawGate = function (ctx, distM) {
    if (distM < C.RUN_LENGTH_M - 120) return;
    var gy = C.GROUND_Y;
    var progress = Math.min(1, (distM - (C.RUN_LENGTH_M - 120)) / 120);
    var gateX = C.CANVAS_W - 60 - progress * 220;
    ctx.save();
    // Sunlit meadow glow behind the gate
    ctx.fillStyle = 'rgba(255,240,180,0.85)';
    ctx.fillRect(gateX - 10, gy - 260, 140, 260);
    ctx.fillStyle = '#4d7c3a';
    ctx.fillRect(gateX - 10, gy - 40, 140, 40);
    // Gate posts + arch
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(gateX, gy - 240, 16, 240);
    ctx.fillRect(gateX + 104, gy - 240, 16, 240);
    ctx.fillRect(gateX - 6, gy - 252, 132, 18);
    ctx.fillStyle = '#f5b301';
    ctx.font = 'bold 18px ' + C.FONT;
    ctx.textAlign = 'center';
    ctx.fillText('FREEDOM', gateX + 60, gy - 262);
    // Meadow beyond
    ctx.fillStyle = '#7ec850';
    ctx.beginPath(); ctx.arc(gateX + 60, gy - 60, 22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  global.GOBBLE_LEVEL = Level;
})(typeof window !== 'undefined' ? window : globalThis);
