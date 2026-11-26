'use strict';
/* Carrion Hollow - sprite/animation system, FX and particles */
window.G = window.G || {};
(function (G) {
  G.W = 960; G.H = 540; G.TS = 48;
  G.assets = { img: {}, man: null, missing: [] };

  function makeFallback(n) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 2400;
    const x = c.getContext('2d');
    x.fillStyle = '#ff00ff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#000'; x.font = 'bold 40px monospace';
    for (let yy = 0; yy < c.height; yy += 200) x.fillText('MISSING ASSET: ' + n, 20, yy + 60);
    return c;
  }
  G.loadAssets = function (onProgress) {
    return fetch('assets/manifest.json').then(function (r) {
      if (!r.ok) throw new Error('assets/manifest.json tidak ditemukan');
      return r.json();
    }).then(function (man) {
      G.assets.man = man;
      const names = Object.keys(man); let done = 0;
      return Promise.all(names.map(function (n) {
        return new Promise(function (res) {
          const im = new Image();
          im.onload = function () { G.assets.img[n] = im; done++; if (onProgress) onProgress(done / names.length); res(); };
          im.onerror = function () { // clearly identified temporary fallback
            console.warn('Asset hilang, pakai fallback magenta:', man[n].file);
            G.assets.missing.push(n); G.assets.img[n] = makeFallback(n); done++;
            if (onProgress) onProgress(done / names.length); res();
          };
          im.src = man[n].file;
        });
      }));
    });
  };

  G.drawFrame = function (ctx, sheet, id, x, y, s, flip, alpha) {
    const sh = G.assets.man[sheet], f = sh.frames[id]; if (!f) return;
    ctx.save();
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(G.assets.img[sheet], f[0], f[1], f[2], f[3], -f[4] * s, -f[5] * s, f[2] * s, f[3] * s);
    ctx.restore();
  };
  const fl = document.createElement('canvas'); fl.width = 600; fl.height = 600;
  const fx = fl.getContext('2d');
  G.drawFrameTint = function (ctx, sheet, id, x, y, s, flip, color, amt, alpha) {
    const sh = G.assets.man[sheet], f = sh.frames[id]; if (!f) return;
    const w = Math.min(600, Math.ceil(f[2] * s)), h = Math.min(600, Math.ceil(f[3] * s));
    fx.globalCompositeOperation = 'source-over'; fx.globalAlpha = 1; fx.clearRect(0, 0, 600, 600);
    fx.drawImage(G.assets.img[sheet], f[0], f[1], f[2], f[3], 0, 0, w, h);
    fx.globalCompositeOperation = 'source-atop'; fx.globalAlpha = amt; fx.fillStyle = color; fx.fillRect(0, 0, w, h);
    fx.globalCompositeOperation = 'source-over'; fx.globalAlpha = 1;
    ctx.save(); ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(fl, 0, 0, w, h, -f[4] * s, -f[5] * s, w, h);
    ctx.restore();
  };
  // named frame (tiles / hud): [x,y,w,h]
  G.named = function (sheet, name) { return G.assets.man[sheet][sheet === 'tiles' || sheet === 'hud' ? 'names' : 'frames'][name]; };
  G.drawNamed = function (ctx, sheet, name, dx, dy, dw, dh) {
    const f = G.named(sheet, name); if (!f) return;
    ctx.drawImage(G.assets.img[sheet], f[0], f[1], f[2], f[3], dx, dy, dw === undefined ? f[2] : dw, dh === undefined ? f[3] : dh);
  };
  // draw a named prop with bottom-centre anchor, uniform scale
  G.drawProp = function (ctx, name, x, y, s, alpha) {
    const f = G.named('tiles', name); if (!f) return;
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.drawImage(G.assets.img.tiles, f[0], f[1], f[2], f[3], x - f[2] * s / 2, y - f[3] * s, f[2] * s, f[3] * s);
    if (alpha !== undefined) ctx.globalAlpha = 1;
  };

  G.Animator = function (sheet) { this.sheet = sheet; this.cur = ''; this.def = null; this.t = 0; this.i = 0; this.done = false; this.speed = 1; };
  G.Animator.prototype.play = function (name, force) {
    if (this.cur === name && !force) return;
    const d = G.assets.man[this.sheet].anims[name];
    if (!d) { console.warn('anim tidak ada', this.sheet, name); return; }
    this.cur = name; this.def = d; this.t = 0; this.i = 0; this.done = false;
  };
  G.Animator.prototype.update = function (dt) {
    const d = this.def; if (!d) return;
    this.t += dt * this.speed; const L = d.f.length, n = Math.floor(this.t * d.fps);
    if (d.loop) this.i = n % L; else if (n >= L) { this.i = L - 1; this.done = true; } else this.i = n;
  };
  G.Animator.prototype.frame = function () { return this.def.f[this.i]; };
  G.Animator.prototype.length = function () { return this.def.f.length; };
  G.Animator.prototype.duration = function () { return this.def.f.length / this.def.fps; };

  // ---------- VFX pool ----------
  const FX = []; for (let i = 0; i < 64; i++) FX.push({ on: false, name: '', t: 0, x: 0, y: 0, s: 1, flip: false, rot: 0, a: 1, fps: 16, add: false });
  G.spawnFx = function (name, x, y, s, flip, rot, fps, add) {
    const d = G.assets.man.vfx.anims[name]; if (!d) return;
    for (let i = 0; i < FX.length; i++) if (!FX[i].on) {
      const f = FX[i]; f.on = true; f.name = name; f.t = 0; f.x = x; f.y = y; f.s = s || 1; f.flip = !!flip; f.rot = rot || 0; f.fps = fps || d.fps; f.add = !!add; return;
    }
  };
  G.updateFx = function (dt) {
    for (let i = 0; i < FX.length; i++) { const f = FX[i]; if (!f.on) continue; f.t += dt; const d = G.assets.man.vfx.anims[f.name]; if (f.t * f.fps >= d.f.length) f.on = false; }
  };
  G.drawFx = function (ctx, cx, cy) {
    for (let i = 0; i < FX.length; i++) {
      const f = FX[i]; if (!f.on) continue;
      if (f.x < cx - 300 || f.x > cx + G.W + 300 || f.y < cy - 300 || f.y > cy + G.H + 300) continue;
      const d = G.assets.man.vfx.anims[f.name], fr = d.f[Math.min(d.f.length - 1, Math.floor(f.t * f.fps))];
      ctx.save(); ctx.translate(f.x - cx, f.y - cy); if (f.rot) ctx.rotate(f.rot);
      if (f.add) ctx.globalCompositeOperation = 'lighter';
      G.drawFrame(ctx, 'vfx', fr, 0, 0, f.s, f.flip);
      ctx.restore();
    }
  };

  // ---------- particles ----------
  const PT = []; for (let i = 0; i < 180; i++) PT.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff', grav: 0, shape: 0 });
  G.particle = function (x, y, vx, vy, life, size, color, grav, shape) {
    for (let i = 0; i < PT.length; i++) if (!PT[i].on) {
      const p = PT[i]; p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.size = size; p.color = color; p.grav = grav || 0; p.shape = shape || 0; return;
    }
  };
  G.burst = function (x, y, n, color, spd, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = (0.4 + Math.random() * 0.6) * spd;
      G.particle(x, y, Math.cos(a) * s, Math.sin(a) * s - spd * 0.2, life * (0.6 + Math.random() * 0.5), size * (0.6 + Math.random() * 0.8), color, 500, 1);
    }
  };
  G.updateParticles = function (dt) {
    for (let i = 0; i < PT.length; i++) {
      const p = PT[i]; if (!p.on) continue;
      p.life -= dt; if (p.life <= 0) { p.on = false; continue; }
      p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
  };
  G.drawParticles = function (ctx, cx, cy) {
    for (let i = 0; i < PT.length; i++) {
      const p = PT[i]; if (!p.on) continue;
      const a = Math.max(0, p.life / p.max); ctx.globalAlpha = a; ctx.fillStyle = p.color;
      const x = p.x - cx, y = p.y - cy, s = p.size * (0.5 + a * 0.5);
      if (p.shape === 1) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(x, y, s, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  };
})(window.G);
