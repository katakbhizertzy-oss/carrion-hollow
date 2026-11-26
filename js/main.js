'use strict';
/* Carrion Hollow - game loop, rooms, camera, rendering */
(function (G) {
  const TS = G.TS, W = G.W, H = G.H;
  let canvas, ctx, last = 0, T = 0, light, lctx;
  G.hitstop = 0; G.shakeAmt = 0; G.fps = 60; G.rt = null; G.deathShown = false; G.trans = null;
  const cam = { x: 0, y: 0 };
  G.shake = function (a) { if (G.settings.shake) G.shakeAmt = Math.max(G.shakeAmt, a); };
  const DARK = { forest: 0.32, ruins: 0.42, cavern: 0.6, kingdom: 0.5 };
  const MUSIC = { forest: 'forest', ruins: 'ruins', cavern: 'cavern', kingdom: 'kingdom' };

  G.loadRoom = function (id, tx, ty) {
    const r = G.rooms[id], S = G.state, prev = G.rt ? G.rt.room : null;
    const tiles = new Uint8Array(r.t);
    for (const k in S.broken) { if (k.indexOf(id + ':') === 0) { const p = k.slice(id.length + 1).split(','); tiles[(+p[1]) * r.w + (+p[0])] = 0; } }
    if (S.doors[id]) for (let i = 0; i < tiles.length; i++) if (tiles[i] === 6) tiles[i] = 0;
    G.rt = { room: r, tiles: tiles, enemies: [], items: [], drops: [], proj: [], boss: null, dirty: false };
    G.buildRoomCache(r, tiles);
    for (let i = 0; i < r.ents.length; i++) {
      const e = r.ents[i];
      if (e.t === 'X') { if (!S.boss) G.spawnBoss(e.x, e.y); } else G.spawnEnemy(e.t, e.x, e.y);
    }
    for (let i = 0; i < r.items.length; i++) { const it = r.items[i]; if (!S.items[it.id]) G.rt.items.push({ type: it.type, id: it.id, x: it.x, y: it.y, got: false }); }
    if (id === 'K3' && S.boss) { /* arena stays open */ }
    G.spawnPlayer(tx * TS + TS / 2, (ty + 1) * TS);
    S.visited[id] = 1; S.room = id;
    G.audio.setMusic(MUSIC[r.area]);
    if (!prev || prev.area !== r.area || prev.id === id) { G.banner.text = r.name; G.banner.sub = G.areaName(r.area); G.banner.t = 3; }
    snapCam();
  };
  G.reloadRoom = function () { const c = G.state.cp; G.loadRoom(c.room, c.tx, c.ty); };
  G.respawn = function () {
    const S = G.state; S.hp = S.maxHp; S.energy = 0; G.deathShown = false; G.ui.clear(); G.mode = 'play'; G.reloadRoom(); G.player.iframes = 1.2; G.saveGame();
  };
  G.startGame = function () {
    G.ui.clear(); G.mode = 'play'; G.deathShown = false; const c = G.state.cp; G.loadRoom(c.room, c.tx, c.ty);
    if (G.state.hp <= 0) G.state.hp = G.state.maxHp;
    G.banner.t = 3;
  };
  G.requestTransition = function (e) { if (!G.trans) G.trans = { t: 0, e: e, sw: false }; };
  function snapCam() {
    const r = G.rt.room, P = G.player; camTarget(r, P); cam.x = G.camX; cam.y = G.camY;
  }
  function camTarget(r, P) {
    const rw = r.w * TS, rh = r.h * TS;
    let tx = P.x - W / 2 + P.face * 50, ty = P.y - H * 0.62;
    G.camX = rw <= W ? (rw - W) / 2 : Math.max(0, Math.min(rw - W, tx));
    G.camY = rh <= H ? (rh - H) / 2 : Math.max(0, Math.min(rh - H, ty));
  }
  function update(dt) {
    const I = G.input, S = G.state;
    if (I.pauseP) { G.ui.openPause(); return; }
    if (I.mapP) { G.ui.openMap(); return; }
    if (I.invP) { G.ui.openInventory(); return; }
    if (G.hitstop > 0) { G.hitstop -= dt; G.updateFx(dt * 0.3); return; }
    if (G.trans) {
      const tr = G.trans; tr.t += dt;
      if (!tr.sw && tr.t >= 0.22) { tr.sw = true; G.loadRoom(tr.e.to, tr.e.tx, tr.e.ty); G.saveGame(); }
      if (tr.t >= 0.46) G.trans = null;
      return;
    }
    S.time += dt; T += dt;
    const rt = G.rt, P = G.player;
    G.updatePlayer(dt); if (G.mode !== 'play') return;
    G.updateEnemies(dt); G.updateBoss(dt); G.updateProj(dt);
    if (rt.boss && !rt.boss.active && !S.boss && P.x < 27 * TS && !P.dead) G.activateBoss();
    if (rt.dirty) { G.buildRoomCache(rt.room, rt.tiles); rt.dirty = false; }
    G.updateFx(dt); G.updateParticles(dt);
    camTarget(rt.room, P);
    const k = 1 - Math.exp(-9 * dt); cam.x += (G.camX - cam.x) * k; cam.y += (G.camY - cam.y) * k;
    G.shakeAmt = Math.max(0, G.shakeAmt - dt * 30);
    for (let i = G.toasts.length - 1; i >= 0; i--) { G.toasts[i].t -= dt; if (G.toasts[i].t <= 0) G.toasts.splice(i, 1); }
    if (G.banner.t > 0) G.banner.t -= dt;
    // ambient motes
    if (Math.random() < 0.25) {
      const a = rt.room.area, col = a === 'cavern' ? '#7fe8f0' : a === 'forest' ? '#bfe89a' : a === 'kingdom' ? '#c9a0e0' : '#c8c2a8';
      G.particle(cam.x + Math.random() * W, cam.y + Math.random() * H, (Math.random() - 0.5) * 10, -8 - Math.random() * 10, 4, 1.5 + Math.random() * 1.5, col, 0, 0);
    }
    const rr = G.touch.btns.interact; rr.hidden = !G.canInteract;
  }
  function blit(cv) {
    const sx = Math.max(0, cam.x), sy = Math.max(0, cam.y), dx = Math.max(0, -cam.x), dy = Math.max(0, -cam.y);
    const sw = Math.min(cv.width - sx, W - dx), sh = Math.min(cv.height - sy, H - dy);
    if (sw > 0 && sh > 0) ctx.drawImage(cv, Math.floor(sx), Math.floor(sy), Math.ceil(sw), Math.ceil(sh), Math.floor(dx), Math.floor(dy), Math.ceil(sw), Math.ceil(sh));
  }
  function renderWorld() {
    const rt = G.rt, r = rt.room, P = G.player;
    const sx = G.shakeAmt ? (Math.random() - 0.5) * G.shakeAmt : 0, sy = G.shakeAmt ? (Math.random() - 0.5) * G.shakeAmt : 0;
    G.drawBg(ctx, r.area, cam.x, cam.y, T);
    ctx.save(); ctx.translate(sx, sy);
    blit(r.cache);
    const cx = cam.x, cy = cam.y;
    G.drawShrines(ctx, cx, cy, T); G.drawItems(ctx, cx, cy, T);
    G.drawEnemies(ctx, cx, cy, T); G.drawBoss(ctx, cx, cy, T); G.drawPlayer(ctx, cx, cy);
    G.drawProj(ctx, cx, cy); G.drawFx(ctx, cx, cy); G.drawParticles(ctx, cx, cy);
    blit(r.front);
    ctx.restore();
    // lighting
    const d = DARK[r.area]; lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, W, H); lctx.fillStyle = 'rgba(2,3,6,' + d + ')'; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    function hole(x, y, rad, a) { const g = lctx.createRadialGradient(x, y, rad * 0.1, x, y, rad); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    hole(P.x - cx + sx, P.y - 30 - cy + sy, 300, 1);
    for (let i = 0; i < r.shrines.length; i++) hole(r.shrines[i].x - cx, r.shrines[i].y - 50 - cy, 200, 0.9);
    for (let i = 0; i < rt.items.length; i++) if (!rt.items[i].got && rt.items[i].type !== 'shard') hole(rt.items[i].x - cx, rt.items[i].y - cy, 110, 0.8);
    if (rt.boss && rt.boss.active) hole(rt.boss.x - cx, rt.boss.y - 70 - cy, 260, 0.8);
    ctx.drawImage(light, 0, 0);
    if (P.hazT > 0 || P.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (Math.max(P.hazT, 0) * 0.8) + ')'; ctx.fillRect(0, 0, W, H); }
    if (P.state === 'hurt' || (P.iframes > 1.0 && !P.dead)) { ctx.fillStyle = 'rgba(160,0,0,' + Math.min(0.25, (P.iframes - 1.0) * 1.2) + ')'; ctx.fillRect(0, 0, W, H); }
    const hpfrac = G.state.hp / G.state.maxHp; if (hpfrac <= 0.34 && !P.dead) { const g = ctx.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 620); g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, 'rgba(120,0,0,0.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    G.drawHud(ctx, T);
    if (G.trans) { const a = G.trans.t < 0.22 ? G.trans.t / 0.22 : 1 - (G.trans.t - 0.22) / 0.24; ctx.fillStyle = 'rgba(0,0,0,' + Math.max(0, Math.min(1, a)) + ')'; ctx.fillRect(0, 0, W, H); }
    if (P.dead) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.75, P.deadT * 0.5) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  const menuAnim = new G.Animator('player');
  function renderMenu(dt) {
    T += dt; menuAnim.play('idle'); menuAnim.update(dt);
    G.drawBg(ctx, 'forest', T * 25, 0, T);
    ctx.fillStyle = 'rgba(4,8,6,0.55)'; ctx.fillRect(0, 0, W, H);
    G.drawProp(ctx, 'arch', 700, 470, 1.05, 0.55); G.drawProp(ctx, 'bush', 220, 480, 0.8, 0.7);
    ctx.fillStyle = '#10150f'; ctx.fillRect(0, 470, W, 70);
    for (let x = 0; x < W; x += 48) { const f = G.named('tiles', 'g' + (1 + (x / 48) % 4)); ctx.drawImage(G.assets.img.tiles, f[0], f[1], f[2], f[3], x, 468, 49, 50); }
    G.drawFrame(ctx, 'player', menuAnim.frame(), 600, 470, 1.15, true);
    if (Math.random() < 0.3) G.particle(Math.random() * W, H, (Math.random() - 0.5) * 10, -20, 5, 2, '#bfe89a', 0, 0);
    G.updateParticles(dt); G.drawParticles(ctx, 0, 0);
    const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 600); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    let dt = (ts - last) / 1000; last = ts; if (!(dt > 0)) dt = 0.016; if (dt > 0.05) dt = 0.05;
    G.fps += ((1 / dt) - G.fps) * 0.05;
    if (G.mode === 'ui' && G.input.pauseP) { const pn = document.querySelector('#ui .panel'); if (pn && !pn.classList.contains('death') && !pn.classList.contains('menu') && !pn.classList.contains('shrine') && !pn.classList.contains('victory')) { G.ui.close(); G.input.pauseP = false; } }
    G.updateInput();
    if (G.mode === 'play') {
      update(dt); if (G.mode === 'play' || G.mode === 'ui') renderWorld();
    } else if (G.mode === 'ui') { if (G.rt) renderWorld(); G.ui && 0; }
    else if (G.mode === 'menu') renderMenu(dt);
    if (G.mode !== 'menu') G.drawTouch(ctx);
    G.endInput();
  }
  G.frame = frame;
  G.applyTouchSetting = function () {
    const t = G.touch, s = G.settings.touch, has = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (s === 'on') { t.enabled = true; t.show = true; } else if (s === 'off') { t.enabled = false; t.show = false; } else { t.enabled = has; t.show = has; }
  };
  G.boot = function () {
    canvas = document.getElementById('game'); canvas.width = W; canvas.height = H; ctx = canvas.getContext('2d');
    light = document.createElement('canvas'); light.width = W; light.height = H; lctx = light.getContext('2d');
    G.loadSettings(); G.ui.init(); G.initTouch(canvas); G.applyTouchSetting();
    const ld = document.getElementById('loading');
    G.loadAssets(function (p) { if (ld) ld.querySelector('i').style.width = Math.round(p * 100) + '%'; }).then(function () {
      if (ld) ld.remove();
      if (G.assets.missing.length) G.toast('Aset hilang: ' + G.assets.missing.join(', '), 6);
      G.mode = 'menu'; G.ui.showMenu(); requestAnimationFrame(frame);
    }).catch(function (e) { if (ld) ld.querySelector('b').textContent = 'Gagal memuat: ' + e.message + ' (jalankan lewat server HTTP)'; console.error(e); });
    const unlock = function () { G.audio.init(); }; ['pointerdown', 'keydown', 'touchstart'].forEach(function (n) { window.addEventListener(n, unlock, { passive: true }); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && G.mode === 'play') G.ui.openPause(); });
    window.addEventListener('keydown', function (e) { if (G.mode === 'menu' && e.code === 'Enter') { const b = document.querySelector('#ui .btn'); if (b) b.click(); } });
  };
})(window.G);
window.addEventListener('DOMContentLoaded', function () { window.G.boot(); });
