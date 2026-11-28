// GOBBLE DASH — farmer.js
// The chaser: a farmer who is ALWAYS visible behind the turkey. His gap
// (in metres) is the run's real pressure — he surges when the player
// stumbles and falls back on corn chains and dashes. He telegraphs a hat
// throw on a timer; if the gap reaches 0 the run ends CAUGHT.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;

  function Farmer() {
    this.reset();
  }

  Farmer.prototype.reset = function () {
    this.gap = C.FARMER_START_GAP; // metres behind the turkey
    this.runPhase = 0;
    this.throwT = C.FARMER_THROW_EVERY; // countdown to next throw
    this.windup = 0;               // >0 while telegraphing a throw
    this.hats = [];                // thrown hats in flight
    this.yelling = 0;              // yell flash timer
    this.caught = false;
  };

  // Screen x from the gap (metres -> px, clamped so he stays on screen).
  Farmer.prototype.screenX = function () {
    var px = C.PLAYER_X - this.gap * 22;
    return Math.max(60, px);
  };

  Farmer.prototype.surge = function (metres) {
    this.gap = Math.max(0, this.gap - metres);
    this.yelling = 0.8;
  };

  Farmer.prototype.fallBack = function (metres) {
    this.gap = Math.min(C.FARMER_MAX_GAP, this.gap + metres);
  };

  Farmer.prototype.update = function (dt, distanceM, onCaught) {
    if (this.caught) return;
    this.runPhase += dt * 13;

    // Slow drift: he creeps closer over the whole run (pressure),
    // faster in later stages.
    var drift = 0.22 + distanceM / C.RUN_LENGTH_M * 0.35;
    this.gap -= drift * dt;

    // Telegraphed hat throw
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0) {
        this.throwHat();
        this.throwT = C.FARMER_THROW_EVERY;
      }
    } else {
      this.throwT -= dt;
      if (this.throwT <= 0) {
        this.windup = C.FARMER_THROW_WINDUP;
        this.yelling = 0.6;
        if (global.GOBBLE_AUDIO) global.GOBBLE_AUDIO.farmerYell();
      }
    }

    // Hats in flight
    for (var i = this.hats.length - 1; i >= 0; i--) {
      var h = this.hats[i];
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vy += 900 * dt;
      h.rot += h.vr * dt;
      if (h.x > C.CANVAS_W + 60 || h.y > C.GROUND_Y + 10) this.hats.splice(i, 1);
    }

    if (this.yelling > 0) this.yelling -= dt;

    if (this.gap <= 0) {
      this.gap = 0;
      this.caught = true;
      if (onCaught) onCaught();
    }
  };

  Farmer.prototype.throwHat = function () {
    // Cap in-flight hats (a long run must not grow this list without bound).
    if (this.hats.length > 6) this.hats.shift();
    this.hats.push({
      x: this.screenX() + 40,
      y: C.GROUND_Y - 150,
      vx: 520,
      vy: -260,
      rot: 0,
      vr: 9
    });
  };

  // Hats are hazards too — a hat box for collision checks.
  Farmer.prototype.hatBoxes = function () {
    var out = [];
    for (var i = 0; i < this.hats.length; i++) {
      var h = this.hats[i];
      out.push({ x: h.x - 22, y: h.y - 14, w: 44, h: 28, kind: 'hat' });
    }
    return out;
  };

  Farmer.prototype.draw = function (ctx) {
    var x = this.screenX();
    var bob = Math.sin(this.runPhase) * 3;
    var legSwing = Math.sin(this.runPhase) * 16;
    var feetY = C.GROUND_Y;

    ctx.save();

    // Wind-up telegraph: red flash + "!" above his head
    if (this.windup > 0) {
      ctx.fillStyle = '#d92038';
      ctx.font = 'bold 44px ' + C.FONT;
      ctx.textAlign = 'center';
      ctx.fillText('!', x + 30, C.GROUND_Y - 215);
      // Winding arm
      ctx.strokeStyle = '#d92038';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 40, C.GROUND_Y - 120);
      ctx.lineTo(x + 78, C.GROUND_Y - 165);
      ctx.stroke();
    }

    // Yell burst
    if (this.yelling > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px ' + C.FONT;
      ctx.textAlign = 'left';
      ctx.fillText('HEY! GET BACK HERE!', x + 60, C.GROUND_Y - 190);
    }

    // Legs
    ctx.strokeStyle = '#3a2b1a';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 18, C.GROUND_Y - 78);
    ctx.lineTo(x + 18 + legSwing, feetY - 2);
    ctx.moveTo(x + 38, C.GROUND_Y - 78);
    ctx.lineTo(x + 38 - legSwing, feetY - 2);
    ctx.stroke();

    // Body — red plaid shirt, overalls
    ctx.fillStyle = '#b8432f';
    ctx.fillRect(x + 2, C.GROUND_Y - 150 + bob, 58, 74);
    ctx.fillStyle = '#3a5a8a';
    ctx.fillRect(x + 2, C.GROUND_Y - 86 + bob, 58, 14);
    // Plaid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 2, C.GROUND_Y - 128 + bob); ctx.lineTo(x + 60, C.GROUND_Y - 128 + bob);
    ctx.moveTo(x + 20, C.GROUND_Y - 150 + bob); ctx.lineTo(x + 20, C.GROUND_Y - 76 + bob);
    ctx.moveTo(x + 42, C.GROUND_Y - 150 + bob); ctx.lineTo(x + 42, C.GROUND_Y - 76 + bob);
    ctx.stroke();

    // Arm reaching forward (chasing)
    ctx.strokeStyle = '#b8432f';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x + 50, C.GROUND_Y - 130 + bob);
    ctx.lineTo(x + 84, C.GROUND_Y - 108 + bob);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(x + 30, C.GROUND_Y - 168 + bob, 20, 0, Math.PI * 2);
    ctx.fill();
    // Moustache
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(x + 18, C.GROUND_Y - 162 + bob, 24, 6);
    // Eyes (angry, fixed on the turkey)
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(x + 36, C.GROUND_Y - 174 + bob, 3, 0, Math.PI * 2);
    ctx.arc(x + 46, C.GROUND_Y - 174 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat
    ctx.fillStyle = '#f5b301';
    ctx.beginPath();
    ctx.ellipse(x + 30, C.GROUND_Y - 184 + bob, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 14, C.GROUND_Y - 202 + bob, 32, 20);

    // Net in the trailing hand
    ctx.strokeStyle = '#8a8a8a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x - 6, C.GROUND_Y - 120 + bob, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 6, C.GROUND_Y - 104 + bob);
    ctx.lineTo(x - 14, C.GROUND_Y - 84 + bob);
    ctx.stroke();

    ctx.restore();

    // Thrown hats
    for (var i = 0; i < this.hats.length; i++) {
      var h = this.hats[i];
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.fillStyle = '#f5b301';
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-14, -16, 28, 16);
      ctx.restore();
    }
  };

  global.GOBBLE_FARMER = Farmer;
})(typeof window !== 'undefined' ? window : globalThis);
