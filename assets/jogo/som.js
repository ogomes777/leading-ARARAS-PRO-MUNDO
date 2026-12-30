// Araras World · som ambiente gostoso de ouvir (tudo sintetizado, sem arquivos): chuva com pingos, vento que acompanha
// a velocidade, passarinhos de dia (e cantoria quando a chuva passa), grilos à noite, vento uivando e cristais no gelo.
export function createAmbience(X) {
  const {audio, G, CFG, world, getClima, getIce, height} = X;
  let A = null, N = null, birdT = 2, tinkT = 2, afterRain = 0, lastW = 'clear', dropAcc = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function init(AC) {
    const sr = AC.sampleRate, mk = (sec, fn) => { const b = AC.createBuffer(2, sr * sec, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); fn(d); } return b; };
    const white = mk(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    const brown = mk(3, d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    const drop = (() => { const n = Math.floor(sr * .03), b = AC.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 260) + Math.sin(t * 6.28 * 2600) * Math.exp(-t * 120) * .5; } return b; })();
    const master = AC.createGain(); master.gain.value = 0; master.connect(AC.destination);
    const loop = (buf, chain) => { const s = AC.createBufferSource(); s.buffer = buf; s.loop = true; let n = s; for (const c of chain) { n.connect(c); n = c; } n.connect(master); s.start(); return chain[chain.length - 1]; };
    const filt = (type, f, q = .7) => { const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = v => { const g = AC.createGain(); g.gain.value = v; return g; };
    // chuva: chiado + corpo grave
    const rainHi = filt('highpass', 1800), rainG = gain(0); loop(white, [rainHi, filt('lowpass', 9500), rainG]);
    const rainLo = gain(0); loop(brown, [filt('lowpass', 500), rainLo]);
    // vento: ruído marrom num passa-banda que acompanha a velocidade; uivo ressonante no gelo
    const windF = filt('bandpass', 420, .6), windG = gain(0); loop(brown, [windF, windG]);
    const howlF = filt('bandpass', 700, 7), howlG = gain(0); loop(white, [howlF, howlG]);
    // grilos: tom agudo pulsado (pulso rápido dentro de um pulso lento)
    const cr = AC.createOscillator(); cr.frequency.value = 4700; const crA = gain(0), crB = gain(0), crG = gain(0);
    const l1 = AC.createOscillator(); l1.type = 'square'; l1.frequency.value = 32; const l1g = gain(.5); l1.connect(l1g).connect(crA.gain);
    const l2 = AC.createOscillator(); l2.type = 'square'; l2.frequency.value = 1.6; const l2g = gain(.5); l2.connect(l2g).connect(crB.gain);
    cr.connect(crA).connect(crB).connect(crG).connect(master); cr.start(); l1.start(); l2.start();
    N = {master, rainG, rainLo, windF, windG, howlF, howlG, crG, drop};
    return true;
  }
  function chirp(AC, t, vol) {   // um passarinho: 3 a 7 notas com subida/descida rápida
    const n = 3 + Math.floor(Math.random() * 5), base = rnd(2300, 4200), pan = AC.createStereoPanner(); pan.pan.value = rnd(-.9, .9); pan.connect(N.master);
    let tt = t; for (let i = 0; i < n; i++) { const o = AC.createOscillator(), g = AC.createGain(), d = rnd(.05, .13), f0 = base * rnd(.8, 1.25), f1 = f0 * rnd(.7, 1.5);
      o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f1, tt + d); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(vol, tt + .01); g.gain.exponentialRampToValueAtTime(.0001, tt + d);
      o.connect(g).connect(pan); o.start(tt); o.stop(tt + d + .02); tt += d + rnd(.02, .09); }
  }
  function tink(AC, t, vol) {   // cristal de gelo tilintando
    const pan = AC.createStereoPanner(); pan.pan.value = rnd(-.8, .8); pan.connect(N.master); const f = rnd(1800, 3600);
    for (const [m, v] of [[1, 1], [2.76, .35], [5.4, .15]]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6 / m); o.connect(g).connect(pan); o.start(t); o.stop(t + 1.7); }
  }
  function drops(AC, n, vol) {   // pingos nas folhas
    for (let i = 0; i < n; i++) { const s = AC.createBufferSource(); s.buffer = N.drop; s.playbackRate.value = rnd(.6, 1.6); const g = AC.createGain(); g.gain.value = vol * rnd(.3, 1); const p = AC.createStereoPanner(); p.pan.value = rnd(-1, 1);
      s.connect(g).connect(p).connect(N.master); s.start(AC.currentTime + Math.random() * .1); }
  }
  return {
    update(dt) {
      if (CFG.sound === false) { if (N) N.master.gain.value = 0; return; }
      const AC = audio(); if (!AC || AC.state !== 'running') return; if (!N && !init(AC)) return;
      const C = getClima(), I = getIce(), t = AC.currentTime, on = !window.PAUSED && G.phase !== 'tunnel';
      const V = (CFG.sfx ?? .8), set = (p, v, tc = .4) => p.setTargetAtTime(v, t, tc);
      set(N.master.gain, on ? V : 0, .3);
      if (!on) return;
      const rain = world.rainLevel || 0, night = C ? C.S.night : 0, w = C ? C.S.weather : 'clear', ice = I ? I.k : 0;
      const agl = G.pos.y - Math.max(0, height(G.pos.x, G.pos.z)), low = Math.max(0, 1 - agl / 160), sp = Math.min(1, G.speed / 90);
      set(N.rainG.gain, Math.min(.5, rain * .32) * (1 - ice)); set(N.rainLo.gain, Math.min(.45, Math.max(0, rain - .5) * .5) * (1 - ice));
      dropAcc += dt * rain * 26 * low * (1 - ice); if (dropAcc > 1) { const n = Math.floor(dropAcc); dropAcc -= n; drops(AC, Math.min(6, n), .05); }
      N.windF.frequency.setTargetAtTime(260 + sp * 700 + (w === 'storm' ? 200 : 0), t, .5);
      set(N.windG.gain, .03 + sp * .1 + (w === 'storm' ? .12 : w === 'warn' ? .05 : 0) + ice * .05, .6);
      N.howlF.frequency.setTargetAtTime(600 + Math.sin(t * .35) * 220 + Math.sin(t * 1.1) * 90, t, .3); set(N.howlG.gain, ice * (.025 + sp * .03), .8);
      set(N.crG.gain, night > .55 && w !== 'storm' ? .014 * low * (1 - ice) * (1 - rain) : 0, 1.2);
      // passarinhos: de dia, perto do chão; cantoria quando a chuva passa e no amanhecer
      if (lastW !== w) { if ((lastW === 'rain' || lastW === 'storm') && w === 'clear') afterRain = 28; lastW = w; }
      afterRain = Math.max(0, afterRain - dt);
      const dawn = C && C.S.name === 'amanhecer' ? 1 : 0, birdOk = night < .45 && ice < .2 && w !== 'storm' && w !== 'warn';
      birdT -= dt * (birdOk ? (1 + afterRain / 8 + dawn) * (.35 + low) * (rain > .1 ? .5 : 1) : 0);
      if (birdT <= 0) { birdT = rnd(1.8, 5.5); chirp(AC, t + .05, .03 + .03 * low); if (afterRain > 0 && Math.random() < .6) chirp(AC, t + rnd(.3, .9), .025); }
      tinkT -= dt * ice; if (tinkT <= 0) { tinkT = rnd(.8, 2.6); tink(AC, t + .02, .02 + .02 * low); }
    },
  };
}
