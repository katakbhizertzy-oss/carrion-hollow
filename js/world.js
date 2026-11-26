'use strict';
/* Carrion Hollow - tile world: rooms, decor, cached rendering, backgrounds */
(function (G) {
  const TS = G.TS;
  const T = G.T = { AIR: 0, GROUND: 1, STONEA: 2, STONEB: 3, ONEWAY: 4, BREAK: 5, DOOR: 6, SPIKE: 7, THORN: 8, CRYS: 9, BARRIER: 10 };
  const CH = { '.': 0, ' ': 0, '#': 1, 'S': 2, 's': 3, '-': 4, 'x': 5, 'D': 6, '^': 7, 'T': 8, 'Y': 9, 'B': 10 };
  G.isSolid = function (t) { return t === 1 || t === 2 || t === 3 || t === 5 || t === 6 || t === 10; };
  G.isHazard = function (t) { return t >= 7 && t <= 9; };
  G.rooms = {};
  const AREAS = { forest: 'Hutan Terlupakan', ruins: 'Reruntuhan Kuno', cavern: 'Gua Bawah Tanah', kingdom: 'Kerajaan Terbengkalai' };
  G.areaName = function (a) { return AREAS[a]; };

  function mk(id, name, area, w, h, mx, my) {
    const r = { id: id, name: name, area: area, w: w, h: h, mx: mx, my: my, t: new Uint8Array(w * h), ents: [], items: [], exits: [], shrines: [], decor: [], cache: null, front: null };
    r.rect = function (ch, x, y, ww, hh) {
      const v = CH[ch]; for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) if (i >= 0 && j >= 0 && i < w && j < h) r.t[j * w + i] = v; return r;
    };
    r.carve = function (x, y, ww, hh) { return r.rect('.', x, y, ww, hh); };
    r.plat = function (x, y, ww, ch) { return r.rect(ch || '-', x, y, ww, 1); };
    r.walls = function (ch) { r.rect(ch, 0, 0, 1, h); r.rect(ch, w - 1, 0, 1, h); r.rect(ch, 0, 0, w, 1); return r; };
    r.exit = function (side, a, b, to, tx, ty) {
      if (side === 'L') { r.carve(0, a, 1, b - a + 1); r.exits.push({ x: 0, y: a * TS, w: TS, h: (b - a + 1) * TS, to: to, tx: tx, ty: ty }); }
      else if (side === 'R') { r.carve(w - 1, a, 1, b - a + 1); r.exits.push({ x: (w - 1) * TS, y: a * TS, w: TS, h: (b - a + 1) * TS, to: to, tx: tx, ty: ty }); }
      else { r.carve(a, h - 1, b - a + 1, 1); r.exits.push({ x: a * TS, y: (h - 1) * TS, w: (b - a + 1) * TS, h: TS, to: to, tx: tx, ty: ty }); }
      return r;
    };
    r.ent = function (t, tx, ty) { r.ents.push({ t: t, x: tx * TS + TS / 2, y: (ty + 1) * TS }); return r; };
    r.item = function (type, id, tx, ty, extra) { const o = { type: type, id: id, x: tx * TS + TS / 2, y: ty * TS + TS / 2 }; if (extra) for (const k in extra) o[k] = extra[k]; r.items.push(o); return r; };
    r.shards = function (id, tx, ty, n) { for (let i = 0; i < n; i++) r.item('shard', id + i, tx + i, ty); return r; };
    r.shrine = function (tx, ty) { r.shrines.push({ x: tx * TS + TS / 2, y: (ty + 1) * TS }); return r; };
    r.deco = function (name, tx, ty, s, front, hang) { r.decor.push({ n: name, x: tx * TS + TS / 2, y: hang ? ty * TS : (ty + 1) * TS, s: s, front: !!front, hang: !!hang }); return r; };
    G.rooms[id] = r; return r;
  }

  // ===== F1 Mossbound Glade =====
  (function () {
    const r = mk('F1', 'Lembah Berlumut', 'forest', 64, 14, 0, 0);
    r.walls('#'); r.rect('#', 0, 11, 64, 3);
    r.carve(38, 11, 4, 3); r.rect('T', 38, 13, 4, 1);
    r.rect('#', 22, 9, 5, 2);
    r.plat(8, 8, 4).plat(14, 6, 4).plat(30, 8, 4).plat(44, 8, 5).plat(50, 6, 4);
    r.exit('R', 8, 10, 'F2', 2, 16);
    r.shards('F1a', 9, 7, 3).shards('F1b', 15, 5, 3).shards('F1c', 31, 7, 3).shards('F1d', 45, 7, 3).shards('F1e', 51, 5, 2);
    r.ent('a', 18, 10).ent('a', 31, 10).ent('f', 46, 5).ent('a', 54, 10);
    r.shrine(58, 10);
    r.deco('arch', 6, 10, 0.5).deco('pillarB', 34, 10, 0.5);
  })();
  // ===== F2 Whispering Boughs =====
  (function () {
    const r = mk('F2', 'Cabang Berbisik', 'forest', 60, 20, 1, 0);
    r.walls('#'); r.rect('#', 0, 17, 60, 3);
    r.exit('L', 14, 16, 'F1', 61, 10);
    r.exit('L', 12, 13, 'F3', 20, 7);
    r.rect('x', 1, 12, 1, 2); r.rect('#', 1, 14, 5, 1); r.plat(6, 15, 3);
    r.plat(10, 15, 4).plat(16, 13, 4).plat(22, 11, 4).plat(28, 9, 4).plat(34, 7, 4).plat(40, 5, 7);
    r.plat(30, 4, 3);
    r.plat(48, 8, 3).plat(52, 11, 3).plat(55, 14, 3);
    r.exit('R', 14, 16, 'R1', 1, 10);
    r.item('orb', 'dj', 44, 4);
    r.item('relic', 'rel_f2', 31, 2);
    r.shards('F2a', 11, 14, 3).shards('F2b', 17, 12, 3).shards('F2c', 23, 10, 3).shards('F2d', 35, 6, 3).shards('F2e', 49, 7, 2);
    r.ent('m', 20, 16).ent('f', 24, 8).ent('a', 30, 16).ent('f', 36, 4).ent('m', 44, 16).ent('a', 50, 16);
    r.shrine(53, 16);
  })();
  // ===== F3 Hollow of Echoes (secret) =====
  (function () {
    const r = mk('F3', 'Rongga Gema', 'forest', 22, 11, 1, -1);
    r.walls('#'); r.rect('#', 0, 8, 22, 3);
    r.exit('R', 6, 7, 'F2', 3, 13);
    r.item('heart', 'hp1', 10, 6);
    r.shards('F3a', 5, 7, 4).shards('F3b', 13, 7, 4);
    r.deco('mushBig', 3, 7, 0.38).deco('mushBig', 17, 7, 0.3).deco('crys2', 8, 7, 0.5).deco('crys5', 14, 7, 0.5);
  })();
  // ===== R1 Gatebound Ruins =====
  (function () {
    const r = mk('R1', 'Gerbang Reruntuhan', 'ruins', 60, 14, 2, 0);
    r.walls('S'); r.rect('S', 0, 11, 60, 3);
    r.exit('L', 8, 10, 'F2', 57, 16); r.exit('R', 8, 10, 'R2', 1, 14);
    r.carve(26, 11, 3, 3); r.rect('^', 26, 13, 3, 1);
    r.rect('S', 14, 9, 3, 2); r.rect('S', 36, 9, 2, 2);
    r.plat(32, 8, 3).plat(40, 7, 4).plat(46, 9, 3).plat(50, 7, 3).plat(54, 5, 3);
    r.item('orb', 'dash', 55, 4);
    r.shards('R1a', 18, 8, 3).shards('R1b', 41, 6, 3).shards('R1c', 47, 8, 2);
    r.ent('p', 20, 10).ent('p', 34, 10).ent('g', 44, 10).ent('a', 10, 10);
    r.shrine(8, 10);
    r.deco('arch', 4, 10, 0.6).deco('pillar', 22, 10, 0.6).deco('pillarB', 30, 10, 0.6).deco('arch', 50, 10, 0.55);
  })();
  // ===== R2 Shattered Hall =====
  (function () {
    const r = mk('R2', 'Aula Runtuh', 'ruins', 64, 18, 3, 0);
    r.walls('S'); r.rect('S', 0, 15, 64, 3);
    r.exit('L', 12, 14, 'R1', 58, 10);
    r.carve(21, 15, 7, 3); r.rect('^', 21, 17, 7, 1);
    r.plat(3, 13, 3).plat(8, 11, 3).plat(13, 9, 3).plat(8, 7, 3).plat(3, 5, 3);
    r.rect('x', 1, 3, 1, 2); r.exit('L', 3, 4, 'R3', 16, 6);
    r.carve(58, 15, 4, 3); r.exit('D', 58, 61, 'C1', 34, 2);
    r.plat(44, 11, 4).plat(50, 9, 4);
    r.item('relic', 'rel_r2', 24, 9);
    r.shards('R2a', 4, 12, 2).shards('R2b', 9, 10, 2).shards('R2c', 14, 8, 2).shards('R2d', 45, 10, 3).shards('R2e', 51, 8, 3);
    r.ent('p', 36, 14).ent('g', 40, 14).ent('E', 54, 14).ent('f', 24, 6);
    r.shrine(32, 14);
    r.deco('pillar', 10, 14, 0.7).deco('arch', 38, 14, 0.65).deco('pillarB', 46, 14, 0.6);
  })();
  // ===== R3 Sealed Vault (secret) =====
  (function () {
    const r = mk('R3', 'Gudang Tersegel', 'ruins', 18, 10, 3, -1);
    r.walls('S'); r.rect('S', 0, 7, 18, 3);
    r.exit('R', 5, 6, 'R2', 3, 4);
    r.item('heart', 'hp2', 8, 5); r.item('relic', 'rel_r3', 12, 5);
    r.shards('R3a', 3, 6, 3).shards('R3b', 14, 6, 2);
    r.deco('block1', 5, 6, 0.4).deco('crys3', 15, 6, 0.5);
  })();
  // ===== C1 Glowworm Descent =====
  (function () {
    const r = mk('C1', 'Turunan Cahaya', 'cavern', 44, 26, 3, 1);
    r.rect('#', 0, 0, 3, 26); r.rect('#', 43, 0, 1, 26); r.rect('#', 0, 0, 44, 1);
    r.rect('#', 3, 22, 40, 4);
    r.rect('#', 26, 3, 17, 2);
    r.rect('#', 6, 5, 4, 17);
    r.carve(0, 1, 3, 2); r.plat(3, 3, 3);
    r.exit('L', 1, 2, 'C2', 62, 10);
    r.plat(20, 7, 4).plat(28, 10, 4).plat(34, 13, 4).plat(26, 16, 4).plat(18, 18, 4);
    r.rect('Y', 22, 21, 3, 1);
    r.item('orb', 'wj', 16, 21);
    r.shards('C1a', 21, 6, 3).shards('C1b', 29, 9, 3).shards('C1c', 35, 12, 3).shards('C1d', 27, 15, 3).shards('C1e', 4, 12, 2);
    r.ent('f', 18, 12).ent('f', 32, 8).ent('m', 14, 21).ent('a', 30, 21).ent('g', 38, 21).ent('a', 34, 21);
    r.shrine(12, 21);
    r.deco('crys1', 28, 21, 0.55).deco('crys4', 40, 21, 0.6).deco('mushBig', 11, 21, 0.3);
  })();
  // ===== C2 Crystal Depths =====
  (function () {
    const r = mk('C2', 'Kedalaman Kristal', 'cavern', 64, 14, 2, 1);
    r.walls('#'); r.rect('#', 0, 11, 64, 3);
    r.exit('R', 8, 10, 'C1', 3, 2);
    r.carve(14, 11, 3, 3); r.rect('Y', 14, 13, 3, 1); r.carve(30, 11, 4, 3); r.rect('Y', 30, 13, 4, 1);
    r.plat(20, 7, 3).plat(38, 8, 3).plat(44, 6, 3).plat(50, 4, 3).plat(56, 6, 3);
    r.rect('D', 3, 1, 1, 10); r.exit('L', 8, 10, 'K1', 54, 10);
    r.item('key', 'key', 51, 3); r.item('relic', 'rel_c2', 21, 5);
    r.shards('C2a', 8, 10, 3).shards('C2b', 21, 6, 1).shards('C2c', 39, 7, 2).shards('C2d', 45, 5, 2);
    r.ent('f', 12, 6).ent('m', 22, 10).ent('f', 28, 5).ent('E', 46, 10).ent('m', 36, 10).ent('a', 8, 10);
    r.shrine(24, 10);
    r.deco('crys2', 6, 10, 0.6).deco('crys3', 26, 10, 0.55).deco('mushBig', 40, 10, 0.4).deco('crys5', 58, 10, 0.55).deco('crys6', 10, 10, 0.5);
  })();
  // ===== K1 Abandoned Gatehouse =====
  (function () {
    const r = mk('K1', 'Rumah Gerbang', 'kingdom', 56, 14, 1, 1);
    r.walls('s'); r.rect('s', 0, 11, 56, 3);
    r.exit('R', 8, 10, 'C2', 2, 10); r.exit('L', 8, 10, 'K2', 50, 10);
    r.carve(24, 11, 3, 3); r.rect('^', 24, 13, 3, 1);
    r.plat(10, 8, 3).plat(16, 6, 3).plat(34, 8, 3).plat(40, 6, 3);
    r.item('relic', 'rel_k1', 17, 4);
    r.shards('K1a', 10, 7, 2).shards('K1b', 34, 7, 2).shards('K1c', 40, 5, 2);
    r.ent('p', 14, 10).ent('p', 30, 10).ent('E', 36, 10).ent('g', 44, 10);
    r.shrine(50, 10);
    r.deco('arch', 8, 10, 0.65).deco('pillar', 20, 10, 0.65).deco('arch', 42, 10, 0.6).deco('cornice1', 28, 10, 0.4);
  })();
  // ===== K2 Throne Approach =====
  (function () {
    const r = mk('K2', 'Jalan Takhta', 'kingdom', 52, 14, 0, 1);
    r.walls('s'); r.rect('s', 0, 11, 52, 3);
    r.exit('R', 8, 10, 'K1', 54, 10); r.exit('L', 8, 10, 'K3', 32, 10);
    r.plat(10, 8, 3).plat(16, 6, 3).plat(22, 4, 4);
    r.item('orb', 'spec', 23, 3);
    r.shards('K2a', 11, 7, 2).shards('K2b', 17, 5, 2).shards('K2c', 30, 9, 3);
    r.ent('p', 12, 10).ent('E', 30, 10).ent('p', 38, 10).ent('f', 20, 5).ent('E', 22, 10);
    r.shrine(46, 10);
    r.deco('pillar', 6, 10, 0.7).deco('arch', 36, 10, 0.65).deco('pillarB', 42, 10, 0.65).deco('block2', 26, 10, 0.4);
  })();
  // ===== K3 Warden's Court (boss) =====
  (function () {
    const r = mk('K3', 'Halaman Sang Penjaga', 'kingdom', 34, 14, 0, 2);
    r.walls('s'); r.rect('s', 0, 11, 34, 3);
    r.exit('R', 8, 10, 'K2', 1, 10);
    r.ent('X', 8, 10);
    r.deco('pillar', 3, 10, 0.75).deco('pillar', 30, 10, 0.75).deco('arch', 17, 10, 0.7);
  })();

  // ---------- decor + cache ----------
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return (h ^ (h >>> 16)) >>> 0; }
  const AUTO = {
    forest: { ground: [['bush', 0.3], ['mushBig', 0.28], ['bush', 0.36]], ceil: ['vineH1', 'vineH2'], gstep: 6 },
    ruins: { ground: [['stump1', 0.5], ['rubble', 0.35], ['stump2', 0.5], ['block3', 0.35]], ceil: ['vineH2'], gstep: 8 },
    cavern: { ground: [['crys1', 0.5], ['crys3', 0.5], ['crys4', 0.55], ['mushBig', 0.3], ['crys6', 0.5]], ceil: ['root1'], gstep: 5 },
    kingdom: { ground: [['stump3', 0.5], ['rubble', 0.35], ['cornice3', 0.3]], ceil: ['vineH1'], gstep: 9 }
  };
  G.tileOf = function (r, x, y) { if (x < 0 || y < 0 || x >= r.w) return 1; if (y >= r.h) return 0; return r.t[y * r.w + x]; };
  function tileSprite(t, x, y) {
    const k = 1 + hash(x, y) % 3; return (t === T.STONEA ? 'stoneA' : 'stoneB') + k;
  }
  G.buildRoomCache = function (r, tiles) {
    const W = r.w * TS, H = r.h * TS;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    const fv = document.createElement('canvas'); fv.width = W; fv.height = H; const f = fv.getContext('2d');
    const rnd = rng(hash(r.w, r.h) + r.id.charCodeAt(0));
    const A = AUTO[r.area];
    const at = function (x, y) { if (x < 0 || y < 0 || x >= r.w) return 1; if (y >= r.h) return 0; return tiles[y * r.w + x]; };
    // back decor: manual (non-front) + auto
    const autoDec = [];
    for (let x = 2; x < r.w - 2; x += 1) {
      for (let y = 1; y < r.h; y++) {
        if (G.isSolid(at(x, y)) && !G.isSolid(at(x, y - 1)) && at(x, y - 1) !== T.ONEWAY && rnd() < 1 / A.gstep && r.decor.length < 60) {
          const g = A.ground[Math.floor(rnd() * A.ground.length)];
          if (!G.isHazard(at(x, y - 1))) autoDec.push({ n: g[0], x: x * TS + TS / 2, y: y * TS + 2, s: g[1] * (0.9 + rnd() * 0.3), front: false });
        }
        if (G.isSolid(at(x, y)) && !G.isSolid(at(x, y + 1)) && at(x, y + 1) === T.AIR && rnd() < 0.09) {
          autoDec.push({ n: A.ceil[Math.floor(rnd() * A.ceil.length)], x: x * TS + TS / 2, y: (y + 1) * TS - 2, s: 0.36 + rnd() * 0.12, front: true, hang: true });
        }
      }
    }
    const all = r.decor.concat(autoDec);
    for (let i = 0; i < all.length; i++) {
      const d = all[i], ctx = d.front ? f : c, fr = G.named('tiles', d.n); if (!fr) continue;
      if (d.hang) ctx.drawImage(G.assets.img.tiles, fr[0], fr[1], fr[2], fr[3], d.x - fr[2] * d.s / 2, d.y, fr[2] * d.s, fr[3] * d.s);
      else G.drawProp(ctx, d.n, d.x, d.y, d.s);
    }
    // tiles
    const img = G.assets.img.tiles;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const t = tiles[y * r.w + x]; if (!t) continue;
      const px = x * TS, py = y * TS;
      if (t === T.GROUND) {
        if (!G.isSolid(at(x, y - 1))) { const fr = G.named('tiles', 'g' + (1 + hash(x, y) % 4)); c.drawImage(img, fr[0], fr[1], fr[2], fr[3], px, py - 1, TS + 1, TS + 2); }
        else {
          const fr = G.named('tiles', 'g' + (1 + hash(x, y) % 4));
          c.drawImage(img, fr[0], fr[1] + fr[3] * 0.5, fr[2], fr[3] * 0.5, px, py, TS + 1, TS + 1);
          let depth = 1; while (depth < 6 && G.isSolid(at(x, y - depth - 1))) depth++;
          c.fillStyle = 'rgba(0,0,0,' + Math.min(0.55, depth * 0.1) + ')'; c.fillRect(px, py, TS + 1, TS + 1);
        }
      } else if (t === T.STONEA || t === T.STONEB) {
        const fr = G.named('tiles', tileSprite(t, x, y)); c.drawImage(img, fr[0], fr[1], fr[2], fr[3], px, py, TS + 1, TS + 1);
        if (G.isSolid(at(x, y - 1))) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(px, py, TS + 1, TS + 1); }
      } else if (t === T.ONEWAY) {
        const fr = G.named('tiles', 'ledge' + (1 + hash(x, y) % 3)); c.drawImage(img, fr[0], fr[1], fr[2], fr[3], px, py, TS + 1, 13);
      } else if (t === T.BREAK) {
        const fr = G.named('tiles', 'stoneA3'); c.drawImage(img, fr[0], fr[1], fr[2], fr[3], px, py, TS + 1, TS + 1);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(px, py, TS, TS);
        c.strokeStyle = 'rgba(10,8,6,0.9)'; c.lineWidth = 2; c.beginPath();
        c.moveTo(px + 8, py + 2); c.lineTo(px + 22, py + 18); c.lineTo(px + 14, py + 30); c.lineTo(px + 30, py + 46);
        c.moveTo(px + 22, py + 18); c.lineTo(px + 40, py + 14); c.stroke();
      } else if (t === T.DOOR || t === T.BARRIER) {
        const fr = G.named('tiles', 'stoneB2'); c.drawImage(img, fr[0], fr[1], fr[2], fr[3], px, py, TS + 1, TS + 1);
        c.fillStyle = t === T.DOOR ? 'rgba(40,20,70,0.55)' : 'rgba(120,20,20,0.5)'; c.fillRect(px, py, TS + 1, TS + 1);
        if (t === T.DOOR && !G.isSolid(at(x, y - 1)) || (t === T.DOOR && at(x, y - 1) !== T.DOOR)) { }
        if (y % 3 === 1) G.drawProp(c, t === T.DOOR ? 'crys5' : 'spikeC', px + TS / 2, py + TS - 4, 0.22);
      } else if (t === T.SPIKE) { G.drawProp(c, 'spikeA', px + TS / 2, py + TS, 0.4); }
      else if (t === T.THORN) { G.drawProp(c, 'thorn' + (1 + hash(x, y) % 2), px + TS / 2, py + TS + 2, 0.32); }
      else if (t === T.CRYS) { G.drawProp(c, hash(x, y) % 2 ? 'spikeD' : 'spikeB', px + TS / 2, py + TS, 0.36); }
    }
    r.cache = cv; r.front = fv;
  };

  // ---------- backgrounds (parallax) ----------
  const BG = {}, SKY = { forest: ['#0b1913', '#1b2b1f'], ruins: ['#101319', '#1e2226'], cavern: ['#06080e', '#111522'], kingdom: ['#0f0b13', '#241a27'] };
  function tinted(dst, name, x, y, s, color, amt, hang) {
    const fr = G.named('tiles', name); if (!fr) return;
    const w = Math.ceil(fr[2] * s), h = Math.ceil(fr[3] * s);
    const t = document.createElement('canvas'); t.width = w; t.height = h; const c = t.getContext('2d');
    c.drawImage(G.assets.img.tiles, fr[0], fr[1], fr[2], fr[3], 0, 0, w, h);
    c.globalCompositeOperation = 'source-atop'; c.globalAlpha = amt; c.fillStyle = color; c.fillRect(0, 0, w, h);
    dst.drawImage(t, x - w / 2, hang ? y : y - h);
  }
  G.getBg = function (area) {
    if (BG[area]) return BG[area];
    const W = 1920, H = 640, rnd = rng(area.length * 977 + 13);
    const far = document.createElement('canvas'), mid = document.createElement('canvas');
    far.width = mid.width = W; far.height = mid.height = H;
    const f = far.getContext('2d'), m = mid.getContext('2d'), col = SKY[area][0];
    const FP = { forest: ['bush', 'arch', 'pillar'], ruins: ['arch', 'pillar', 'pillarB'], cavern: ['crys4', 'mushBig', 'crys2'], kingdom: ['arch', 'pillar', 'archL'] }[area];
    for (let x = 60; x < W; x += 230 + rnd() * 160) tinted(f, FP[Math.floor(rnd() * FP.length)], x, H - 10, 0.9 + rnd() * 0.5, col, 0.82);
    const MP = { forest: ['bush', 'vineT', 'pillarB'], ruins: ['wall1', 'wall2', 'wall3', 'wall4', 'wall5'], cavern: ['crys1', 'crys3', 'crys5', 'mushBig'], kingdom: ['wall2', 'wall4', 'archL', 'wall5'] }[area];
    for (let x = 40; x < W; x += (area === 'ruins' || area === 'kingdom' ? 190 : 260) + rnd() * 90) {
      const n = MP[Math.floor(rnd() * MP.length)], glow = area === 'cavern';
      tinted(m, n, x, H - 6, (area === 'ruins' || area === 'kingdom') ? 1.25 : 0.8 + rnd() * 0.4, col, glow ? 0.35 : 0.6);
    }
    for (let x = 100; x < W; x += 300 + rnd() * 200) if (area === 'forest' || area === 'ruins') tinted(m, 'vineH1', x, 0, 1.2, col, 0.55, true);
    BG[area] = { far: far, mid: mid, H: H }; return BG[area];
  };
  G.drawBg = function (ctx, area, cx, cy, t) {
    const sk = SKY[area], g = ctx.createLinearGradient(0, 0, 0, G.H);
    g.addColorStop(0, sk[0]); g.addColorStop(1, sk[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, G.W, G.H);
    const bg = G.getBg(area);
    const layers = [[bg.far, 0.18, 0.1, 0.55], [bg.mid, 0.4, 0.2, 0.75]];
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i], ox = -((cx * L[1]) % 1920 + 1920) % 1920, oy = G.H - bg.H + 70 - cy * L[2];
      ctx.globalAlpha = L[3];
      ctx.drawImage(L[0], ox, oy); ctx.drawImage(L[0], ox + 1920, oy); if (ox > 0) ctx.drawImage(L[0], ox - 1920, oy);
    }
    ctx.globalAlpha = 1;
    if (area === 'cavern' || area === 'forest') { // light shafts / glow
      const gl = ctx.createRadialGradient(G.W * 0.7 - (cx * 0.05 % 200), 60, 10, G.W * 0.7, 60, 420);
      gl.addColorStop(0, area === 'cavern' ? 'rgba(60,140,160,0.14)' : 'rgba(140,200,120,0.10)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, G.W, G.H);
    }
  };
})(window.G);
