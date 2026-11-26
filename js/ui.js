'use strict';
/* Carrion Hollow - DOM menus + canvas HUD */
(function (G) {
  const U = G.ui = {};
  let root = null;
  G.mode = 'loading'; G.toasts = []; G.banner = { text: '', t: 0 };
  G.toast = function (text, dur) { G.toasts.push({ text: text, t: dur || 2.5, max: dur || 2.5 }); if (G.toasts.length > 3) G.toasts.shift(); };
  function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function icon(name, size) {
    const c = document.createElement('canvas'); c.width = c.height = size * 2; c.style.width = c.style.height = size + 'px';
    if (G.assets.man) G.drawNamed(c.getContext('2d'), 'hud', name, 0, 0, size * 2, size * 2); return c;
  }
  U.init = function () { root = document.getElementById('ui'); };
  U.clear = function () { root.innerHTML = ''; root.className = ''; };
  function screen(cls, inner) { U.clear(); root.className = 'on'; const s = el('<div class="panel ' + cls + '">' + inner + '</div>'); root.appendChild(s); return s; }
  function btn(parent, label, fn, cls) {
    const b = document.createElement('button'); b.textContent = label; b.className = 'btn ' + (cls || '');
    b.addEventListener('click', function (e) { e.stopPropagation(); G.audio.init(); G.audio.play('ui'); fn(); }); parent.appendChild(b); return b;
  }
  U.close = function () { U.clear(); G.mode = 'play'; };
  U.showMenu = function () {
    G.mode = 'menu'; G.audio.setMusic('menu');
    const s = screen('menu', '<h1>CARRION<br>HOLLOW</h1><p class="sub">Metroidvania aksi 2D</p><div class="btns"></div><p class="hint">A/D: gerak &nbsp; Spasi: lompat &nbsp; J: serang &nbsp; K: terjang &nbsp; L: spesial &nbsp; Esc: jeda</p>');
    const b = s.querySelector('.btns');
    if (G.hasSave()) btn(b, 'Lanjutkan', function () { G.audio.init(); G.loadGame(); G.startGame(); });
    btn(b, 'Game Baru', function () {
      if (G.hasSave() && !confirm('Mulai game baru? Data simpanan lama akan ditimpa.')) return;
      G.audio.init(); G.newGame(); G.startGame();
    });
    btn(b, 'Pengaturan', function () { U.showSettings(U.showMenu); });
  };
  U.showSettings = function (back) {
    const S = G.settings;
    const s = screen('settings', '<h2>Pengaturan</h2><label>Musik <input type="range" id="sm" min="0" max="1" step="0.05" value="' + S.music + '"></label><label>Efek suara <input type="range" id="sx" min="0" max="1" step="0.05" value="' + S.sfx + '"></label><label><input type="checkbox" id="sh"' + (S.shake ? ' checked' : '') + '> Guncangan layar</label><label>Kontrol sentuh <select id="st"><option value="auto">Otomatis</option><option value="on">Selalu tampil</option><option value="off">Sembunyikan</option></select></label><label><input type="checkbox" id="sf"' + (S.fps ? ' checked' : '') + '> Tampilkan FPS</label><div class="btns"></div>');
    s.querySelector('#st').value = S.touch;
    s.querySelector('#sm').oninput = function (e) { S.music = +e.target.value; G.audio.apply(); G.saveSettings(); };
    s.querySelector('#sx').oninput = function (e) { S.sfx = +e.target.value; G.audio.apply(); G.saveSettings(); };
    s.querySelector('#sh').onchange = function (e) { S.shake = e.target.checked; G.saveSettings(); };
    s.querySelector('#sf').onchange = function (e) { S.fps = e.target.checked; G.saveSettings(); };
    s.querySelector('#st').onchange = function (e) { S.touch = e.target.value; G.applyTouchSetting(); G.saveSettings(); };
    const b = s.querySelector('.btns');
    btn(b, 'Hapus Data Simpanan', function () { if (confirm('Hapus semua data simpanan?')) { try { localStorage.removeItem('carrion_hollow_save_v1'); } catch (e) { } G.state = G.defaultState(); back(); } }, 'danger');
    btn(b, 'Kembali', back);
  };
  U.openPause = function () {
    G.mode = 'ui'; const s = screen('pause', '<h2>Jeda</h2><div class="btns"></div>'), b = s.querySelector('.btns');
    btn(b, 'Lanjut', U.close); btn(b, 'Peta', U.openMap); btn(b, 'Inventaris', U.openInventory);
    btn(b, 'Pengaturan', function () { U.showSettings(U.openPause); });
    btn(b, 'Simpan & Menu Utama', function () { G.saveGame(); G.mode = 'menu'; G.audio.setMusic('menu'); U.showMenu(); });
  };
  U.openInventory = function () {
    G.mode = 'ui'; const S = G.state;
    const s = screen('inv', '<h2>Inventaris</h2><div class="grid"></div><p class="stats"></p><div class="btns"></div>');
    const g = s.querySelector('.grid');
    const list = [['Lompat Ganda', 'dj', 'skWing'], ['Terjang', 'dash', 'skDash'], ['Lompat Dinding', 'wj', 'hand'], ['Gelombang Jiwa', 'spec', 'skSlime']];
    list.forEach(function (a) {
      const d = el('<div class="slot' + (S.abil[a[1]] ? '' : ' off') + '"><span>' + a[0] + '</span></div>'); d.insertBefore(icon(a[2], 56), d.firstChild); g.appendChild(d);
    });
    const k = el('<div class="slot' + (S.key ? '' : ' off') + '"><span>Kunci Kristal</span></div>'); k.insertBefore(icon('bag', 56), k.firstChild); g.appendChild(k);
    s.querySelector('.stats').innerHTML = 'Nyawa: ' + S.hp + '/' + S.maxHp + ' &nbsp; Pecahan: ' + S.shards + ' &nbsp; Relik: ' + S.relics + '/4<br>Pedang Lv ' + (S.up.sword + 1) + ' &nbsp; Gelombang Lv ' + (S.up.wave + 1) + ' &nbsp; Musuh dikalahkan: ' + S.kills + ' &nbsp; Kematian: ' + S.deaths + ' &nbsp; Waktu: ' + Math.floor(S.time / 60) + ' mnt';
    btn(s.querySelector('.btns'), 'Tutup', U.close);
  };
  U.openMap = function () {
    G.mode = 'ui'; const S = G.state;
    const s = screen('map', '<h2>Peta</h2><canvas id="mc" width="640" height="380"></canvas><div class="btns"></div>');
    const c = s.querySelector('#mc').getContext('2d'); c.fillStyle = '#0c0d10'; c.fillRect(0, 0, 640, 380);
    const rooms = G.rooms; let mnx = 9, mny = 9, mxx = -9, mxy = -9;
    for (const id in rooms) { const r = rooms[id]; mnx = Math.min(mnx, r.mx); mny = Math.min(mny, r.my); mxx = Math.max(mxx, r.mx); mxy = Math.max(mxy, r.my); }
    const cw = 140, ch = 86, ox = (640 - (mxx - mnx + 1) * cw) / 2, oy = (380 - (mxy - mny + 1) * ch) / 2;
    const col = { forest: '#2d4a32', ruins: '#4a4a40', cavern: '#2a4a58', kingdom: '#4a2f4a' };
    c.font = '12px Georgia,serif'; c.textAlign = 'center';
    for (const id in rooms) {
      const r = rooms[id], x = ox + (r.mx - mnx) * cw, y = oy + (r.my - mny) * ch;
      if (!S.visited[id]) continue;
      c.fillStyle = col[r.area]; c.fillRect(x + 6, y + 6, cw - 12, ch - 12);
      c.strokeStyle = id === G.rt.room.id ? '#f2e6a8' : '#8a8570'; c.lineWidth = id === G.rt.room.id ? 3 : 1.5; c.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
      c.fillStyle = '#e8e2c8'; c.fillText(r.name, x + cw / 2, y + ch / 2 + 4);
      r.shrines.forEach(function (sh) { c.fillStyle = '#5fe8e0'; c.beginPath(); c.arc(x + 14 + sh.x / (r.w * G.TS) * (cw - 28), y + 16, 3, 0, 6.28); c.fill(); });
      if (id === G.rt.room.id) { c.fillStyle = '#ffd24a'; const px = x + 14 + G.player.x / (r.w * G.TS) * (cw - 28), py = y + 22 + G.player.y / (r.h * G.TS) * (ch - 40); c.beginPath(); c.arc(px, py, 5, 0, 6.28); c.fill(); }
    }
    btn(s.querySelector('.btns'), 'Tutup', U.close);
  };
  const SWORD = [40, 90, 150], WAVE = [60, 120];
  U.openShrine = function () {
    G.mode = 'ui'; const S = G.state;
    const s = screen('shrine', '<h2>Kuil Cahaya</h2><p class="sub">Nyawa dipulihkan. Titik simpan diperbarui.</p><p class="shards"></p><div class="btns"></div>');
    const b = s.querySelector('.btns');
    function render() {
      s.querySelector('.shards').innerHTML = 'Pecahan: <b>' + S.shards + '</b>'; b.innerHTML = '';
      if (S.up.sword < 3) btn(b, 'Asah Pedang Lv' + (S.up.sword + 2) + ' (' + SWORD[S.up.sword] + ')', function () { if (S.shards >= SWORD[S.up.sword]) { S.shards -= SWORD[S.up.sword]; S.up.sword++; G.audio.play('item'); G.saveGame(); render(); } else G.toast('Pecahan kurang', 1.5); });
      else { const d = el('<div class="max">Pedang maksimum</div>'); b.appendChild(d); }
      if (S.abil.spec) { if (S.up.wave < 2) btn(b, 'Perkuat Gelombang Lv' + (S.up.wave + 2) + ' (' + WAVE[S.up.wave] + ')', function () { if (S.shards >= WAVE[S.up.wave]) { S.shards -= WAVE[S.up.wave]; S.up.wave++; G.audio.play('item'); G.saveGame(); render(); } else G.toast('Pecahan kurang', 1.5); }); else b.appendChild(el('<div class="max">Gelombang maksimum</div>')); }
      btn(b, 'Lanjut', function () { G.reloadRoom(); U.close(); });
    }
    render();
  };
  U.showDeath = function () { G.mode = 'ui'; const s = screen('death', '<h2>Kau Gugur</h2><p class="sub">Kegelapan menelan jejakmu...</p><div class="btns"></div>'); btn(s.querySelector('.btns'), 'Bangkit di Kuil', function () { G.respawn(); }); };
  U.victory = function () {
    setTimeout(function () {
      G.mode = 'ui'; const S = G.state;
      const s = screen('victory', '<h2>Sang Penjaga Tumbang</h2><p class="sub">Halaman Kerajaan kembali sunyi.<br>Waktu: ' + Math.floor(S.time / 60) + ' mnt &nbsp; Relik: ' + S.relics + '/4 &nbsp; Kematian: ' + S.deaths + '</p><div class="btns"></div>');
      btn(s.querySelector('.btns'), 'Lanjut Menjelajah', U.close); btn(s.querySelector('.btns'), 'Menu Utama', function () { G.saveGame(); U.showMenu(); });
    }, 1800);
  };
  U.popup = function (title, desc, ic) {
    G.mode = 'ui'; const s = screen('popup', '<h2>' + title + '</h2><div class="ic"></div><p class="sub">' + desc + '</p><div class="btns"></div>');
    s.querySelector('.ic').appendChild(icon(ic, 72)); btn(s.querySelector('.btns'), 'Lanjut', U.close);
  };

  // ---------------- canvas HUD ----------------
  G.drawHud = function (ctx, t) {
    const S = G.state, W = G.W;
    for (let i = 0; i < S.maxHp; i++) G.drawNamed(ctx, 'hud', i < S.hp ? 'heartFull' : 'heartEmpty', 18 + i * 34, 14, 31, 29);
    G.drawProp(ctx, 'crys1', 32, 86, 0.2); ctx.fillStyle = '#efe6c0'; ctx.font = 'bold 20px Georgia,serif'; ctx.textAlign = 'left'; ctx.fillText(S.shards, 50, 76);
    if (S.abil.spec) for (let i = 0; i < 6; i++) {
      const x = 28 + i * 20, y = 106, on = i < S.energy;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.283); ctx.fillStyle = on ? '#7fe8f0' : '#1a2228'; ctx.fill(); ctx.strokeStyle = '#8a8570'; ctx.lineWidth = 2; ctx.stroke();
      if (on) { G.glow(ctx, x, y, 14, 'rgba(120,230,255,0.5)'); }
    }
    const b = G.rt && G.rt.boss;
    if (b && b.active && !(b.dead && b.dt > 2)) {
      const bw = 620, bh = 100, bx = (W - bw) / 2, by = 40, f = G.named('hud', 'bar'), ff = G.named('hud', 'barFill'), s2 = bw / f[2];
      const frac = Math.max(0, b.hp / b.maxHp);
      G.drawNamed(ctx, 'hud', 'bar', bx, by, bw, f[3] * s2);
      const gx = bx + ff[0] * s2, gy = by + ff[1] * s2, gw = ff[2] * s2 * frac, gh = ff[3] * s2, gg = ctx.createLinearGradient(0, gy, 0, gy + gh);
      gg.addColorStop(0, '#d8392b'); gg.addColorStop(1, '#7c1912'); ctx.fillStyle = gg; ctx.fillRect(gx, gy, gw, gh);
      ctx.fillStyle = '#e8e2c8'; ctx.font = 'bold 15px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillText('Penjaga Bangkai', W / 2, by - 4);
    }
    // toasts
    ctx.textAlign = 'center'; ctx.font = 'bold 18px Georgia,serif';
    for (let i = 0; i < G.toasts.length; i++) {
      const q = G.toasts[i], a = Math.min(1, q.t / 0.5, (q.max - q.t) / 0.2 + 0.01);
      ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.fillStyle = 'rgba(10,10,14,0.7)'; const w = ctx.measureText(q.text).width + 30; ctx.fillRect(W / 2 - w / 2, 56 + i * 34, w, 28);
      ctx.fillStyle = '#f2e6a8'; ctx.fillText(q.text, W / 2, 76 + i * 34);
    }
    ctx.globalAlpha = 1;
    if (G.banner.t > 0) {
      const a = Math.min(1, G.banner.t, (3 - G.banner.t) * 2 + 0.01); ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.font = 'bold 34px Georgia,serif'; ctx.fillStyle = '#efe6c0'; ctx.shadowColor = '#000'; ctx.shadowBlur = 8;
      ctx.fillText(G.banner.text, W / 2, 200); ctx.font = '16px Georgia,serif'; ctx.fillStyle = '#9fb0a0'; ctx.fillText(G.banner.sub, W / 2, 228); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    if (G.canInteract && !(G.touch.enabled)) { ctx.font = '15px Georgia,serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.textAlign = 'center'; ctx.fillText('[E] Istirahat', W / 2, G.H - 30); }
    if (G.settings.fps) { ctx.font = '12px monospace'; ctx.fillStyle = '#9f9'; ctx.textAlign = 'right'; ctx.fillText(Math.round(G.fps) + ' FPS', W - 10, G.H - 8); }
  };
})(window.G);
