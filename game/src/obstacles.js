// GOBBLE DASH — obstacles.js
// Every obstacle type: hay fork, bucket/crate, low beam, cat (Act 2),
// OVEN and CARVING KNIFE (Act 3). Each has spawn, update, collision box
// and a procedural drawing. Ovens telegraph before they burst; knives
// swing from a ceiling pivot and fly at head height.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;
  var R = global.GOBBLE_RANDOM;

  // kind -> {w, h, groundY offset, slideUnder?, jumpOver?}
  var KINDS = {
    fork:   { w: 44,  h: 92,  label: 'HAY FORK' },
    bucket: { w: 62,  h: 58,  label: 'BUCKET' },
    crate:  { w: 70,  h: 64,  label: 'CRATE' },
    beam:   { w: 90,  h: 200, low: true, label: 'LOW BEAM' }, // slide under
    cat:    { w: 84,  h: 56,  pounce: true, label: 'CAT' },
    oven:   { w: 110, h: 150, label: 'OVEN' },
    knife:  { w: 90,  h: 140, swing: true, label: 'CARVING KNIFE' },
    knifeFly: { w: 96, h: 26, fly: true, label: 'FLYING KNIFE' }
  };

  function Obstacles() {
    this.list = [];
  }

  Obstacles.prototype.reset = function () { this.list = []; };

  // Pick a legal obstacle for the current stage.
  Obstacles.prototype.pickKind = function (stageIdx) {
    var pool;
    if (stageIdx === 0) pool = ['fork', 'bucket', 'crate', 'beam'];
    else if (stageIdx === 1) pool = ['fork', 'crate', 'beam', 'cat', 'bucket'];
    else pool = ['oven', 'knife', 'knifeFly', 'crate', 'beam'];
    return R.pick(pool);
  };

  Obstacles.prototype.spawn = function (kind, x) {
    var k = KINDS[kind];
    var o = {
      kind: kind,
      x: x,
      w: k.w,
      h: k.h,
      // oven state machine: idle -> telegraph -> burst -> idle
      ovenState: 'idle',
      ovenT: R.range(0.6, 1.4),
      burstT: 0,
      // knife swing phase
      swingPhase: R.range(0, Math.PI * 2),
      // cat pounce
      pounceT: R.range(0.5, 1.2),
      pounced: false,
      vy: 0,
      yOff: 0,
      flicker: R.range(0, 6.28), // oven flame wobble phase (no Date.now())
      passed: false
    };
    if (kind === 'knifeFly') o.yOff = -92; // head height: threatens a standing turkey, cleared by sliding
    this.list.push(o);
    return o;
  };

  Obstacles.prototype.update = function (dt, speed, audio) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      var o = this.list[i];
      o.x -= speed * dt;

      if (o.kind === 'oven') {
        o.ovenT -= dt;
        o.flicker += dt * 25;
        if (o.ovenState === 'idle' && o.ovenT <= 0) {
          o.ovenState = 'telegraph';
          o.ovenT = 0.7;
          if (audio) audio.ovenWhoosh();
        } else if (o.ovenState === 'telegraph' && o.ovenT <= 0) {
          o.ovenState = 'burst';
          o.burstT = 0.55;
        } else if (o.ovenState === 'burst') {
          o.burstT -= dt;
          if (o.burstT <= 0) { o.ovenState = 'idle'; o.ovenT = R.range(1.2, 2.2); }
        }
      }
      if (o.kind === 'knife') {
        o.swingPhase += dt * 3.2;
      }
      if (o.kind === 'cat' && !o.pounced) {
        o.pounceT -= dt;
        if (o.pounceT <= 0) { o.pounced = true; o.vy = -520; }
      }
      if (o.pounced) {
        o.vy += 1800 * dt;
        o.yOff += o.vy * dt;
        if (o.yOff > 0) { o.yOff = 0; o.pounced = false; o.pounceT = R.range(0.8, 1.6); }
      }

      if (o.x + o.w < -80) this.list.splice(i, 1);
    }
  };

  // Collision boxes (only the dangerous ones; beams are low, knives swing).
  Obstacles.prototype.boxes = function () {
    var out = [];
    for (var i = 0; i < this.list.length; i++) {
      var o = this.list[i];
      var baseY = C.GROUND_Y;
      if (o.kind === 'beam') {
        out.push({ x: o.x + 4, y: baseY - 128, w: o.w - 8, h: 74, kind: 'beam', ref: o });
      } else if (o.kind === 'oven') {
        var burst = o.ovenState === 'burst';
        out.push({ x: o.x + 6, y: baseY - o.h, w: o.w - 12, h: o.h, kind: 'oven', ref: o });
        if (burst) {
          out.push({ x: o.x - 70, y: baseY - 96, w: 200, h: 96, kind: 'flame', ref: o });
        }
      } else if (o.kind === 'knife') {
        var ang = Math.sin(o.swingPhase) * 0.9;
        var tipX = o.x + 45 + Math.sin(ang) * 90;
        var tipY = baseY - 150 + Math.cos(ang) * 90;
        out.push({ x: tipX - 34, y: tipY - 14, w: 68, h: 28, kind: 'knife', ref: o });
      } else if (o.kind === 'knifeFly') {
        out.push({ x: o.x + 4, y: baseY + o.yOff - 10, w: o.w - 8, h: 24, kind: 'knifeFly', ref: o });
      } else if (o.kind === 'cat') {
        out.push({ x: o.x + 8, y: baseY - o.h + o.yOff, w: o.w - 16, h: o.h, kind: 'cat', ref: o });
      } else {
        out.push({ x: o.x + 6, y: baseY - o.h, w: o.w - 12, h: o.h, kind: o.kind, ref: o });
      }
    }
    return out;
  };

  // ---- Drawing ---------------------------------------------------------
  Obstacles.prototype.draw = function (ctx) {
    for (var i = 0; i < this.list.length; i++) {
      var o = this.list[i];
      var gy = C.GROUND_Y;
      ctx.save();
      if (o.kind === 'fork') {
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(o.x + 22, gy); ctx.lineTo(o.x + 22, gy - 92); ctx.stroke();
        ctx.strokeStyle = '#c0c0c0'; ctx.lineWidth = 4;
        for (var t = -1; t <= 1; t++) {
          ctx.beginPath(); ctx.moveTo(o.x + 22 + t * 12, gy - 92); ctx.lineTo(o.x + 22 + t * 16, gy - 118); ctx.stroke();
        }
        ctx.fillStyle = '#f5b301';
        ctx.beginPath(); ctx.arc(o.x + 22, gy - 118, 5, 0, Math.PI * 2); ctx.fill();
      } else if (o.kind === 'bucket') {
        ctx.fillStyle = '#8a8a8a';
        ctx.beginPath(); ctx.moveTo(o.x + 6, gy - 58); ctx.lineTo(o.x + 56, gy - 58);
        ctx.lineTo(o.x + 50, gy); ctx.lineTo(o.x + 12, gy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6e6e6e'; ctx.fillRect(o.x + 6, gy - 58, 50, 8);
        ctx.strokeStyle = '#5b5b5b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(o.x + 31, gy - 58, 20, Math.PI, 0); ctx.stroke();
      } else if (o.kind === 'crate') {
        ctx.fillStyle = '#a06a35'; ctx.fillRect(o.x, gy - 64, 70, 64);
        ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 4;
        ctx.strokeRect(o.x + 2, gy - 62, 66, 60);
        ctx.beginPath(); ctx.moveTo(o.x, gy - 64); ctx.lineTo(o.x + 70, gy); ctx.moveTo(o.x + 70, gy - 64); ctx.lineTo(o.x, gy); ctx.stroke();
      } else if (o.kind === 'beam') {
        ctx.fillStyle = '#6e4520'; ctx.fillRect(o.x, gy - 200, 90, 26);
        ctx.fillStyle = '#8a5a2b'; ctx.fillRect(o.x, gy - 174, 90, 10);
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(o.x + 4, gy - 200, 8, 200);
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(o.x + 78, gy - 200, 8, 200);
        // "DUCK!" sign
        ctx.fillStyle = '#f5b301'; ctx.fillRect(o.x + 18, gy - 168, 54, 22);
        ctx.fillStyle = '#2b1a0e'; ctx.font = 'bold 13px ' + C.FONT; ctx.textAlign = 'center';
        ctx.fillText('DUCK!', o.x + 45, gy - 152);
      } else if (o.kind === 'cat') {
        var cy = gy + o.yOff;
        ctx.fillStyle = '#3a3a3a';
        ctx.beginPath(); ctx.ellipse(o.x + 42, cy - 26, 34, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(o.x + 70, cy - 42, 16, 0, Math.PI * 2); ctx.fill();
        // Ears
        ctx.beginPath(); ctx.moveTo(o.x + 58, cy - 52); ctx.lineTo(o.x + 62, cy - 66); ctx.lineTo(o.x + 68, cy - 52); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(o.x + 72, cy - 52); ctx.lineTo(o.x + 78, cy - 66); ctx.lineTo(o.x + 82, cy - 52); ctx.closePath(); ctx.fill();
        // Tail
        ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(o.x + 10, cy - 30); ctx.quadraticCurveTo(o.x - 12, cy - 50, o.x + 2, cy - 58); ctx.stroke();
        // Eyes
        ctx.fillStyle = '#7ee081';
        ctx.beginPath(); ctx.arc(o.x + 66, cy - 44, 3, 0, Math.PI * 2); ctx.arc(o.x + 76, cy - 44, 3, 0, Math.PI * 2); ctx.fill();
      } else if (o.kind === 'oven') {
        // Body
        ctx.fillStyle = '#3a3a3a'; ctx.fillRect(o.x, gy - 150, 110, 150);
        ctx.fillStyle = '#555'; ctx.fillRect(o.x + 6, gy - 144, 98, 20);
        // Door
        var glow = o.ovenState === 'telegraph' ? '#ff8c1a' : (o.ovenState === 'burst' ? '#ff5a2a' : '#222');
        ctx.fillStyle = glow; ctx.fillRect(o.x + 14, gy - 116, 82, 76);
        ctx.strokeStyle = '#c0c0c0'; ctx.lineWidth = 4; ctx.strokeRect(o.x + 14, gy - 116, 82, 76);
        // Window
        ctx.fillStyle = o.ovenState === 'idle' ? '#1a1a1a' : '#ffd23e';
        ctx.fillRect(o.x + 30, gy - 100, 50, 34);
        // Knobs
        ctx.fillStyle = '#d92038';
        ctx.beginPath(); ctx.arc(o.x + 30, gy - 132, 5, 0, Math.PI * 2); ctx.arc(o.x + 55, gy - 132, 5, 0, Math.PI * 2); ctx.arc(o.x + 80, gy - 132, 5, 0, Math.PI * 2); ctx.fill();
        // Telegraph hiss marks
        if (o.ovenState === 'telegraph') {
          ctx.fillStyle = '#ff8c1a'; ctx.font = 'bold 22px ' + C.FONT; ctx.textAlign = 'center';
          ctx.fillText('HISS…', o.x + 55, gy - 168);
        }
        // Flame burst
        if (o.ovenState === 'burst') {
          var fl = 0.7 + Math.sin(o.flicker) * 0.15;
          ctx.fillStyle = 'rgba(255,90,42,0.9)';
          ctx.beginPath();
          ctx.moveTo(o.x - 70, gy);
          ctx.quadraticCurveTo(o.x - 30, gy - 110 * fl, o.x + 10, gy - 40);
          ctx.quadraticCurveTo(o.x + 40, gy - 70, o.x + 96, gy - 30);
          ctx.lineTo(o.x + 110, gy);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffd23e';
          ctx.beginPath();
          ctx.moveTo(o.x - 40, gy);
          ctx.quadraticCurveTo(o.x - 10, gy - 70 * fl, o.x + 20, gy - 24);
          ctx.lineTo(o.x + 80, gy);
          ctx.closePath(); ctx.fill();
        }
      } else if (o.kind === 'knife') {
        var ang = Math.sin(o.swingPhase) * 0.9;
        ctx.save();
        ctx.translate(o.x + 45, gy - 150);
        ctx.rotate(ang);
        // Chain
        ctx.strokeStyle = '#8a8a8a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(0, 0); ctx.stroke();
        // Blade
        ctx.fillStyle = '#e8e8e8';
        ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.lineTo(2, 92); ctx.lineTo(-2, 92); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-9, -22, 18, 24);
        ctx.restore();
        // Ceiling mount
        ctx.fillStyle = '#6e4520'; ctx.fillRect(o.x + 30, gy - 224, 30, 14);
      } else if (o.kind === 'knifeFly') {
        var fy = gy + o.yOff;
        ctx.save();
        ctx.translate(o.x + 48, fy);
        ctx.rotate(0.15);
        ctx.fillStyle = '#e8e8e8';
        ctx.beginPath(); ctx.moveTo(-48, -6); ctx.lineTo(20, -6); ctx.lineTo(48, 0); ctx.lineTo(20, 6); ctx.lineTo(-48, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-48, -8, 22, 16);
        ctx.restore();
        // Motion streaks
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(o.x + 96, fy - 8); ctx.lineTo(o.x + 130, fy - 8);
        ctx.moveTo(o.x + 96, fy + 8); ctx.lineTo(o.x + 124, fy + 8); ctx.stroke();
      }
      ctx.restore();
    }
  };

  global.GOBBLE_OBSTACLES = Obstacles;
  global.GOBBLE_OBSTACLE_KINDS = KINDS;
})(typeof window !== 'undefined' ? window : globalThis);
