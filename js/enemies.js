'use strict';
/* Carrion Hollow - enemy AI (idle/patrol/chase/attack/hurt/dead) and boss encounter */
(function (G) {
  const TS = G.TS; let UID = 1;
  const EC = {
    a: { hp: 3, w: 44, h: 28, s: 0.5, move: 'crawler_walk', atk: 'crawler_atk', death: 'crawler_death', speed: 55, chase: 120, detect: 250, range: 80, tele: 0.35, rec: 0.6, kb: 240, shards: 2 },
    f: { hp: 2, w: 34, h: 36, s: 0.42, move: 'wasp_fly', atk: 'wasp_atk', death: 'wasp_death', speed: 50, chase: 140, detect: 340, range: 0, tele: 0.5, rec: 0.9, kb: 200, shards: 2, fly: 1 },
    g: { hp: 6, w: 80, h: 44, s: 0.5, move: 'beetle_walk', atk: 'beetle_run', death: null, speed: 50, chase: 90, detect: 320, range: 270, tele: 0.55, rec: 1.0, kb: 140, shards: 4, armor: 1 },
    m: { hp: 5, w: 56, h: 66, s: 0.38, move: 'mush_idle', atk: 'mush_atk', death: 'mush_death', speed: 28, chase: 0, detect: 340, range: 340, tele: 0.75, rec: 1.4, kb: 100, shards: 4 },
    p: { hp: 4, w: 34, h: 68, s: 0.36, move: 'spear_walk', atk: 'spear_atk', death: null, speed: 60, chase: 130, detect: 340, range: 135, tele: 0.4, rec: 0.7, kb: 200, shards: 3 },
    E: { hp: 14, w: 46, h: 80, s: 0.33, move: 'elite_walk', atk: 'elite_atk', death: 'elite_death', speed: 50, chase: 165, detect: 430, range: 140, tele: 0.5, rec: 0.9, kb: 90, shards: 10 }
  };
  G.spawnEnemy = function (t, x, y) {
    const c = EC[t], e = { uid: UID++, t: t, c: c, x: x, y: y, ox: x, oy: y, w: c.w, h: c.h, vx: 0, vy: 0, hp: c.hp, face: Math.random() < 0.5 ? -1 : 1, state: 'patrol', st: 0, cd: 0.5, flash: 0, hurtT: 0, dead: false, dt: 0, gone: false,
      anim: new G.Animator('enemies'), armor: false, n: 0, hit: false, bob: Math.random() * 6 };
    if (c.fly) { e.y = y - 70; e.oy = e.y; }
    e.anim.play(c.move); G.rt.enemies.push(e); return e;
  };
  function floorAhead(e, dir) { return G.solidPx(e.x + dir * (e.w / 2 + 8), e.y + 8); }
  G.hurtEnemy = function (e, dmg, dir, kind, pierce) {
    const c = e.c;
    if (e.armor) { G.audio.play('clink'); G.burst(e.x + dir * -20, e.y - 20, 6, '#e8e8ff', 220, 0.3, 2); G.spawnFx('hit', e.x - dir * 30, e.y - 24, 0.4, false, 0, 24, true); return false; }
    e.hp -= dmg; e.flash = 0.12; G.audio.play('hit');
    G.spawnFx('hit', e.x, e.y - e.h / 2, 0.7, false, 0, 22, true); G.burst(e.x, e.y - e.h / 2, 7, '#d8d0b0', 220, 0.4, 3);
    if (e.hp <= 0) { kill(e); return true; }
    e.hurtT = c.fly ? 0.18 : 0.2; e.vx = dir * c.kb; if (!c.fly) e.vy = -140; else e.vy = -40;
    if (e.state === 'tele') { e.state = 'chase'; e.anim.speed = 1; e.anim.play(c.move); }
    return true;
  };
  function kill(e) {
    e.dead = true; e.dt = 0; e.state = 'dead'; G.audio.play('kill'); G.state.kills++;
    if (e.c.death) { e.anim.speed = 1; e.anim.play(e.c.death, true); }
    G.dropShards(e.x, e.y - e.h / 2, e.c.shards); G.spawnFx('burst', e.x, e.y - 10, 0.5, false, 0, 18); e.vx *= 0.5;
    G.hitstop = Math.max(G.hitstop, 0.07);
  }
  function updateEnemy(e, dt) {
    const c = e.c, P = G.player; e.anim.update(dt); e.flash -= dt;
    if (e.dead) {
      e.dt += dt; if (!c.fly) { e.vy += 2000 * dt; } else e.vy += 900 * dt; e.vx *= 0.92; G.moveBody(e, dt); if (e.dt > (c.death ? 1.6 : 0.7)) e.gone = true; return;
    }
    const dx = P.x - e.x, ady = (P.y - 27) - (e.y - e.h / 2), dist = Math.abs(dx);
    if (dist > 1100) return;
    e.st -= dt; e.cd -= dt;
    if (e.hurtT > 0) { e.hurtT -= dt; if (!c.fly) e.vy += 2000 * dt; e.vx *= 0.9; G.moveBody(e, dt); return; }
    const canSee = !P.dead;
    switch (e.state) {
      case 'patrol': case 'idle': {
        if (c.fly) {
          e.bob += dt; e.vx = e.face * c.speed; e.vy = Math.sin(e.bob * 2) * 30 + (e.oy - e.y) * 1.5;
          if (Math.abs(e.x - e.ox) > 120 || e.hitX) e.face = e.x > e.ox ? -1 : 1;
        } else if (c.speed > 0) {
          e.vx = e.face * c.speed; if (e.t === 'm') { e.vx *= (Math.sin(e.bob += dt) > 0.5 ? 1 : 0); }
          if (e.hitX || !floorAhead(e, e.face) || Math.abs(e.x - e.ox) > 170) e.face = -e.face;
        }
        if (canSee && dist < c.detect && Math.abs(ady) < (c.fly ? 260 : 140)) { e.state = e.t === 'm' ? 'chase' : 'chase'; e.anim.play(c.move); }
        break; }
      case 'chase': {
        e.face = dx > 0 ? 1 : -1;
        if (c.fly) {
          const tx = P.x, ty = P.y - 130; e.vx += Math.sign(tx - e.x) * 500 * dt; e.vx = Math.max(-c.chase, Math.min(c.chase, e.vx)); e.vy = (ty - e.y) * 2.2;
          if (e.cd <= 0 && dist < 90) { e.state = 'tele'; e.st = c.tele; e.vx = 0; e.vy = 0; G.audio.play('tele'); }
        } else {
          if (e.t === 'm') e.vx = 0;
          else if (dist > c.range * 0.55 || e.t === 'g') { e.vx = e.face * c.chase; if (e.hitX || !floorAhead(e, e.face)) e.vx = 0; } else e.vx = 0;
          if (e.cd <= 0 && dist < c.range && Math.abs(ady) < 120 && canSee) { e.state = 'tele'; e.st = c.tele; e.vx = 0; e.anim.play(c.atk, true); e.anim.speed = 0; G.audio.play('tele'); if (e.armor !== undefined && c.armor) e.armor = true; }
          if (dist > c.detect * 1.6 || (!canSee)) { e.state = 'patrol'; }
        }
        break; }
      case 'tele': {
        e.vx = 0; if (c.fly) { e.vy = 0; e.x += (Math.random() - 0.5) * 3; }
        e.face = dx > 0 ? 1 : -1;
        if (e.st <= 0) { startAtk(e, dx, ady); }
        break; }
      case 'atk': {
        attackTick(e, dt, dx);
        break; }
      case 'rec': {
        e.vx *= 0.85; if (c.fly) { e.vy = -90; }
        if (e.st <= 0) { e.state = 'chase'; e.cd = 0.6; e.armor = !!c.armor && false; e.anim.speed = 1; e.anim.play(c.move); }
        break; }
    }
    if (!c.fly) e.vy += 2000 * dt;
    G.moveBody(e, dt);
    if (c.fly && e.state !== 'atk') { /* flyers ignore floor */ }
    // contact damage
    if (!P.dead && G.overlap(e.x - e.w / 2 + 4, e.y - e.h + 4, e.w - 8, e.h - 6, P.x - P.w / 2, P.y - P.h, P.w, P.h)) G.hurtPlayer(1, e.x);
  }
  function startAtk(e, dx, ady) {
    const c = e.c, P = G.player; e.state = 'atk'; e.hit = false; e.n = 1; e.anim.speed = 1; e.anim.play(c.atk, true);
    switch (e.t) {
      case 'a': e.st = 0.25; e.vx = e.face * 340; break;
      case 'g': e.st = 1.0; e.vx = e.face * 400; e.anim.play('beetle_run', true); G.audio.play('dash'); break;
      case 'p': e.st = 0.3; e.vx = e.face * 60; G.audio.play('atk'); break;
      case 'E': e.st = 0.28; e.vx = e.face * 300; G.audio.play('atk3'); break;
      case 'm': {
        e.st = 0.35; G.audio.play('spore');
        for (let k = -2; k <= 2; k++) G.spawnProj({ own: false, kind: 'spore', x: e.x, y: e.y - e.h + 8, vx: k * 80 + e.face * 40, vy: -420 - Math.abs(k) * 20, g: 900, w: 14, h: 14, dmg: 1, life: 1.8 });
        break; }
      case 'f': {
        const tx = P.x - e.x, ty = (P.y - 27) - (e.y - e.h / 2), d = Math.hypot(tx, ty) || 1;
        e.vx = tx / d * 540; e.vy = ty / d * 540; e.st = 0.7; G.audio.play('dash'); break; }
    }
  }
  function attackTick(e, dt, dx) {
    const c = e.c, P = G.player;
    if (e.t === 'p' || e.t === 'E') {
      const reach = e.t === 'p' ? 125 : 135, x0 = e.face > 0 ? e.x : e.x - reach;
      if (!e.hit && !P.dead && G.overlap(x0, e.y - e.h + 6, reach, e.h - 8, P.x - P.w / 2, P.y - P.h, P.w, P.h)) { e.hit = true; G.hurtPlayer(e.t === 'E' ? 2 : 1, e.x); }
      if (e.t === 'p') e.vx *= 0.9;
    }
    if (e.t === 'f') { if (G.solidPx(e.x, e.y - e.h / 2) || e.hitX || e.onGround) e.st = 0; }
    if (e.t === 'g' && e.hitX) { e.state = 'rec'; e.st = c.rec; e.armor = false; e.vx = 0; G.shake(4); G.burst(e.x + e.face * 40, e.y - 20, 8, '#8d8a7a', 160, 0.4, 3); e.anim.play(c.move); return; }
    if (!c.fly) e.vy += 2000 * dt;
    if (e.st <= 0) {
      if (e.t === 'E' && e.n < 2) { e.n++; e.hit = false; e.st = 0.28; e.face = dx > 0 ? 1 : -1; e.vx = e.face * 300; e.anim.play(c.atk, true); G.audio.play('atk3'); return; }
      e.state = 'rec'; e.st = c.rec; e.cd = 0.5; e.vx = 0; e.armor = false;
      if (e.t === 'f') { e.anim.play(c.move); }
      else e.anim.play(c.move);
    }
  }
  G.updateEnemies = function (dt) {
    const L = G.rt.enemies;
    for (let i = L.length - 1; i >= 0; i--) { updateEnemy(L[i], dt); if (L[i].gone) L.splice(i, 1); }
  };
  G.drawEnemies = function (ctx, cx, cy, t) {
    const L = G.rt.enemies;
    for (let i = 0; i < L.length; i++) {
      const e = L[i], x = e.x - cx, y = e.y - cy;
      if (x < -150 || x > G.W + 150 || y < -150 || y > G.H + 200) continue;
      if (!e.anim.def) continue;
      const fr = e.anim.frame(); let a = 1;
      if (e.dead && !e.c.death) a = Math.max(0, 1 - e.dt / 0.7);
      else if (e.dead && e.dt > 1.1) a = Math.max(0, 1 - (e.dt - 1.1) / 0.5);
      if (e.flash > 0) G.drawFrameTint(ctx, 'enemies', fr, x, y, e.c.s, e.face < 0, '#fff', 0.75, a);
      else if (e.state === 'tele') G.drawFrameTint(ctx, 'enemies', fr, x, y, e.c.s, e.face < 0, '#ff2a1a', 0.25 + 0.25 * Math.sin(t * 40), a);
      else if (e.armor && e.state === 'atk') G.drawFrameTint(ctx, 'enemies', fr, x, y, e.c.s, e.face < 0, '#9ab4ff', 0.18, a);
      else G.drawFrame(ctx, 'enemies', fr, x, y, e.c.s, e.face < 0, a);
      if (e.state === 'tele') G.drawWarn(ctx, x, y - e.h - 22, t);
    }
  };

  // ====================== BOSS: Penjaga Bangkai ======================
  const BS = 0.62, TELE = { slash: 0.65, sweep: 0.6, dashatk: 0.6, slam: 0.7 };
  G.spawnBoss = function (x, y) {
    G.rt.boss = { x: x, y: y, w: 72, h: 136, vx: 0, vy: 0, hp: 60, maxHp: 60, face: 1, state: 'dormant', st: 0, phase: 1, pat: '', anim: new G.Animator('boss'), flash: 0, dead: false, active: false, hit: false, inv: true, rock: 0, dt: 0, airT: 0, fx: 0 };
    G.rt.boss.anim.play('idle');
  };
  G.activateBoss = function () {
    const b = G.rt.boss, r = G.rt.room; b.active = true; b.state = 'intro'; b.st = 1.6; b.inv = true; b.anim.play('roar', true);
    for (let y = 8; y <= 10; y++) G.rt.tiles[y * r.w + 33] = 10; G.rt.dirty = true;
    G.audio.play('door'); G.audio.play('roar'); G.audio.setMusic('boss'); G.shake(10);
  };
  G.hurtBoss = function (dmg, dir) {
    const b = G.rt.boss; if (!b || b.dead || !b.active || b.inv) return false;
    b.hp -= dmg; b.flash = 0.1; G.audio.play('hit'); G.spawnFx('hit', b.x, b.y - 70, 0.9, false, 0, 22, true); G.burst(b.x, b.y - 70, 8, '#bfc8d8', 240, 0.4, 3);
    if (b.state === 'idle' || b.state === 'walk' || b.state === 'rec') b.vx = dir * 70;
    if (b.hp <= 0) { b.hp = 0; b.dead = true; b.state = 'dying'; b.dt = 0; b.anim.speed = 1; b.anim.play('death', true); G.audio.play('kill'); G.audio.play('roar'); G.hitstop = 0.25; G.shake(14); G.rt.proj.length = 0; return true; }
    if (b.phase === 1 && b.hp <= b.maxHp / 2) { b.phase = 2; b.state = 'roar'; b.st = 1.7; b.inv = true; b.rock = 0; b.anim.speed = 1; b.anim.play('roar', true); G.audio.play('roar'); G.shake(12); }
    return true;
  };
  function choose(b, dist) {
    const m = b.phase === 2 ? 0.8 : 1, r = Math.random(); let pat;
    if (dist > 380) pat = r < 0.5 ? 'dashatk' : 'walk';
    else if (dist < 200) pat = r < 0.5 ? 'slash' : 'sweep';
    else pat = r < 0.4 ? 'slam' : r < 0.7 ? 'dashatk' : 'slash';
    if (b.phase === 2 && Math.random() < 0.25 && pat !== 'walk') pat = 'slam';
    if (pat === 'walk') { b.state = 'walk'; b.st = 1.3; b.anim.speed = 1; b.anim.play('walk'); return; }
    b.pat = pat; b.state = 'tele'; b.st = TELE[pat] * m; b.hit = false; b.anim.play(pat, true); b.anim.speed = 0; G.audio.play('tele');
  }
  function rectHit(b, x0, y0, w, h, dmg) {
    const P = G.player; if (!b.hit && !P.dead && G.overlap(x0, y0, w, h, P.x - P.w / 2, P.y - P.h, P.w, P.h)) { b.hit = true; G.hurtPlayer(dmg, b.x); }
  }
  G.updateBoss = function (dt) {
    const b = G.rt.boss; if (!b) return;
    const P = G.player, rt = G.rt; b.anim.update(dt); b.flash -= dt;
    if (!b.active) { return; }
    const dx = P.x - b.x, dist = Math.abs(dx); b.st -= dt;
    const m = b.phase === 2 ? 1.25 : 1;
    if (b.state === 'dying') {
      b.dt += dt; b.vx *= 0.9; b.vy += 2000 * dt; G.moveBody(b, dt);
      if (b.dt > 1.8 && !b.fin) { b.fin = true; G.bossDefeated(); }
      return;
    }
    switch (b.state) {
      case 'intro': b.inv = true; if (b.st <= 0) { b.inv = false; b.state = 'idle'; b.st = 0.5; b.anim.speed = 1; b.anim.play('idle'); } break;
      case 'roar':
        b.vx = 0; b.rock -= dt;
        if (b.rock <= 0) { b.rock = 0.3; G.spawnProj({ own: false, kind: 'rock', x: b.x + (Math.random() * 700 - 520), y: 40, vx: 0, vy: 50, g: 1200, w: 26, h: 26, dmg: 1, life: 4 }); G.shake(5); }
        if (b.st <= 0) { b.inv = false; b.state = 'rec'; b.st = 0.5; b.anim.play('idle', true); }
        break;
      case 'idle': b.vx = 0; b.face = dx > 0 ? 1 : -1; if (b.st <= 0) choose(b, dist); break;
      case 'walk': b.face = dx > 0 ? 1 : -1; b.vx = b.face * 120 * m; if (dist < 170 || b.st <= 0 || b.hitX) { b.vx = 0; choose(b, dist); } break;
      case 'tele': b.vx = 0; b.face = dx > 0 ? 1 : -1;
        if (b.st <= 0) {
          b.state = 'act'; b.anim.speed = 1; b.hit = false; b.fx = 0; b.anim.play(b.pat, true);
          if (b.pat === 'slash') b.st = b.anim.duration() / (m > 1 ? 1.1 : 1);
          else if (b.pat === 'sweep') { b.st = b.anim.duration(); b.vx = b.face * 160; }
          else if (b.pat === 'dashatk') { b.st = 0.4; b.vx = b.face * 830; G.audio.play('dash'); }
          else if (b.pat === 'slam') { b.vy = -820; b.vx = Math.max(-430, Math.min(430, dx / 0.68)); b.anim.speed = 0; b.airT = 0; G.audio.play('jump'); }
        }
        break;
      case 'act': {
        const f = b.face, i = b.anim.i;
        if (b.pat === 'slash') {
          if (i >= 3 && i <= 4) rectHit(b, f > 0 ? b.x : b.x - 190, b.y - 150, 190, 150, 2);
          if (i >= 3 && !b.fx) { b.fx = 1; G.spawnFx('slash', b.x + f * 90, b.y - 70, 1.1, f < 0, 0, 16, true); G.audio.play('atk3'); G.shake(5); }
          if (b.st <= 0) { b.state = 'rec'; b.st = 0.55 / m; b.anim.play('idle', true); }
        } else if (b.pat === 'sweep') {
          b.vx *= 0.96; if (i >= 1) rectHit(b, f > 0 ? b.x - 20 : b.x - 220, b.y - 90, 240, 90, 2);
          if (i >= 1 && !b.fx) { b.fx = 1; G.spawnFx('slash', b.x + f * 100, b.y - 40, 1.2, f < 0, 0, 16, true); G.audio.play('atk3'); G.shake(4); }
          if (b.st <= 0) { b.state = 'rec'; b.st = 0.6 / m; b.vx = 0; b.anim.play('idle', true); }
        } else if (b.pat === 'dashatk') {
          rectHit(b, b.x - 55, b.y - 130, 110, 130, 2);
          if (Math.random() < 0.6) G.particle(b.x - f * 40, b.y - 20 - Math.random() * 90, -f * 80, 0, 0.3, 3, '#9aa6b8', 0, 0);
          if (b.st <= 0 || b.hitX) { b.state = 'rec'; b.st = 0.9 / m; b.vx = 0; if (b.hitX) G.shake(6); b.anim.play('idle', true); }
        } else if (b.pat === 'slam') {
          b.airT += dt;
          if (b.airT > 0.2 && b.onGround) {
            b.vx = 0; b.anim.speed = 1; b.anim.play('slam', true); G.audio.play('slam'); G.shake(14); G.spawnFx('burst', b.x, b.y - 6, 1, false, 0, 16);
            for (let k = 0; k < 2; k++) G.spawnProj({ own: false, kind: 'shock', x: b.x + (k ? 40 : -40), y: b.y - 18, vx: (k ? 1 : -1) * 380 * (m > 1 ? 1.2 : 1), vy: 0, w: 56, h: 36, dmg: 1, life: 1.5 });
            if (b.phase === 2) { G.spawnProj({ own: false, kind: 'rock', x: P.x, y: 40, vx: 0, vy: 50, g: 1300, w: 26, h: 26, dmg: 1, life: 3 }); }
            rectHit(b, b.x - 70, b.y - 40, 140, 44, 2);
            b.state = 'rec'; b.st = 1.0 / m; b.fx = 0;
          }
        }
        break; }
      case 'rec': b.vx *= 0.85; if (b.st <= 0) { b.state = 'idle'; b.st = 0.35; b.anim.speed = 1; b.anim.play('idle', true); } break;
    }
    b.vy += 2000 * dt; G.moveBody(b, dt);
    if (b.x < 80) b.x = 80;
    if (!P.dead && b.state !== 'intro' && G.overlap(b.x - b.w / 2 + 10, b.y - b.h + 8, b.w - 20, b.h - 10, P.x - P.w / 2, P.y - P.h, P.w, P.h)) G.hurtPlayer(1, b.x);
  };
  G.drawBoss = function (ctx, cx, cy, t) {
    const b = G.rt.boss; if (!b) return;
    const fr = b.anim.frame(), x = b.x - cx, y = b.y - cy, flip = b.face < 0;
    let a = 1; if (b.state === 'dying' && b.dt > 1.4) a = Math.max(0, 1 - (b.dt - 1.4) / 0.6) * 1;
    if (b.flash > 0) G.drawFrameTint(ctx, 'boss', fr, x, y, BS, flip, '#ffffff', 0.7, a);
    else if (b.state === 'tele') { G.drawFrameTint(ctx, 'boss', fr, x, y, BS, flip, '#ff2a1a', 0.25 + 0.25 * Math.sin(t * 40), a); G.drawWarn(ctx, x, y - b.h - 30, t); }
    else if (b.state === 'roar' || b.state === 'intro') { G.drawFrameTint(ctx, 'boss', fr, x + (Math.random() - 0.5) * 3, y, BS, flip, '#3df0ff', 0.2, a); }
    else G.drawFrame(ctx, 'boss', fr, x, y, BS, flip, a);
  };
  G.bossDefeated = function () {
    const S = G.state, rt = G.rt, r = rt.room;
    S.boss = true; for (let y = 8; y <= 10; y++) rt.tiles[y * r.w + 33] = 0; rt.dirty = true;
    G.dropShards(rt.boss.x, rt.boss.y - 80, 30); G.audio.setMusic('kingdom'); G.audio.play('item');
    rt.items.push({ type: 'heart', id: 'hp3', x: 17 * TS + 24, y: 9 * TS + 10, got: false });
    G.saveGame(); G.ui.victory();
  };
})(window.G);
