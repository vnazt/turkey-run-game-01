// GOBBLE DASH — hud.js
// The in-play HUD: score (top-left), distance to the freedom gate with a
// progress bar and stage markers (top-centre), lives as feather icons
// (top-right), farmer gap meter (bottom-left), combo indicator and dash
// cooldown. All drawn on canvas; pause/mute are clickable DOM buttons.

(function (global) {
  'use strict';

  var C = global.GOBBLE_CONFIG;

  function outlinedText(ctx, text, x, y, font, fill, align) {
    ctx.font = font;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(43,26,14,0.9)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill || '#fff3d6';
    ctx.fillText(text, x, y);
  }

  function drawFeatherIcon(ctx, x, y, scale, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(0.5);
    ctx.fillStyle = filled ? '#f5b301' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = filled ? '#e07b39' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
    ctx.restore();
  }

  var HUD = {
    draw: function (ctx, s) {
      var W = C.CANVAS_W;
      // --- Score (top-left) ---
      outlinedText(ctx, 'SCORE ' + Math.floor(s.score).toLocaleString('en-US'), 24, 48,
        'bold 30px ' + C.FONT, '#fff3d6');
      if (s.multiplier > 1) {
        outlinedText(ctx, 'COMBO x' + s.multiplier + '  (' + s.combo + ' corn)', 24, 78,
          'bold 18px ' + C.FONT, '#ffd23e');
      }

      // --- Distance bar (top-centre) ---
      var barX = W / 2 - 260, barY = 22, barW = 520, barH = 20;
      ctx.fillStyle = 'rgba(43,26,14,0.75)';
      ctx.fillRect(barX - 4, barY - 4, barW + 8, barH + 8);
      ctx.fillStyle = '#3a2b1a';
      ctx.fillRect(barX, barY, barW, barH);
      var prog = Math.min(1, s.distanceM / C.RUN_LENGTH_M);
      var grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, '#f5b301'); grad.addColorStop(1, '#f97316');
      ctx.fillStyle = grad;
      ctx.fillRect(barX, barY, barW * prog, barH);
      // Stage markers
      for (var i = 1; i < C.STAGES.length; i++) {
        var mx = barX + barW * (C.STAGES[i].from / C.RUN_LENGTH_M);
        ctx.fillStyle = '#fff3d6';
        ctx.fillRect(mx - 2, barY - 4, 4, barH + 8);
      }
      // Gate flag at the end
      ctx.fillStyle = '#4d7c3a';
      ctx.beginPath(); ctx.moveTo(barX + barW - 2, barY - 14); ctx.lineTo(barX + barW - 2, barY + 6);
      ctx.lineTo(barX + barW + 16, barY); ctx.lineTo(barX + barW - 2, barY + 6); ctx.fill();
      // Distance text under the bar
      var left = Math.max(0, C.RUN_LENGTH_M - s.distanceM);
      outlinedText(ctx, Math.floor(left) + ' m TO FREEDOM  ·  ' + s.stageName, barX + barW / 2, barY + 44,
        'bold 16px ' + C.FONT, '#fff3d6', 'center');

      // --- Lives (top-right) ---
      for (var l = 0; l < C.PLAYER_LIVES; l++) {
        drawFeatherIcon(ctx, W - 40 - l * 34, 40, 1.3, l < s.lives);
      }
      outlinedText(ctx, 'LIVES', W - 40 - C.PLAYER_LIVES * 34 - 8, 46,
        'bold 16px ' + C.FONT, '#fff3d6', 'right');

      // --- Farmer gap meter (bottom-left) ---
      var gap = s.farmerGap;
      var gapText = 'FARMER ' + Math.max(0, gap).toFixed(0) + ' m';
      var gapCol = gap < 7 ? '#ff3b30' : (gap < 12 ? '#ffb301' : '#7ec850');
      ctx.fillStyle = 'rgba(43,26,14,0.75)';
      ctx.fillRect(16, C.CANVAS_H - 58, 250, 42);
      outlinedText(ctx, '◀ ' + gapText, 28, C.CANVAS_H - 28, 'bold 22px ' + C.FONT, gapCol);
      // Gap bar
      ctx.fillStyle = '#3a2b1a';
      ctx.fillRect(190, C.CANVAS_H - 48, 56, 22);
      ctx.fillStyle = gapCol;
      ctx.fillRect(190, C.CANVAS_H - 48, 56 * Math.min(1, gap / C.FARMER_MAX_GAP), 22);

      // --- Dash cooldown pip (bottom-right) ---
      var dashReady = s.dashCd <= 0;
      ctx.fillStyle = 'rgba(43,26,14,0.75)';
      ctx.fillRect(W - 216, C.CANVAS_H - 58, 200, 42);
      outlinedText(ctx, dashReady ? 'DASH READY [Shift]' : 'DASH ' + s.dashCd.toFixed(1) + 's',
        W - 30, C.CANVAS_H - 28, 'bold 18px ' + C.FONT,
        dashReady ? '#7ec850' : '#fff3d6', 'right');

      // --- Stage banner ---
      if (s.banner && s.bannerT > 0) {
        var alpha = Math.min(1, s.bannerT);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(43,26,14,0.8)';
        var bw = ctx.measureText(s.banner).width + 80;
        ctx.font = 'bold 30px ' + C.FONT;
        bw = ctx.measureText(s.banner).width + 80;
        ctx.fillRect(W / 2 - bw / 2, 110, bw, 56);
        outlinedText(ctx, s.banner, W / 2, 148, 'bold 30px ' + C.FONT, '#ffd23e', 'center');
        ctx.restore();
      }
    }
  };

  global.GOBBLE_HUD = HUD;
})(typeof window !== 'undefined' ? window : globalThis);
