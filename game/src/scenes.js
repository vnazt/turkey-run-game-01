// GOBBLE DASH — scenes.js
// Title, pause, CAUGHT and ESCAPED screens, their buttons, and the
// deterministic shot mode (?shot=start|play|caught|escaped&seed=N) used
// for screenshots. Buttons are canvas hit-boxes (mouse + keyboard).

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;

  function Button(x, y, w, h, label, action) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.label = label; this.action = action;
  }
  Button.prototype.contains = function (mx, my) {
    return mx >= this.x && mx <= this.x + this.w && my >= this.y && my <= this.y + this.h;
  };
  Button.prototype.draw = function (ctx, hover) {
    ctx.save();
    ctx.fillStyle = hover ? '#ff8c1a' : '#f97316';
    ctx.strokeStyle = '#2b1a0e';
    ctx.lineWidth = 4;
    roundRect(ctx, this.x, this.y, this.w, this.h, 14);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 26px ' + C.FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, this.x + this.w / 2, this.y + this.h / 2 + 1);
    ctx.restore();
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function outlinedText(ctx, text, x, y, font, fill, align) {
    ctx.font = font;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(43,26,14,0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill || '#fff3d6';
    ctx.fillText(text, x, y);
  }

  function statsBlock(ctx, s, y0) {
    var rows = [
      ['SCORE', Math.floor(s.score).toLocaleString('en-US')],
      ['DISTANCE', Math.floor(s.distanceM) + ' m / ' + C.RUN_LENGTH_M + ' m'],
      ['TIME', s.timeS.toFixed(1) + ' s'],
      ['BEST', Math.floor(s.best).toLocaleString('en-US')]
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = y0 + i * 44;
      ctx.fillStyle = 'rgba(43,26,14,0.75)';
      ctx.fillRect(C.CANVAS_W / 2 - 260, y - 28, 520, 36);
      outlinedText(ctx, rows[i][0], C.CANVAS_W / 2 - 240, y, 'bold 20px ' + C.FONT, '#ffd23e', 'left');
      outlinedText(ctx, rows[i][1], C.CANVAS_W / 2 + 240, y, 'bold 20px ' + C.FONT, '#fff3d6', 'right');
    }
  }

  var Scenes = {
    Button: Button,

    // --- Title ---------------------------------------------------------
    drawTitle: function (ctx, state, time) {
      // Animated farmyard backdrop: reuse level background at stage 0.
      state.level.stageIdx = 0;
      state.level.drawBackground(ctx, time);
      // Drifting leaves
      // Ground shadow under the turkey mascot (left side, clear of the UI)
      ctx.fillStyle = 'rgba(43,26,14,0.35)';
      ctx.beginPath(); ctx.ellipse(190, 598, 95, 14, 0, 0, Math.PI * 2); ctx.fill();

      // Big turkey mascot (drawn via a throwaway turkey instance)
      var t = state.titleTurkey;
      t.x = 150;
      t.y = 500;
      t.runPhase = time * 4;
      t.draw(ctx);

      // Logo
      outlinedText(ctx, 'GOBBLE DASH', 640, 150, 'bold 96px ' + C.FONT, '#f97316');
      outlinedText(ctx, 'THE GREAT THANKSGIVING ESCAPE', 640, 205, 'bold 30px ' + C.FONT, '#fff3d6');
      outlinedText(ctx, 'The farmer wants you for dinner. RUN, gobble, DON\'T get caught!',
        640, 245, 'bold 20px ' + C.FONT, '#ffd23e');

      // Best score
      if (state.best > 0) {
        outlinedText(ctx, 'BEST SCORE: ' + Math.floor(state.best).toLocaleString('en-US'),
          640, 300, 'bold 24px ' + C.FONT, '#fff3d6');
      }

      // Play button
      var btn = new Button(640 - 140, 330, 280, 64, '▶  PLAY', 'play');
      btn.draw(ctx, state.input.hover(btn.x, btn.y, btn.w, btn.h));
      state.titleButton = btn;

      // Controls
      ctx.fillStyle = 'rgba(43,26,14,0.8)';
      ctx.fillRect(640 - 330, 420, 660, 92);
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 19px ' + C.FONT;
      ctx.textAlign = 'center';
      ctx.fillText('SPACE / ↑ / W — jump (again in air to FLAP)', 640, 448);
      ctx.fillText('↓ / S — slide   ·   SHIFT / X — dash   ·   P — pause   ·   M — mute', 640, 476);
      ctx.fillText('Dodge the oven & the carving knives. Grab corn, reach the FREEDOM GATE!', 640, 504);
    },

    // --- Pause ---------------------------------------------------------
    drawPause: function (ctx, state) {
      ctx.fillStyle = 'rgba(20,10,4,0.65)';
      ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
      outlinedText(ctx, 'PAUSED', 640, 220, 'bold 72px ' + C.FONT, '#ffd23e');
      var resume = new Button(640 - 140, 280, 280, 58, 'RESUME', 'resume');
      var restart = new Button(640 - 140, 352, 280, 58, 'RESTART', 'restart');
      var mute = new Button(640 - 140, 424, 280, 58, state.muted ? 'UNMUTE' : 'MUTE', 'mute');
      var inp = state.input;
      resume.draw(ctx, inp.hover(resume.x, resume.y, resume.w, resume.h));
      restart.draw(ctx, inp.hover(restart.x, restart.y, restart.w, restart.h));
      mute.draw(ctx, inp.hover(mute.x, mute.y, mute.w, mute.h));
      state.pauseButtons = [resume, restart, mute];
    },

    // --- Caught --------------------------------------------------------
    drawCaught: function (ctx, state) {
      // Warm dark backdrop
      var g = ctx.createLinearGradient(0, 0, 0, C.CANVAS_H);
      g.addColorStop(0, '#6e4520'); g.addColorStop(1, '#3a2b1a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
      // Net tangled turkey (mascot, upside-down-ish, with net lines)
      var t = state.titleTurkey;
      t.x = 300 - C.PLAYER_W / 2; t.y = 300; t.runPhase = 0;
      t.draw(ctx);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(220, 260); ctx.lineTo(380, 420);
      ctx.moveTo(380, 260); ctx.lineTo(220, 420);
      ctx.moveTo(300, 240); ctx.lineTo(300, 440);
      ctx.moveTo(200, 340); ctx.lineTo(400, 340);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(300, 340, 110, 100, 0, 0, Math.PI * 2); ctx.stroke();
      // Farmer grinning with a pie dish (right side)
      ctx.fillStyle = '#e8b98a';
      ctx.beginPath(); ctx.arc(1010, 330, 60, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5b301';
      ctx.beginPath(); ctx.ellipse(1010, 268, 84, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(980, 232, 60, 40);
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(982, 330, 56, 10);
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(992, 310, 6, 0, Math.PI * 2); ctx.arc(1028, 310, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(1010, 344, 20, 0.15, Math.PI - 0.15); ctx.stroke();
      // Pie dish in his hands
      ctx.fillStyle = '#d98a2b';
      ctx.beginPath(); ctx.ellipse(1010, 470, 80, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5b301';
      ctx.beginPath(); ctx.ellipse(1010, 462, 66, 16, 0, 0, Math.PI * 2); ctx.fill();

      outlinedText(ctx, 'CAUGHT!', 640, 130, 'bold 92px ' + C.FONT, '#ff3b30');
      outlinedText(ctx, 'The farmer got you… this time. No dinner yet — run again!',
        640, 180, 'bold 22px ' + C.FONT, '#fff3d6');
      statsBlock(ctx, state, 480);
      var btn = new Button(640 - 140, 640, 280, 64, '↻  RESTART  (R)', 'restart');
      btn.draw(ctx, state.input.hover(btn.x, btn.y, btn.w, btn.h));
      state.endButton = btn;
    },

    // --- Escaped -------------------------------------------------------
    drawEscaped: function (ctx, state) {
      // Sunlit meadow
      var g = ctx.createLinearGradient(0, 0, 0, C.CANVAS_H);
      g.addColorStop(0, '#ffe9b8'); g.addColorStop(1, '#a8d94a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(1080, 110, 52, 0, Math.PI * 2); ctx.fill();
      // Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (var ci = 0; ci < 3; ci++) {
        var cx0 = 120 + ci * 420, cy0 = 90 + (ci % 2) * 60;
        ctx.beginPath();
        ctx.arc(cx0, cy0, 26, 0, Math.PI * 2);
        ctx.arc(cx0 + 28, cy0 - 8, 32, 0, Math.PI * 2);
        ctx.arc(cx0 + 58, cy0, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#4d7c3a';
      ctx.fillRect(0, 520, C.CANVAS_W, 200);
      // Flowers
      for (var i = 0; i < 14; i++) {
        var fx = 60 + i * 88;
        ctx.fillStyle = ['#ff5a8a', '#ffffff', '#f97316'][i % 3];
        ctx.beginPath(); ctx.arc(fx, 580 + (i % 3) * 30, 10, 0, Math.PI * 2); ctx.fill();
      }
      // Sprinting turkey mascot
      var t = state.titleTurkey;
      t.x = 640 - C.PLAYER_W / 2; t.y = 340; t.runPhase = state.time * 16;
      t.draw(ctx);

      outlinedText(ctx, 'ESCAPED!', 640, 130, 'bold 96px ' + C.FONT, '#4d7c3a');
      outlinedText(ctx, 'FREEDOM! You outran the farmer and made it to the meadow.',
        640, 180, 'bold 22px ' + C.FONT, '#fff3d6');
      if (state.newRecord) {
        ctx.save();
        ctx.translate(640, 232);
        ctx.rotate(-0.06);
        ctx.fillStyle = '#d92038';
        roundRect(ctx, -130, -24, 260, 48, 12);
        ctx.fill();
        ctx.fillStyle = '#fff3d6';
        ctx.font = 'bold 24px ' + C.FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★ NEW RECORD! ★', 0, 2);
        ctx.restore();
      }
      statsBlock(ctx, state, 480);
      var btn = new Button(640 - 140, 640, 280, 64, '↻  PLAY AGAIN  (R)', 'restart');
      btn.draw(ctx, state.input.hover(btn.x, btn.y, btn.w, btn.h));
      state.endButton = btn;
    }
  };

  global.GOBBLE_SCENES = Scenes;
})(typeof window !== 'undefined' ? window : globalThis);
