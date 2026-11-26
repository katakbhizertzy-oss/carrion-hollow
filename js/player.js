'use strict';
/* Carrion Hollow - player controller, combat hits, projectiles, pickups, interactables */
(function (G) {
  const TS = G.TS, I = G.input;
  const RUN = 300, ACC = 2600, FR = 3400, AACC = 1900, AFR = 900, GRAV = 2300, MAXF = 880, JUMP = 820, DJ = 700, WS = 110, WJV = 760, WJX = 400, DASHV = 780, SC = 0.36;
  const P = G.player = { x: 0, y: 0, w: 26, h: 60, vx: 0, vy: 0, face: 1, onGround: false, py: 0, anim: new G.Animator('player'), state: 'free',
    iframes: 0, hurtT: 0, coyote: 0, jbuf: 0, dashT: 0, dashCd: 0, canDash: true, djUsed: false, jumping: false, lockT: 0, wallDir: 0, landT: 0, djT: 0,
    comboStep: 0, comboT: 0, atkT: 0, A: { kind: '', t: 0, dur: 0, hit: {}, queued: false }, dead: false, deadT: 0, safe: { x: 0, y: 0 }, safeT: 0, specCd: 0, prevVy: 0, flash: 0, wasGround: false, hazT: 0, doorMsg: 0 };
  G.spawnPlayer = function (x, y) {
    P.x = x; P.y = y; P.vx = P.vy = 0; P.state = 'free'; P.dead = false; P.iframes = 0.8; P.hurtT = 0; P.atkT = 0; P.dashT = 0; P.lockT = 0; P.comboStep = 0; P.comboT = 0;
    P.safe.x = x; P.safe.y = y; P.anim.play('idle', true); P.A.queued = false;
  };
  const swordDmg = function () { return 1 + G.state.up.sword; };
  G.hurtPlayer = function (dmg, srcX) {
    const S = G.state; if (P.iframes > 0 || P.dead || P.state === 'dash') return false;
    S.hp -= dmg; P.iframes = 1.2; P.hurtT = 0.28; P.state = 'hurt'; P.atkT = 0; P.A.queued = false;
    const d = P.x >= srcX ? 1 : -1; P.vx = d * 300; P.vy = -320;
    G.hitstop = 0.1; G.shake(9); G.audio.play('hurt'); G.burst(P.x, P.y - 30, 12, '#cfd8e6', 260, 0.5, 3);
    G.spawnFx('hit', P.x, P.y - 30, 0.7, false, 0, 22, true);
    if (S.hp <= 0) { S.hp = 0; P.dead = true; P.deadT = 0; P.anim.play('death', true); G.audio.play('death'); S.deaths++; }
    return true;
  };
  function hazardHit() {
    if (P.iframes > 0) { return; }
    G.hurtPlayer(1, P.x); P.hazT = 0.3;
    if (!P.dead) { P.x = P.safe.x; P.y = P.safe.y; P.vx = P.vy = 0; P.iframes = 1.4; P.state = 'free'; P.hurtT = 0; }
  }
  function startAttack(kind, snd) {
    const A = P.A; A.kind = kind; A.t = 0; A.hit = {}; A.queued = false; P.anim.play(kind, true); A.dur = P.anim.duration(); P.atkT = A.dur; P.state = 'attack'; G.audio.play(snd || 'atk');
  }
  function attackRect(kind) {
    const f = P.face;
    if (kind === 'upatk') return [P.x - 40, P.y - P.h - 80, 80, 100];
    if (kind === 'downatk') return [P.x - 36, P.y - 6, 72, 76];
    const reach = kind === 'atk3' ? 135 : kind === 'atk2' ? 115 : 100;
    return [f > 0 ? P.x - 6 : P.x - reach + 6, P.y - P.h - 8, reach, P.h + 12];
  }
  function attackHits() {
    const A = P.A, S = G.state, pr = A.t / A.dur; if (pr < 0.25 || pr > 0.8) return;
    const r = attackRect(A.kind); let dmg = swordDmg() + (A.kind === 'atk3' ? 1 : 0), got = false;
    const rt = G.rt;
    for (let i = 0; i < rt.enemies.length; i++) {
      const e = rt.enemies[i]; if (e.dead || A.hit[e.uid]) continue;
      if (G.overlap(r[0], r[1], r[2], r[3], e.x - e.w / 2, e.y - e.h, e.w, e.h)) { A.hit[e.uid] = 1; if (G.hurtEnemy(e, dmg, P.face, A.kind)) got = true; else got = 'block'; }
    }
    const b = rt.boss;
    if (b && !b.dead && !A.hit.boss && G.overlap(r[0], r[1], r[2], r[3], b.x - b.w / 2, b.y - b.h, b.w, b.h)) { A.hit.boss = 1; if (G.hurtBoss(dmg, P.face)) got = true; }
    // breakable tiles
    const tx0 = Math.floor(r[0] / TS), tx1 = Math.floor((r[0] + r[2]) / TS), ty0 = Math.floor(r[1] / TS), ty1 = Math.floor((r[1] + r[3]) / TS);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (G.tileRT(tx, ty) === 5 && !A.hit['t' + tx + ',' + ty]) {
      A.hit['t' + tx + ',' + ty] = 1; G.breakTile(tx, ty);
    }
    if (got === true) {
      G.hitstop = 0.055; G.shake(3); S.energy = Math.min(6, S.energy + 1);
      if (A.kind === 'downatk') { P.vy = -640; P.djUsed = false; P.canDash = true; P.state = 'free'; P.atkT = 0; }
      else if (!P.onGround) P.vx -= P.face * 60;
    } else if (got === 'block') { G.hitstop = 0.04; P.vx = -P.face * 220; }
  }
  G.breakTile = function (tx, ty) {
    const rt = G.rt, r = rt.room; rt.tiles[ty * r.w + tx] = 0; G.state.broken[r.id + ':' + tx + ',' + ty] = 1;
    G.audio.play('break'); G.shake(4); G.burst(tx * TS + 24, ty * TS + 24, 14, '#8d8a7a', 200, 0.6, 4);
    rt.dirty = true; G.saveGame();
  };
  G.updatePlayer = function (dt) {
    const S = G.state, rt = G.rt;
    P.anim.update(dt);
    if (P.dead) {
      P.deadT += dt; P.vx *= 0.9; P.vy += GRAV * dt; G.moveBody(P, dt);
      if (P.deadT > 1.8 && !G.deathShown) { G.deathShown = true; G.ui.showDeath(); }
      return;
    }
    P.iframes = Math.max(0, P.iframes - dt); P.dashCd -= dt; P.lockT -= dt; P.comboT -= dt; P.specCd -= dt; P.landT -= dt; P.djT -= dt; P.hazT -= dt; P.flash -= dt;
    const onG = P.onGround;
    if (onG) { P.coyote = 0.1; P.canDash = true; P.djUsed = false; P.jumping = false; } else P.coyote -= dt;
    if (I.jumpP) P.jbuf = 0.13; else P.jbuf -= dt;
    let dir = (I.right ? 1 : 0) - (I.left ? 1 : 0);
    if (P.state === 'hurt') { P.hurtT -= dt; if (P.hurtT <= 0) P.state = 'free'; }
    if (P.lockT > 0 || P.state === 'hurt') dir = 0;
    // ---- dash ----
    if (P.state === 'dash') {
      P.dashT -= dt; P.vx = P.face * DASHV; P.vy = 0;
      if (Math.random() < 0.7) G.particle(P.x - P.face * 10, P.y - 20 - Math.random() * 25, -P.face * 60, 0, 0.3, 3, '#aab4c8', 0, 0);
      if (P.dashT <= 0) { P.state = 'free'; P.vx = P.face * RUN * 0.6; }
    } else if (I.dashP && G.state.abil.dash && P.dashCd <= 0 && P.canDash && P.state !== 'hurt') {
      P.state = 'dash'; P.dashT = 0.17; P.dashCd = 0.5; P.canDash = false; P.atkT = 0; P.A.queued = false;
      if (dir) P.face = dir; P.vx = P.face * DASHV; P.vy = 0; P.iframes = Math.max(P.iframes, 0.2);
      P.anim.play('dash', true); G.audio.play('dash'); G.spawnFx('dashfx', P.x - P.face * 40, P.y - 30, 0.55, P.face < 0, 0, 20, true);
    }
    if (P.state !== 'dash') {
      // horizontal
      const solidMove = P.state === 'hurt';
      if (!solidMove && P.lockT <= 0) {
        const slow = (P.atkT > 0 && onG) ? 0.5 : 1;
        const target = dir * RUN * slow, a = onG ? (dir ? ACC : FR) : (dir ? AACC : AFR);
        if (P.vx < target) P.vx = Math.min(target, P.vx + a * dt); else if (P.vx > target) P.vx = Math.max(target, P.vx - a * dt);
        if (dir && P.atkT <= 0) P.face = dir;
      }
      // wall slide / jump
      P.wallDir = 0;
      if (!onG && S.abil.wj && P.vy > 0 && P.state !== 'hurt') {
        if (dir <= 0 && G.wallSide(P, -1) && (I.left)) P.wallDir = -1;
        else if (dir >= 0 && G.wallSide(P, 1) && (I.right)) P.wallDir = 1;
      }
      if (P.jbuf > 0 && P.state !== 'hurt') {
        if (P.coyote > 0) { P.vy = -JUMP; P.coyote = 0; P.jbuf = 0; P.jumping = true; G.audio.play('jump'); G.burst(P.x, P.y, 4, '#8a8570', 90, 0.3, 2); }
        else if (P.wallDir !== 0) { P.vy = -WJV; P.vx = -P.wallDir * WJX; P.lockT = 0.16; P.face = -P.wallDir; P.jbuf = 0; P.jumping = true; P.djUsed = false; P.canDash = true; G.audio.play('jump'); G.burst(P.x + P.wallDir * 12, P.y - 30, 6, '#8a8570', 120, 0.3, 2); }
        else if (S.abil.dj && !P.djUsed) { P.vy = -DJ; P.djUsed = true; P.jbuf = 0; P.jumping = true; P.djT = 0.25; G.audio.play('djump'); G.spawnFx('smoke', P.x, P.y, 0.35, false, 0, 14); }
      }
      if (P.jumping && !I.jump && P.vy < -260) { P.vy *= 0.5; P.jumping = false; }
      // drop through one-way
      let noOne = false;
      if (onG && I.down && I.jumpP && G.tileRT(Math.floor(P.x / TS), Math.floor((P.y + 2) / TS)) === 4) { noOne = true; P.y += 3; P.jbuf = 0; P.coyote = 0; P.vy = 120; }
      // gravity
      P.vy += GRAV * dt; if (P.vy > MAXF) P.vy = MAXF;
      if (P.wallDir !== 0 && P.vy > WS) P.vy = WS;
      P.noOne = noOne;
    }
    // ---- attack ----
    const A = P.A;
    if (P.state === 'attack') {
      A.t += dt; P.atkT -= dt; attackHits();
      if (I.attackP && A.t > A.dur * 0.4) A.queued = true;
      if (P.atkT <= 0) {
        P.state = 'free';
        if (A.queued && P.comboStep > 0 && A.kind.indexOf('atk') === 0 && A.kind !== 'airatk') { P.comboStep = P.comboStep % 3 + 1; startAttack('atk' + P.comboStep, P.comboStep === 3 ? 'atk3' : 'atk'); }
        else { P.comboT = 0.4; if (A.kind === 'atk3') { P.comboStep = 0; } }
      }
    } else if (I.attackP && P.state === 'free') {
      if (I.up) startAttack('upatk');
      else if (!onG && I.down) startAttack('downatk');
      else if (!onG) startAttack('airatk');
      else { P.comboStep = P.comboT > 0 ? P.comboStep % 3 + 1 : 1; startAttack('atk' + P.comboStep, P.comboStep === 3 ? 'atk3' : 'atk'); }
    } else if (I.attackP && P.state === 'dash') { /* no attack in dash */ }
    // special
    if (I.specialP && S.abil.spec && S.energy >= 3 && P.specCd <= 0 && P.state === 'free') {
      S.energy -= 3; P.specCd = 0.5; G.audio.play('wave'); P.state = 'attack'; P.A.kind = 'atk3'; P.A.t = 0; P.A.hit = { x: 1 }; P.anim.play('atk3', true); P.A.dur = P.anim.duration(); P.atkT = P.A.dur; P.A.queued = false;
      G.spawnProj({ own: true, kind: 'wave', x: P.x + P.face * 40, y: P.y - 34, vx: P.face * 640, vy: 0, w: 90, h: 70, dmg: 2 + S.up.wave * 1, life: 0.75, pierce: true });
      G.shake(4);
    }
    // ---- move ----
    P.prevVy = P.vy; const wasG = onG;
    G.moveBody(P, dt, P.noOne); P.noOne = false;
    if (P.onGround && !wasG) {
      if (P.prevVy > 420) { P.landT = 0.12; G.audio.play('land'); G.burst(P.x, P.y, 6, '#8a8570', 110, 0.3, 2.5); }
      if (P.state === 'attack' && (P.A.kind === 'airatk' || P.A.kind === 'downatk')) { P.state = 'free'; P.atkT = 0; }
    }
    if (P.state === 'hurt' && P.onGround && P.hurtT < 0.15) P.state = 'free';
    // safe ground memory
    P.safeT -= dt;
    if (P.onGround && P.safeT <= 0 && !G.hazardAt(P) && G.solidPx(P.x - 14, P.y + 4) && G.solidPx(P.x + 14, P.y + 4)) { P.safe.x = P.x; P.safe.y = P.y; P.safeT = 0.25; }
    if (G.hazardAt(P)) hazardHit();
    if (P.y > G.rt.room.h * TS + 120) hazardHit();
    // ---- interact: shrine / door / exits ----
    G.canInteract = false; G.nearShrine = null;
    for (let i = 0; i < rt.room.shrines.length; i++) {
      const s = rt.room.shrines[i];
      if (Math.abs(P.x - s.x) < 56 && Math.abs(P.y - s.y) < 70) { G.canInteract = true; G.nearShrine = s; }
    }
    if (G.canInteract && I.interactP && P.state === 'free') G.restAtShrine(G.nearShrine);
    // locked door
    if (dir !== 0) {
      const tx = Math.floor((P.x + dir * (P.w / 2 + 6)) / TS), ty = Math.floor((P.y - 20) / TS);
      if (G.tileRT(tx, ty) === 6) {
        if (S.key) { openDoor(); } else if (P.doorMsg <= 0) { G.toast('Pintu terkunci. Cari Kunci Kristal.', 2.5); P.doorMsg = 3; }
      }
    }
    P.doorMsg -= dt;
    // exits
    const ex = rt.room.exits;
    for (let i = 0; i < ex.length; i++) {
      const e = ex[i], cx = P.x, cy = P.y - 27;
      if (cx > e.x && cx < e.x + e.w && cy > e.y && cy < e.y + e.h) { G.requestTransition(e); break; }
    }
    // pickups
    for (let i = 0; i < rt.items.length; i++) {
      const it = rt.items[i]; if (it.got) continue;
      if (Math.hypot(it.x - P.x, it.y - (P.y - 27)) < (it.type === 'shard' ? 34 : 42)) collect(it);
    }
    for (let i = 0; i < rt.drops.length; i++) {
      const d = rt.drops[i]; if (d.t < 0.35) continue;
      if (Math.hypot(d.x - P.x, d.y - (P.y - 27)) < 40) { d.on = false; S.shards++; G.audio.play('shard'); }
    }
  };
  function openDoor() {
    const rt = G.rt, r = rt.room; G.state.key = false; G.state.doors[r.id] = 1;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (rt.tiles[y * r.w + x] === 6) { rt.tiles[y * r.w + x] = 0; G.burst(x * TS + 24, y * TS + 24, 2, '#9a7be0', 160, 0.7, 3); }
    rt.dirty = true; G.audio.play('door'); G.shake(5); G.toast('Pintu terbuka!', 2.5); G.saveGame();
  }
  const ORB = { dj: ['Lompat Ganda', 'Tekan Lompat di udara untuk melompat sekali lagi.', 'skWing'], dash: ['Terjang', 'Tekan Terjang (K) untuk melesat. Kebal sesaat.', 'skDash'],
    wj: ['Lompat Dinding', 'Tahan ke arah dinding saat jatuh untuk meluncur, lalu Lompat.', 'hand'], spec: ['Gelombang Jiwa', 'Isi energi dengan menyerang, lalu tekan Spesial (L).', 'skSlime'] };
  function collect(it) {
    const S = G.state; it.got = true;
    if (it.type === 'shard') { S.shards++; G.audio.play('shard'); S.items[it.id] = 1; return; }
    S.items[it.id] = 1;
    if (it.type === 'heart') { S.maxHp++; S.hp = S.maxHp; S.hearts++; G.audio.play('item'); G.ui.popup('Pecahan Jantung', 'Nyawa maksimum bertambah menjadi ' + S.maxHp + '.', 'heartFull'); }
    else if (it.type === 'orb') { S.abil[it.id] = true; G.audio.play('item'); const o = ORB[it.id]; G.ui.popup(o[0], o[1], o[2]); }
    else if (it.type === 'relic') { S.relics++; G.audio.play('item'); G.toast('Relik ditemukan (' + S.relics + '/4)', 3); }
    else if (it.type === 'key') { S.key = true; G.audio.play('item'); G.toast('Kunci Kristal didapat!', 3); }
    G.saveGame();
  }
  G.restAtShrine = function (s) {
    const S = G.state, r = G.rt.room;
    S.hp = S.maxHp; S.energy = 0; S.cp = { room: r.id, tx: Math.floor(s.x / TS), ty: Math.floor((s.y - 1) / TS) };
    G.audio.play('rest'); G.burst(s.x, s.y - 40, 20, '#7fe8e0', 160, 1, 3);
    G.saveGame(); G.ui.openShrine();
  };
  // ---------- projectiles ----------
  G.spawnProj = function (p) { p.t = 0; p.hit = {}; if (p.g === undefined) p.g = 0; G.rt.proj.push(p); };
  G.updateProj = function (dt) {
    const rt = G.rt, S = G.state;
    for (let i = rt.proj.length - 1; i >= 0; i--) {
      const p = rt.proj[i]; p.t += dt; p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      let dead = p.life <= 0;
      if (p.kind !== 'wave' && G.solidPx(p.x, p.y + (p.kind === 'shock' ? 0 : 0))) { dead = true; if (p.kind === 'spore' || p.kind === 'rock') G.burst(p.x, p.y, 8, p.kind === 'spore' ? '#9be26a' : '#8d8a7a', 140, 0.4, 3); if (p.kind === 'rock') { G.audio.play('break'); G.shake(3); } }
      if (p.kind === 'wave' && G.solidPx(p.x + Math.sign(p.vx) * 20, p.y)) dead = true;
      if (p.own) {
        for (let j = 0; j < rt.enemies.length; j++) {
          const e = rt.enemies[j]; if (e.dead || p.hit[e.uid]) continue;
          if (G.overlap(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, e.x - e.w / 2, e.y - e.h, e.w, e.h)) { p.hit[e.uid] = 1; G.hurtEnemy(e, p.dmg, Math.sign(p.vx), 'wave', true); }
        }
        const b = rt.boss;
        if (b && !b.dead && !p.hit.boss && G.overlap(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, b.x - b.w / 2, b.y - b.h, b.w, b.h)) { p.hit.boss = 1; G.hurtBoss(p.dmg, Math.sign(p.vx)); }
      } else if (!P.dead && G.overlap(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, P.x - P.w / 2, P.y - P.h, P.w, P.h)) {
        if (G.hurtPlayer(p.dmg, p.x) && p.kind !== 'shock') dead = true;
      }
      if (p.kind === 'wave' && Math.random() < 0.6) G.particle(p.x, p.y + (Math.random() - 0.5) * 50, -p.vx * 0.1, 0, 0.3, 3, '#bfeaff', 0, 1);
      if (dead) rt.proj.splice(i, 1);
    }
    for (let i = rt.drops.length - 1; i >= 0; i--) {
      const d = rt.drops[i]; if (!d.on) { rt.drops.splice(i, 1); continue; }
      d.t += dt; d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (G.solidPx(d.x, d.y + 8)) { d.y = Math.floor((d.y + 8) / TS) * TS - 8; d.vy = -d.vy * 0.35; d.vx *= 0.7; if (Math.abs(d.vy) < 40) d.vy = 0; }
      if (d.t > 25) rt.drops.splice(i, 1);
    }
  };
  G.dropShards = function (x, y, n) {
    for (let i = 0; i < n; i++) G.rt.drops.push({ on: true, x: x, y: y, vx: (Math.random() - 0.5) * 260, vy: -300 - Math.random() * 200, t: 0 });
  };
  G.drawProj = function (ctx, cx, cy) {
    const rt = G.rt;
    for (let i = 0; i < rt.proj.length; i++) {
      const p = rt.proj[i], x = p.x - cx, y = p.y - cy;
      if (p.kind === 'wave') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; G.drawFrame(ctx, 'vfx', G.assets.man.vfx.anims.slash.f[Math.min(3, Math.floor(p.t * 14))], x, y, 0.9, p.vx < 0); ctx.restore(); }
      else if (p.kind === 'spore') { const g = ctx.createRadialGradient(x, y, 1, x, y, 11); g.addColorStop(0, 'rgba(210,255,150,1)'); g.addColorStop(1, 'rgba(90,170,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.283); ctx.fill(); }
      else if (p.kind === 'shock') { G.drawFrame(ctx, 'vfx', G.assets.man.vfx.anims.burst.f[Math.floor(p.t * 12) % 5], x, y + 20, 0.55, p.vx < 0); }
      else if (p.kind === 'rock') { G.drawProp(ctx, 'rubble', x, y + 14, 0.14); }
    }
    for (let i = 0; i < rt.drops.length; i++) { const d = rt.drops[i]; G.drawProp(ctx, 'crys1', d.x - cx, d.y - cy + 10, 0.2); }
  };
  // ---------- draw ----------
  G.drawPlayer = function (ctx, cx, cy) {
    const an = P.anim, S = G.state;
    // choose anim
    if (P.dead) an.play('death');
    else if (P.state === 'hurt') an.play('hurt');
    else if (P.state === 'dash') an.play('dash');
    else if (P.state === 'attack') { /* attack anim already playing */ }
    else if (!P.onGround) {
      if (P.wallDir !== 0) an.play('wallslide');
      else if (P.djT > 0) an.play('djump');
      else an.play(P.vy < -60 ? 'rise' : 'fall');
    } else if (P.landT > 0) an.play('land');
    else an.play(Math.abs(P.vx) > 50 ? 'run' : 'idle');
    let face = P.wallDir !== 0 ? P.wallDir : P.face;
    const fr = an.frame();
    if (P.iframes > 0 && !P.dead && Math.floor(P.iframes * 18) % 2 === 0) { ctx.globalAlpha = 0.45; }
    if (P.flash > 0) G.drawFrameTint(ctx, 'player', fr, P.x - cx, P.y - cy, SC, face < 0, '#ffffff', 0.7);
    else G.drawFrame(ctx, 'player', fr, P.x - cx, P.y - cy, SC, face < 0);
    ctx.globalAlpha = 1;
    if (G.settings.fps && G.debug) { ctx.strokeStyle = '#0f0'; ctx.strokeRect(P.x - P.w / 2 - cx, P.y - P.h - cy, P.w, P.h); }
  };
  G.drawItems = function (ctx, cx, cy, t) {
    const rt = G.rt;
    for (let i = 0; i < rt.items.length; i++) {
      const it = rt.items[i]; if (it.got) continue;
      const x = it.x - cx, y = it.y - cy + Math.sin(t * 3 + it.x) * 3;
      if (x < -60 || x > G.W + 60 || y < -60 || y > G.H + 60) continue;
      if (it.type === 'shard') G.drawProp(ctx, 'crys1', x, y + 14, 0.21);
      else if (it.type === 'relic') { glow(ctx, x, y, 36, 'rgba(150,230,255,0.5)'); G.drawProp(ctx, it.id === 'rel_f2' ? 'crys2' : it.id === 'rel_r2' ? 'crys3' : it.id === 'rel_r3' ? 'crys6' : 'crys4', x, y + 22, 0.38); }
      else if (it.type === 'key') { glow(ctx, x, y, 40, 'rgba(190,140,255,0.6)'); G.drawProp(ctx, 'crys5', x, y + 24, 0.42); }
      else if (it.type === 'heart') { glow(ctx, x, y, 44, 'rgba(200,255,240,0.5)'); G.drawNamed(ctx, 'hud', 'heartFull', x - 24, y - 22, 48, 44); }
      else if (it.type === 'orb') { glow(ctx, x, y, 56 + Math.sin(t * 4) * 6, 'rgba(255,240,180,0.55)'); G.drawNamed(ctx, 'hud', ORB[it.id][2] === 'hand' ? 'hand' : ORB[it.id][2], x - 30, y - 30, 60, 60); }
      if (it.type !== 'shard' && Math.random() < 0.15) G.particle(it.x + (Math.random() - 0.5) * 30, it.y + 10, 0, -30, 0.8, 2, '#fff2b0', 0, 1);
    }
  };
  function glow(ctx, x, y, r, c) { const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
  G.glow = glow;
  G.drawShrines = function (ctx, cx, cy, t) {
    const sh = G.rt.room.shrines;
    for (let i = 0; i < sh.length; i++) {
      const s = sh[i], x = s.x - cx, y = s.y - cy;
      glow(ctx, x, y - 50, 90 + Math.sin(t * 2) * 8, 'rgba(60,220,210,0.25)');
      G.drawProp(ctx, 'mushBig', x, y + 4, 0.36);
      if (G.nearShrine === s) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = 'bold 14px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillText('Istirahat', x, y - 118); }
    }
  };
  G.drawWarn = function (ctx, x, y, t) {
    const s = 1 + Math.sin(t * 30) * 0.12; ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#d9372a'; ctx.strokeStyle = '#220806'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(16, 10); ctx.lineTo(-16, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-2, -8, 4, 11); ctx.fillRect(-2, 5, 4, 3); ctx.restore();
  };
})(window.G);
