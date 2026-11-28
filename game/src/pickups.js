// GOBBLE DASH — pickups.js
// Corn kernels (score + combo chains), pumpkin shield, pumpkin pie
// (+1 life) and golden feathers (dash charge). Spawning, collection and
// the combo multiplier live here.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;
  var R = global.GOBBLE_RANDOM;

  function Pickups() {
    this.list = [];
    this.combo = 0;         // consecutive corn in the chain
    this.comboT = 0;        // seconds left in the chain window
    this.multiplier = 1;
  }

  Pickups.prototype.reset = function () {
    this.list = [];
    this.combo = 0;
    this.comboT = 0;
    this.multiplier = 1;
  };

  Pickups.prototype.spawnCornChain = function (x) {
    // Cap the pickup list so a long run cannot grow it without bound.
    if (this.list.length > 40) return;
    var n = R.int(3, 5);
    for (var i = 0; i < n; i++) {
      this.list.push({
        kind: 'corn',
        x: x + i * 46,
        y: C.GROUND_Y - 70 - (i % 2) * 40,
        bob: R.range(0, 6.28)
      });
    }
  };

  Pickups.prototype.spawnSpecial = function (x) {
    var roll = R.next();
    var kind = roll < 0.4 ? 'shield' : (roll < 0.7 ? 'pie' : 'feather');
    this.list.push({
      kind: kind,
      x: x,
      y: C.GROUND_Y - 110,
      bob: R.range(0, 6.28)
    });
  };

  Pickups.prototype.spawn = function (x) {
    if (R.chance(C.SPAWN.cornChainChance)) this.spawnCornChain(x);
    else this.spawnSpecial(x);
  };

  Pickups.prototype.update = function (dt, speed) {
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) { this.combo = 0; this.multiplier = 1; }
    }
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.x -= speed * dt;
      p.bob += dt * 4;
      if (p.x < -60) this.list.splice(i, 1);
    }
  };

  // Returns an event describing what was collected, or null.
  Pickups.prototype.collect = function (playerBox) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      var py = p.y + Math.sin(p.bob) * 6;
      var box = { x: p.x - 18, y: py - 18, w: 36, h: 36 };
      if (playerBox.x < box.x + box.w && playerBox.x + playerBox.w > box.x &&
          playerBox.y < box.y + box.h && playerBox.y + playerBox.h > box.y) {
        this.list.splice(i, 1);
        if (p.kind === 'corn') {
          this.combo++;
          this.comboT = C.COMBO_WINDOW;
          this.multiplier = Math.min(C.COMBO_MAX, 1 + Math.floor(this.combo / 4));
          return { kind: 'corn', points: C.SCORE_CORN * this.multiplier, combo: this.combo, multiplier: this.multiplier };
        }
        return { kind: p.kind };
      }
    }
    return null;
  };

  Pickups.prototype.draw = function (ctx) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i];
      var y = p.y + Math.sin(p.bob) * 6;
      ctx.save();
      ctx.translate(p.x, y);
      if (p.kind === 'corn') {
        // Corn kernel — golden cob
        ctx.fillStyle = '#f5b301';
        ctx.beginPath(); ctx.ellipse(0, 0, 11, 15, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.ellipse(-3, -3, 5, 8, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4d7c3a';
        ctx.beginPath(); ctx.ellipse(0, 12, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'shield') {
        // Pumpkin shield
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e07b39';
        ctx.beginPath(); ctx.ellipse(-6, 0, 5, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(6, 0, 5, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4d7c3a'; ctx.fillRect(-2, -20, 4, 8);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'pie') {
        // Pumpkin pie slice
        ctx.fillStyle = '#d98a2b';
        ctx.beginPath(); ctx.moveTo(-16, 8); ctx.lineTo(16, 8); ctx.lineTo(10, -10); ctx.lineTo(-10, -10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f5b301';
        ctx.beginPath(); ctx.moveTo(-16, 8); ctx.lineTo(16, 8); ctx.lineTo(12, 2); ctx.lineTo(-12, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, -10, 6, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'feather') {
        // Golden feather (dash charge)
        ctx.rotate(0.6);
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e07b39'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 18); ctx.stroke();
      }
      ctx.restore();
    }
  };

  global.GOBBLE_PICKUPS = Pickups;
})(typeof window !== 'undefined' ? window : globalThis);
