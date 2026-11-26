'use strict';
/* Carrion Hollow - tile collision (AABB, axis-separated) */
(function (G) {
  const TS = G.TS;
  G.tileRT = function (tx, ty) {
    const r = G.rt.room; if (tx < 0 || tx >= r.w || ty < 0) return 1; if (ty >= r.h) return 0; return G.rt.tiles[ty * r.w + tx];
  };
  G.solidPx = function (x, y) { return G.isSolid(G.tileRT(Math.floor(x / TS), Math.floor(y / TS))); };
  // body: x = centre, y = feet. fields: w,h,vx,vy. returns flags on body
  G.moveBody = function (b, dt, noOneway) {
    b.py = b.y; b.hitX = 0; b.hitHead = false;
    const hw = b.w / 2, tile = G.tileRT, solid = G.isSolid;
    const dx = b.vx * dt;
    if (dx !== 0) {
      b.x += dx;
      const top = Math.floor((b.y - b.h + 2) / TS), bot = Math.floor((b.y - 2) / TS);
      if (dx > 0) {
        const tx = Math.floor((b.x + hw) / TS);
        for (let ty = top; ty <= bot; ty++) if (solid(tile(tx, ty))) { b.x = tx * TS - hw - 0.01; b.vx = 0; b.hitX = 1; break; }
      } else {
        const tx = Math.floor((b.x - hw) / TS);
        for (let ty = top; ty <= bot; ty++) if (solid(tile(tx, ty))) { b.x = (tx + 1) * TS + hw + 0.01; b.vx = 0; b.hitX = -1; break; }
      }
    }
    const dy = b.vy * dt; b.onGround = false; b.y += dy;
    const l = Math.floor((b.x - hw + 1) / TS), rr = Math.floor((b.x + hw - 1) / TS);
    if (dy >= 0) {
      const ty = Math.floor(b.y / TS);
      for (let tx = l; tx <= rr; tx++) {
        const t = tile(tx, ty);
        if (solid(t) || (t === 4 && !noOneway && b.py <= ty * TS + 1.5)) { b.y = ty * TS; b.vy = 0; b.onGround = true; break; }
      }
    } else {
      const ty = Math.floor((b.y - b.h) / TS);
      for (let tx = l; tx <= rr; tx++) if (solid(tile(tx, ty))) { b.y = (ty + 1) * TS + b.h + 0.01; b.vy = 0; b.hitHead = true; break; }
    }
  };
  G.wallSide = function (b, dir) { // is there a solid wall touching on side dir at body height?
    const x = b.x + dir * (b.w / 2 + 2);
    return G.solidPx(x, b.y - b.h * 0.3) || G.solidPx(x, b.y - b.h * 0.75);
  };
  G.overlap = function (ax, ay, aw, ah, bx, by, bw, bh) { return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by; };
  G.hazardAt = function (b) { // body overlapping hazard tiles (shrunk tile box)
    const x0 = Math.floor((b.x - b.w / 2 + 4) / TS), x1 = Math.floor((b.x + b.w / 2 - 4) / TS), y0 = Math.floor((b.y - b.h + 8) / TS), y1 = Math.floor((b.y - 2) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (G.isHazard(G.tileRT(tx, ty))) {
        if (G.overlap(b.x - b.w / 2 + 4, b.y - b.h + 8, b.w - 8, b.h - 10, tx * TS + 8, ty * TS + 22, TS - 16, TS - 22)) return true;
      }
    }
    return false;
  };
})(window.G);
