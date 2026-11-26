'use strict';
/* Carrion Hollow - keyboard + multi-touch input */
(function (G) {
  const I = G.input = { left: false, right: false, up: false, down: false, jump: false, attack: false, dash: false, special: false,
    jumpP: false, attackP: false, dashP: false, specialP: false, interactP: false, pauseP: false, mapP: false, invP: false, anyP: false };
  const keys = {};
  const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'jump', KeyJ: 'attack', KeyK: 'dash', KeyL: 'special' };
  function press(a) { I[a + 'P'] = true; I.anyP = true; }
  window.addEventListener('keydown', function (e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.repeat) return;
    const a = MAP[e.code];
    if (a) { keys[a] = true; if (a === 'jump' || a === 'attack' || a === 'dash' || a === 'special') press(a); }
    if (e.code === 'Escape' || e.code === 'KeyP') press('pause');
    if (e.code === 'KeyE' || e.code === 'Enter') press('interact');
    if (e.code === 'KeyM') press('map');
    if (e.code === 'KeyI') press('inv');
    I.anyP = true;
  });
  window.addEventListener('keyup', function (e) { const a = MAP[e.code]; if (a) keys[a] = false; });
  window.addEventListener('blur', function () { for (const k in keys) keys[k] = false; T.reset(); });

  // ---- touch ----
  const T = G.touch = { enabled: false, show: false, stick: { id: -1, bx: 130, by: G.H - 120, x: 0, y: 0, on: false }, btns: {}, ptr: {} };
  const W = G.W, H = G.H;
  T.btns = {
    attack: { x: W - 96, y: H - 116, r: 62, icon: 'skSword', down: false },
    jump: { x: W - 214, y: H - 70, r: 54, icon: 'skWing', down: false },
    dash: { x: W - 84, y: H - 244, r: 48, icon: 'skDash', down: false },
    special: { x: W - 206, y: H - 186, r: 46, icon: 'skSlime', down: false },
    interact: { x: W - 322, y: H - 110, r: 40, icon: 'hand', down: false, hidden: true },
    pause: { x: W - 40, y: 40, r: 26, icon: '', down: false },
    inv: { x: W - 104, y: 40, r: 26, icon: 'bag', down: false },
    map: { x: W - 168, y: 40, r: 26, icon: 'map', down: false }
  };
  T.reset = function () { T.stick.on = false; T.stick.id = -1; for (const k in T.btns) T.btns[k].down = false; T.ptr = {}; };
  let canvas = null;
  function toV(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (G.W / r.width), y: (e.clientY - r.top) * (G.H / r.height) };
  }
  function hit(p) {
    let best = null, bd = 1e9;
    for (const k in T.btns) {
      const b = T.btns[k]; if (b.hidden) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d <= b.r * 1.3 && d < bd) { best = k; bd = d; }
    }
    return best;
  }
  G.initTouch = function (cv) {
    canvas = cv;
    cv.style.touchAction = 'none';
    ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu'].forEach(function (n) { cv.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      T.enabled = true; T.show = true; I.anyP = true;
      try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      const p = toV(e), b = hit(p);
      if (b) {
        T.btns[b].down = true; T.ptr[e.pointerId] = b;
        if (b === 'pause') press('pause'); else if (b === 'inv') press('inv'); else if (b === 'map') press('map');
        else if (b === 'interact') press('interact'); else press(b);
      } else if (p.x < G.W * 0.5 && !T.stick.on) {
        T.stick.on = true; T.stick.id = e.pointerId; T.stick.bx = p.x; T.stick.by = Math.max(p.y, 130); T.stick.x = p.x; T.stick.y = p.y; T.ptr[e.pointerId] = 'stick';
      }
    });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') return;
      if (T.ptr[e.pointerId] === 'stick') { const p = toV(e); T.stick.x = p.x; T.stick.y = p.y; }
    });
    function up(e) {
      const k = T.ptr[e.pointerId]; if (!k) return;
      if (k === 'stick') { T.stick.on = false; T.stick.id = -1; } else T.btns[k].down = false;
      delete T.ptr[e.pointerId];
    }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  };
  G.updateInput = function () {
    I.left = !!keys.left; I.right = !!keys.right; I.up = !!keys.up; I.down = !!keys.down;
    I.jump = !!keys.jump; I.attack = !!keys.attack; I.dash = !!keys.dash; I.special = !!keys.special;
    if (T.enabled) {
      const s = T.stick;
      if (s.on) {
        const dx = s.x - s.bx, dy = s.y - s.by, d = Math.hypot(dx, dy) || 1, R = 70;
        if (d > R) { s.x = s.bx + dx / d * R; s.y = s.by + dy / d * R; }
        const nx = (s.x - s.bx) / R, ny = (s.y - s.by) / R;
        if (nx < -0.3) I.left = true; if (nx > 0.3) I.right = true; if (ny < -0.55) I.up = true; if (ny > 0.55) I.down = true;
      }
      if (T.btns.jump.down) I.jump = true; if (T.btns.attack.down) I.attack = true;
      if (T.btns.dash.down) I.dash = true; if (T.btns.special.down) I.special = true;
    }
  };
  G.endInput = function () { I.jumpP = I.attackP = I.dashP = I.specialP = I.interactP = I.pauseP = I.mapP = I.invP = I.anyP = false; };
  G.drawTouch = function (ctx) {
    if (!(T.enabled || T.show)) return;
    const s = T.stick, bx = s.on ? s.bx : 120, by = s.on ? s.by : H - 110;
    ctx.globalAlpha = s.on ? 0.9 : 0.45;
    G.drawNamed(ctx, 'hud', 'joyBase', bx - 78, by - 78, 156, 156);
    const kx = s.on ? s.x : bx, ky = s.on ? s.y : by;
    G.drawNamed(ctx, 'hud', 'joyKnob', kx - 36, ky - 36, 72, 72);
    for (const k in T.btns) {
      const b = T.btns[k]; if (b.hidden) continue;
      const sc = b.down ? 0.9 : 1, d = b.r * 2 * sc;
      ctx.globalAlpha = b.down ? 1 : 0.7;
      if (k === 'pause') {
        ctx.fillStyle = '#1b1a1f'; ctx.strokeStyle = b.down ? '#e8e2c8' : '#8a8570'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * sc, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.fillStyle = b.down ? '#fff' : '#cfc9ae'; ctx.fillRect(b.x - 9, b.y - 10, 6, 20); ctx.fillRect(b.x + 3, b.y - 10, 6, 20);
      } else {
        G.drawNamed(ctx, 'hud', b.icon, b.x - d / 2, b.y - d / 2, d, d);
        if (b.down) { ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * sc * 0.92, 0, 6.283); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  };
})(window.G);
