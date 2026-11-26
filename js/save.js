'use strict';
/* Carrion Hollow - LocalStorage save / settings */
(function (G) {
  const KEY = 'carrion_hollow_save_v1', SKEY = 'carrion_hollow_settings_v1';
  G.settings = { music: 0.5, sfx: 0.7, shake: true, touch: 'auto', fps: false };
  G.defaultState = function () {
    return { room: 'F1', cp: { room: 'F1', tx: 3, ty: 10 }, hp: 5, maxHp: 5, shards: 0, energy: 0,
      abil: { dj: false, dash: false, wj: false, spec: false }, key: false, items: {}, broken: {}, doors: {}, boss: false,
      visited: { F1: 1 }, relics: 0, up: { sword: 0, wave: 0 }, time: 0, deaths: 0, kills: 0, hearts: 0 };
  };
  G.state = G.defaultState();
  G.saveGame = function () {
    try { localStorage.setItem(KEY, JSON.stringify(G.state)); return true; } catch (e) { console.warn('save gagal', e); return false; }
  };
  G.hasSave = function () { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
  G.loadGame = function () {
    try {
      const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return false;
      const d = G.defaultState();
      for (const k in d) if (s[k] === undefined) s[k] = d[k];
      for (const k in d.abil) if (s.abil[k] === undefined) s.abil[k] = false;
      G.state = s; return true;
    } catch (e) { return false; }
  };
  G.newGame = function () { G.state = G.defaultState(); G.saveGame(); };
  G.saveSettings = function () { try { localStorage.setItem(SKEY, JSON.stringify(G.settings)); } catch (e) { } };
  G.loadSettings = function () {
    try { const s = JSON.parse(localStorage.getItem(SKEY)); if (s) for (const k in s) G.settings[k] = s[k]; } catch (e) { }
  };
})(window.G);
