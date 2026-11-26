'use strict';
/* Carrion Hollow - Web Audio synth: sfx + generative music */
(function (G) {
  const A = G.audio = { ctx: null, master: null, mus: null, sfx: null, mode: 'none', step: 0, next: 0, timer: 0, noiseBuf: null };
  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = A.ctx = new AC();
    A.master = c.createGain(); A.master.gain.value = 1; A.master.connect(c.destination);
    A.mus = c.createGain(); A.sfx = c.createGain(); A.mus.connect(A.master); A.sfx.connect(A.master);
    A.apply();
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.noiseBuf = b;
    A.next = c.currentTime + 0.1;
    A.timer = setInterval(A.tick, 120);
  };
  A.apply = function () { if (!A.ctx) return; A.mus.gain.value = G.settings.music * 0.55; A.sfx.gain.value = G.settings.sfx; };
  function tone(f, dur, type, vol, slide, when, dest) {
    const c = A.ctx, t = when || c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || A.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, freq, when, q, dest) {
    const c = A.ctx, t = when || c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || A.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  A.play = function (n) {
    if (!A.ctx || A.ctx.state !== 'running') return;
    switch (n) {
      case 'jump': tone(320, 0.14, 'triangle', 0.25, 2.2); break;
      case 'djump': tone(480, 0.16, 'triangle', 0.25, 2.4); break;
      case 'land': noise(0.08, 0.25, 300, 0, 1); break;
      case 'dash': noise(0.22, 0.4, 1600, 0, 0.8); tone(220, 0.2, 'sawtooth', 0.1, 0.4); break;
      case 'atk': noise(0.12, 0.4, 2400, 0, 1.2); tone(520, 0.09, 'square', 0.06, 0.6); break;
      case 'atk3': noise(0.18, 0.5, 1800, 0, 1); tone(300, 0.15, 'square', 0.08, 0.5); break;
      case 'hit': noise(0.1, 0.5, 900, 0, 1); tone(140, 0.12, 'square', 0.2, 0.5); break;
      case 'clink': tone(1700, 0.12, 'triangle', 0.25, 0.8); tone(2400, 0.08, 'sine', 0.15); break;
      case 'kill': noise(0.3, 0.5, 500, 0, 0.7); tone(100, 0.3, 'sawtooth', 0.2, 0.4); break;
      case 'hurt': tone(180, 0.35, 'sawtooth', 0.35, 0.35); noise(0.2, 0.5, 600, 0, 0.8); break;
      case 'shard': tone(1200, 0.08, 'sine', 0.2); tone(1800, 0.12, 'sine', 0.18, 1, A.ctx.currentTime + 0.05); break;
      case 'item': [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.4, 'triangle', 0.22, 1, A.ctx.currentTime + i * 0.09); }); break;
      case 'wave': noise(0.35, 0.4, 1200, 0, 0.6); tone(260, 0.4, 'sawtooth', 0.15, 2); break;
      case 'tele': tone(90, 0.4, 'sawtooth', 0.25, 1.8); break;
      case 'roar': tone(70, 1.2, 'sawtooth', 0.45, 0.6); noise(1, 0.4, 300, 0, 0.5); break;
      case 'slam': noise(0.5, 0.7, 150, 0, 0.5); tone(60, 0.5, 'sine', 0.6, 0.4); break;
      case 'door': noise(0.5, 0.4, 250, 0, 0.5); tone(80, 0.5, 'square', 0.15, 0.6); break;
      case 'break': noise(0.35, 0.6, 700, 0, 0.6); break;
      case 'rest': [392, 523, 659].forEach(function (f, i) { tone(f, 0.9, 'sine', 0.18, 1, A.ctx.currentTime + i * 0.12); }); break;
      case 'ui': tone(660, 0.06, 'square', 0.08); break;
      case 'spore': tone(200, 0.3, 'sine', 0.3, 0.5); noise(0.2, 0.3, 500, 0, 1); break;
      case 'death': tone(220, 1.2, 'sawtooth', 0.35, 0.25); break;
    }
  };
  A.setMusic = function (m) { if (A.mode !== m) { A.mode = m; A.step = 0; } };
  const SC = {
    forest: { root: 220, sc: [0, 3, 5, 7, 10, 12, 15], bpm: 70 },
    ruins: { root: 146.8, sc: [0, 2, 3, 5, 7, 9, 10], bpm: 64 },
    cavern: { root: 110, sc: [0, 3, 7, 10, 14], bpm: 52 },
    kingdom: { root: 138.6, sc: [0, 1, 4, 5, 7, 8, 11], bpm: 60 },
    boss: { root: 82.4, sc: [0, 1, 4, 5, 7, 8], bpm: 132 },
    menu: { root: 196, sc: [0, 3, 7, 10, 12], bpm: 56 }
  };
  A.tick = function () {
    const c = A.ctx; if (!c || c.state !== 'running' || A.mode === 'none') return;
    const m = SC[A.mode]; if (!m) return;
    const stepDur = 60 / m.bpm / 2;
    while (A.next < c.currentTime + 0.35) {
      const t = A.next, s = A.step++, hz = function (i) { return m.root * Math.pow(2, (m.sc[((i % m.sc.length) + m.sc.length) % m.sc.length] + 12 * Math.floor(i / m.sc.length)) / 12); };
      if (A.mode === 'boss') {
        if (s % 2 === 0) { tone(55, 0.25, 'sine', 0.5, 0.5, t, A.mus); noise(0.08, 0.25, 120, t, 1, A.mus); }
        if (s % 4 === 2) noise(0.1, 0.18, 4000, t, 1, A.mus);
        const arp = [0, 2, 1, 3, 0, 4, 2, 5][s % 8]; tone(hz(arp + 5), 0.2, 'sawtooth', 0.06, 1, t, A.mus);
      } else {
        if (s % 16 === 0) { tone(m.root / 2, stepDur * 14, 'sine', 0.2, 1, t, A.mus); tone(m.root * 0.75, stepDur * 14, 'triangle', 0.07, 1, t, A.mus); }
        if (s % 2 === 0 && Math.random() < 0.55) tone(hz(Math.floor(Math.random() * 8) + 2), stepDur * 4, 'triangle', 0.08, 1, t, A.mus);
        if (s % 8 === 4 && A.mode === 'cavern') tone(hz(9), stepDur * 6, 'sine', 0.06, 1, t, A.mus);
      }
      A.next += stepDur;
    }
  };
})(window.G);
