// GOBBLE DASH — turkey.js
// The player: a big readable cartoon turkey. Physics (jump / mid-air flap /
// slide / dash), squash & stretch, run-cycle animation, feather particles
// and the full procedural vector drawing of the bird.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;

  function Turkey() {
    this.reset();
  }

  Turkey.prototype.reset = function () {
    this.x = C.PLAYER_X;
    this.y = C.GROUND_Y - C.PLAYER_H; // top-left
    this.w = C.PLAYER_W;
    this.h = C.PLAYER_H;
    this.vy = 0;
    this.onGround = true;
    this.jumps = 0;            // 0 ground, 1 jumped, 2 flapped
    this.sliding = false;
    this.slideT = 0;
    this.dashing = false;
    this.dashT = 0;
    this.dashCd = 0;
    this.invulnT = 0;
    this.shield = false;
    this.runPhase = 0;         // run cycle phase
    this.squash = 1;           // 1 = normal, <1 squashed, >1 stretched
    this.squashV = 0;
    this.panicked = false;     // farmer very close
    this.feathers = [];        // loose feather particles
    this.alive = true;
  };

  Turkey.prototype.jump = function () {
    if (!this.alive) return false;
    if (this.onGround) {
      this.vy = C.JUMP_VEL;
      this.onGround = false;
      this.jumps = 1;
      this.squash = 1.25;
      return true;
    }
    if (this.jumps === 1) {   // mid-air flap
      this.vy = C.FLAP_VEL;
      this.jumps = 2;
      this.squash = 1.18;
      this.burstFeathers(6);
      return true;
    }
    return false;
  };

  Turkey.prototype.startSlide = function () {
    if (!this.alive || !this.onGround) return;
    this.sliding = true;
    this.slideT = C.SLIDE_TIME;
  };

  Turkey.prototype.startDash = function () {
    if (!this.alive || this.dashCd > 0 || this.dashing) return false;
    this.dashing = true;
    this.dashT = C.DASH_TIME;
    this.dashCd = C.DASH_COOLDOWN;
    this.invulnT = Math.max(this.invulnT, C.DASH_TIME + 0.1);
    this.burstFeathers(10);
    return true;
  };

  Turkey.prototype.hurt = function () {
    this.invulnT = C.INVULN_TIME;
    this.burstFeathers(16);
    this.squash = 0.7;
  };

  Turkey.prototype.burstFeathers = function (n) {
    // Cap the particle array so a long run cannot grow it without bound.
    if (this.feathers.length > 120) this.feathers.splice(0, this.feathers.length - 120);
    for (var i = 0; i < n; i++) {
      this.feathers.push({
        x: this.x + this.w / 2 + (Math.random() - 0.5) * 40,
        y: this.y + this.h / 2 + (Math.random() - 0.5) * 40,
        vx: -60 - Math.random() * 160,
        vy: -40 - Math.random() * 140,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 10,
        life: 0.7 + Math.random() * 0.5,
        max: 1.2,
        color: ['#e07b39', '#f5b301', '#b8432f', '#fff3d6'][i % 4]
      });
    }
  };

  Turkey.prototype.update = function (dt, input) {
    if (!this.alive) return;
    var cfg = C;

    // Slide timer
    if (this.sliding) {
      this.slideT -= dt;
      if (this.slideT <= 0) this.sliding = false;
    }
    // Dash
    if (this.dashing) {
      this.dashT -= dt;
      if (this.dashT <= 0) this.dashing = false;
    }
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.invulnT > 0) this.invulnT -= dt;

    // Gravity
    if (!this.onGround) {
      this.vy += cfg.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= cfg.GROUND_Y - this.h) {
        this.y = cfg.GROUND_Y - this.h;
        this.vy = 0;
        this.onGround = true;
        this.jumps = 0;
        this.squash = 0.75; // landing squash
        this.burstFeathers(3);
      }
    }

    // Squash spring back to 1
    this.squash += (1 - this.squash) * Math.min(1, dt * 10);

    // Run cycle
    this.runPhase += dt * (this.onGround ? 14 : 6);

    // Feather particles
    for (var i = this.feathers.length - 1; i >= 0; i--) {
      var f = this.feathers[i];
      f.life -= dt;
      if (f.life <= 0) { this.feathers.splice(i, 1); continue; }
      f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 300 * dt;
      f.rot += f.vr * dt;
    }
  };

  // Collision box (tighter than the drawn art, friendlier to the player).
  Turkey.prototype.box = function () {
    if (this.sliding) {
      return { x: this.x + 6, y: this.y + this.h - 42, w: this.w - 8, h: 40 };
    }
    return { x: this.x + 14, y: this.y + 8, w: this.w - 26, h: this.h - 12 };
  };

  Turkey.prototype.isInvulnerable = function () {
    return this.invulnT > 0 || this.dashing;
  };

  // ---- Drawing ---------------------------------------------------------
  Turkey.prototype.draw = function (ctx) {
    var cx = this.x + this.w / 2;
    var feetY = this.y + this.h;
    var bob = this.onGround ? Math.sin(this.runPhase) * 3 : 0;
    var stretchY = this.squash;
    var stretchX = 2 - this.squash; // squash & stretch, volume preserved-ish

    // Blink while invulnerable after a hit
    if (this.invulnT > 0 && !this.dashing && Math.floor(this.invulnT * 12) % 2 === 0) {
      // draw feathers only (ghost flicker)
      this.drawFeathers(ctx);
      return;
    }

    ctx.save();
    ctx.translate(cx, feetY);
    ctx.scale(stretchX, stretchY);
    ctx.translate(-cx, -feetY);

    var bodyY = this.y + 34 + bob;
    var bodyX = cx;

    // --- Fanned tail (autumn colours) ---
    var tailCols = ['#b8432f', '#e07b39', '#f5b301', '#e07b39', '#b8432f'];
    for (var i = 0; i < 5; i++) {
      var ang = -0.9 + i * 0.45;
      ctx.save();
      ctx.translate(bodyX - 18, bodyY + 18);
      ctx.rotate(ang);
      ctx.fillStyle = tailCols[i];
      ctx.beginPath();
      ctx.ellipse(-22, -26, 12, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.ellipse(-22, -44, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // --- Legs (run cycle) ---
    var legSwing = this.onGround ? Math.sin(this.runPhase) * 14 : 8;
    ctx.strokeStyle = '#f5b301';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bodyX - 6, bodyY + 34);
    ctx.lineTo(bodyX - 6 + legSwing, feetY - 2);
    ctx.moveTo(bodyX + 8, bodyY + 34);
    ctx.lineTo(bodyX + 8 - legSwing, feetY - 2);
    ctx.stroke();

    // --- Body ---
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.ellipse(bodyX, bodyY + 14, 34, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    // Belly highlight
    ctx.fillStyle = '#a06a35';
    ctx.beginPath();
    ctx.ellipse(bodyX + 4, bodyY + 22, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // --- Wing (flapping when airborne) ---
    var wingAng = this.onGround ? Math.sin(this.runPhase) * 0.25 : -0.9;
    ctx.save();
    ctx.translate(bodyX, bodyY + 8);
    ctx.rotate(wingAng);
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath();
    ctx.ellipse(4, 6, 24, 13, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e07b39';
    ctx.beginPath();
    ctx.ellipse(2, 10, 18, 8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // --- Head + neck ---
    var headX = bodyX + 26;
    var headY = bodyY - 26;
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(bodyX + 12, bodyY - 4);
    ctx.lineTo(headX - 4, headY + 8);
    ctx.stroke();
    // Head
    ctx.fillStyle = '#c65a3a';
    ctx.beginPath();
    ctx.arc(headX, headY, 15, 0, Math.PI * 2);
    ctx.fill();
    // Wattle
    ctx.fillStyle = '#d92038';
    ctx.beginPath();
    ctx.ellipse(headX + 8, headY + 10, 5, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Beak
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.moveTo(headX + 10, headY - 2);
    ctx.lineTo(headX + 26, headY + 3);
    ctx.lineTo(headX + 10, headY + 7);
    ctx.closePath();
    ctx.fill();
    // Panicked eye — wide, looking back at the farmer
    var eyeR = this.panicked ? 6 : 4.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(headX + 2, headY - 5, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(headX - 1, headY - 5, eyeR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // --- Shield ring (pumpkin glow) ---
    if (this.shield) {
      ctx.strokeStyle = 'rgba(245,179,1,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(bodyX, bodyY + 6, 52, 48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Feathers (loose particles, drawn unscaled)
    this.drawFeathers(ctx);
  };

  Turkey.prototype.drawFeathers = function (ctx) {
    for (var i = 0; i < this.feathers.length; i++) {
      var f = this.feathers[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  global.GOBBLE_TURKEY = Turkey;
})(typeof window !== 'undefined' ? window : globalThis);
