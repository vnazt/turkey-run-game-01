// GOBBLE DASH — input.js
// Keyboard + mouse input. Tracks held keys, edge-triggered presses, and
// mouse position / clicks so scenes can offer clickable buttons. No game
// logic lives here — other modules just ask "is this key down / pressed".

(function (global) {
  'use strict';

  var keys = {};        // currently held keys, by code
  var pressed = {};     // keys pressed since last poll (edge trigger)
  var mouse = { x: 0, y: 0, clicked: false, down: false };
  var _listeners = [];

  function norm(code) { return code; }

  function onKeyDown(e) {
    if (e.repeat) return;
    keys[norm(e.code)] = true;
    pressed[norm(e.code)] = true;
    // Prevent page scroll on game keys.
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) !== -1) {
      e.preventDefault();
    }
  }
  function onKeyUp(e) { keys[norm(e.code)] = false; }

  function onMouseMove(e, canvas) {
    var r = canvas.getBoundingClientRect();
    var sx = canvas.width / r.width;
    var sy = canvas.height / r.height;
    mouse.x = (e.clientX - r.left) * sx;
    mouse.y = (e.clientY - r.top) * sy;
  }
  function onMouseDown(e, canvas) {
    onMouseMove(e, canvas);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() { mouse.down = false; }

  var Input = {
    attach: function (canvas) {
      var kd = onKeyDown, ku = onKeyUp;
      var mm = function (e) { onMouseMove(e, canvas); };
      var md = function (e) { onMouseDown(e, canvas); };
      var mu = onMouseUp;
      window.addEventListener('keydown', kd);
      window.addEventListener('keyup', ku);
      canvas.addEventListener('mousemove', mm);
      canvas.addEventListener('mousedown', md);
      window.addEventListener('mouseup', mu);
      _listeners.push([window, 'keydown', kd], [window, 'keyup', ku],
        [canvas, 'mousemove', mm], [canvas, 'mousedown', md], [window, 'mouseup', mu]);
    },

    // Held?
    down: function (code) { return !!keys[code]; },
    // Edge-triggered: true once per physical press, consumed on read.
    wasPressed: function (code) {
      var p = !!pressed[code];
      if (p) pressed[code] = false;
      return p;
    },
    // Any of several codes pressed this frame?
    anyPressed: function (codes) {
      for (var i = 0; i < codes.length; i++) {
        if (pressed[codes[i]]) { pressed[codes[i]] = false; return true; }
      }
      return false;
    },
    // Any of several codes held?
    anyDown: function (codes) {
      for (var i = 0; i < codes.length; i++) {
        if (keys[codes[i]]) return true;
      }
      return false;
    },

    // Mouse position in canvas coordinates.
    mouseX: function () { return mouse.x; },
    mouseY: function () { return mouse.y; },
    mouseDown: function () { return mouse.down; },
    // Edge-triggered click, consumed on read.
    wasClicked: function () {
      var c = mouse.clicked;
      mouse.clicked = false;
      return c;
    },
    // True if the mouse is inside a rectangle (canvas coords).
    hover: function (x, y, w, h) {
      return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    },

    // Call at the end of each frame so stale presses do not leak.
    endFrame: function () {
      for (var k in pressed) pressed[k] = false;
      mouse.clicked = false;
    },

    // Clear all held / pressed state (called when a run restarts so a
    // key held from the previous run cannot leak into the new one).
    clear: function () {
      for (var k in keys) keys[k] = false;
      for (var p in pressed) pressed[p] = false;
      mouse.clicked = false;
      mouse.down = false;
    },

    // Convenience: jump / slide / dash / pause key sets.
    JUMP_KEYS: ['Space', 'ArrowUp', 'KeyW'],
    SLIDE_KEYS: ['ArrowDown', 'KeyS'],
    DASH_KEYS: ['ShiftLeft', 'ShiftRight', 'KeyX'],
    PAUSE_KEYS: ['KeyP', 'Escape'],
    RESTART_KEYS: ['Space', 'KeyR', 'Enter'],
    MUTE_KEYS: ['KeyM']
  };

  global.GOBBLE_INPUT = Input;
})(typeof window !== 'undefined' ? window : globalThis);
