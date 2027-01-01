/* Frío o caliente · sonidos.
   Todo se genera aquí, sin archivos de audio. Marimba, madera y campanitas en
   re mayor pentatónica, para que cualquier mezcla de notas suene bien junta.
   Son(ctx) vale también para un OfflineAudioContext, que es como se prueba. */
function Son(ctx) {
  'use strict';
  const N = { A2: 110, D3: 146.83, E3: 164.81, Fs3: 185, A3: 220, B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66 };

  // ─── Salida: techo de agudos y limitador, para que nada pinche ni sature ───
  const limite = ctx.createDynamicsCompressor();
  limite.threshold.value = -14; limite.knee.value = 10; limite.ratio.value = 8; limite.attack.value = 0.004; limite.release.value = 0.2;
  const techo = ctx.createBiquadFilter(); techo.type = 'lowpass'; techo.frequency.value = 5200; techo.Q.value = 0.3;
  const efectos = ctx.createGain(); efectos.gain.value = 0;
  const musica = ctx.createGain(); musica.gain.value = 0;
  efectos.connect(techo); musica.connect(techo); techo.connect(limite); limite.connect(ctx.destination);

  function ruido(seg) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seg), ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  const golpe = ruido(0.05);
  // Sala pequeña y cálida
  const eco = ctx.createConvolver();
  { const s = 1.5; const b = ctx.createBuffer(2, ctx.sampleRate * s, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; y += ((Math.random() * 2 - 1) - y) * (0.34 - 0.27 * k); d[i] = y * (1 - k) ** 3; } }
    eco.buffer = b; }
  const aEco = ctx.createGain(); aEco.gain.value = 0.34; aEco.connect(eco); eco.connect(efectos);
  const ecoM = ctx.createGain(); ecoM.gain.value = 0.5;
  const eco2 = ctx.createConvolver(); eco2.buffer = eco.buffer; ecoM.connect(eco2); eco2.connect(musica);

  // ─── Instrumentos ──────────────────────────────────────────────────────────
  function parcial(f, t, v, dura, sal, ataque = 0.004) {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g); g.connect(sal); o.start(t); o.stop(t + dura + 0.03);
  }
  function salida(v, paneo, dest = efectos, rever = aEco) {
    const g = ctx.createGain(); g.gain.value = v; let n = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = paneo; g.connect(p); n = p; }
    n.connect(dest); n.connect(rever);
    return g;
  }
  function maza(t, v, f, sal) {
    const s = ctx.createBufferSource(); s.buffer = golpe; const q = ctx.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 1.1;
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    s.connect(q); q.connect(g); g.connect(sal); s.start(t); s.stop(t + 0.05);
  }
  function marimba(f, t, v = 1, paneo = 0, dest, rever) {
    const s = salida(v * 0.42, paneo, dest, rever); const d = Math.min(1.5, 0.55 + 130 / f);
    parcial(f, t, 1, d, s); parcial(f * 3.93, t, 0.16, d * 0.3, s, 0.002); parcial(f * 9.5, t, 0.025, 0.07, s, 0.001);
    maza(t, 0.28, Math.min(1900, f * 3), s);
  }
  function campana(f, t, v = 1, paneo = 0) {
    const s = salida(v * 0.2, paneo);
    parcial(f, t, 1, 1.5, s, 0.008); parcial(f * 2.005, t, 0.28, 0.9, s, 0.008); parcial(f * 2.98, t, 0.07, 0.45, s, 0.006);
  }
  function madera(f, t, v = 1) { const s = salida(v * 0.5, 0); parcial(f, t, 1, 0.13, s, 0.002); parcial(f * 2.4, t, 0.2, 0.05, s, 0.001); maza(t, 0.3, f * 2, s); }

  // ─── Sonidos del juego ─────────────────────────────────────────────────────
  let ultimoAjeno = -9;
  const tocar = {
    frio(t) { marimba(N.A3, t, 0.75); marimba(N.E3, t + 0.13, 0.7); },
    templado(t) { marimba(N.D4, t, 0.75); marimba(N.E4, t + 0.12, 0.75); },
    caliente(t) { marimba(N.Fs4, t, 0.78, -0.1); marimba(N.A4, t + 0.1, 0.8); marimba(N.D5, t + 0.2, 0.78, 0.1); },
    ardiendo(t) { [N.A4, N.D5, N.Fs5, N.A5].forEach((f, i) => marimba(f, t + i * 0.085, 0.72, -0.2 + i * 0.13)); campana(N.D6, t + 0.34, 0.5, 0.2); },
    nada(t) { madera(190, t, 0.6); madera(165, t + 0.11, 0.5); },
    otraCaliente(t) { if (t - ultimoAjeno < 0.7) return; ultimoAjeno = t; marimba(N.D5, t, 0.26, 0.35); },
    otraArdiendo(t) { if (t - ultimoAjeno < 0.7) return; ultimoAjeno = t; marimba(N.Fs5, t, 0.24, 0.35); marimba(N.A5, t + 0.1, 0.24, 0.35); },
    acierto(t) { [N.D4, N.Fs4, N.A4, N.D5, N.Fs5, N.A5].forEach((f, i) => marimba(f, t + i * 0.09, 0.72, -0.3 + i * 0.12)); [N.D5, N.A5, N.D6].forEach((f, i) => campana(f, t + 0.58 + i * 0.06, 0.75, (i - 1) * 0.3)); marimba(N.D3, t + 0.58, 0.8); },
    otraAcierto(t) { campana(N.A4, t, 0.7, -0.2); campana(N.D5, t + 0.14, 0.7); campana(N.Fs5, t + 0.28, 0.65, 0.2); },
    inicio(t) { marimba(N.D4, t, 0.75, -0.15); marimba(N.A4, t + 0.17, 0.75); marimba(N.D5, t + 0.34, 0.78, 0.15); },
    pista(t) { campana(N.B4, t, 0.75); campana(N.E5, t + 0.16, 0.7, 0.15); },
    segundo(t, queda) { madera(queda <= 3 ? 392 : 294, t, queda <= 3 ? 0.5 : 0.36); },
    finRonda(t) { [N.A4, N.Fs4, N.D4].forEach((f, i) => marimba(f, t + i * 0.16, 0.7, 0.15 - i * 0.15)); marimba(N.D3, t + 0.48, 0.7); campana(N.D5, t + 0.5, 0.45); },
    finPartida(t) { [[N.D4, 0], [N.Fs4, 0.16], [N.A4, 0.32], [N.B4, 0.52], [N.A4, 0.68], [N.D5, 0.9]].forEach(([f, d]) => marimba(f, t + d, 0.74)); [N.D4, N.Fs4, N.A4].forEach((f) => marimba(f, t + 0.9, 0.42)); [N.Fs5, N.A5, N.D6].forEach((f, i) => campana(f, t + 0.95 + i * 0.1, 0.6, (i - 1) * 0.3)); marimba(N.D3, t + 0.9, 0.8); },
  };

  // ─── Ambiente: dos capas, una de hielo y otra de brasa ─────────────────────
  let capas = null; let calor = 0;
  function capa(notas, tipo, corte) {
    const g = ctx.createGain(); g.gain.value = 0; const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = corte; q.Q.value = 0.2; q.connect(g); g.connect(musica); g.connect(ecoM);
    const os = [];
    notas.forEach(([f, v], i) => {
      for (const des of [-3, 3]) {
        const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.detune.value = des; const a = ctx.createGain(); a.gain.value = v / 2;
        const l = ctx.createOscillator(); l.frequency.value = 0.045 + i * 0.021 + (des > 0 ? 0.013 : 0); const lg = ctx.createGain(); lg.gain.value = v * 0.2; l.connect(lg); lg.connect(a.gain);
        o.connect(a); a.connect(q); o.start(); l.start(); os.push(o, l);
      }
    });
    return { g, os };
  }
  function arrancarAmbiente() {
    if (capas) return;
    const hielo = capa([[N.D3, 0.4], [N.A3, 0.36], [N.E4, 0.28], [N.B4, 0.12]], 'sine', 1400);
    const brasa = capa([[N.A2, 0.24], [N.D3, 0.36], [N.Fs3, 0.34], [N.A3, 0.3], [N.D4, 0.24], [N.Fs4, 0.12]], 'triangle', 900);
    capas = { hielo, brasa };
    temperatura(calor, 2.5);
  }
  function temperatura(h, tarda = 3) {
    calor = h;
    if (!capas) return;
    const t = ctx.currentTime;
    capas.hielo.g.gain.setTargetAtTime(0.16 * Math.cos(h * Math.PI / 2) + 0.02, t, tarda);
    capas.brasa.g.gain.setTargetAtTime(0.2 * Math.sin(h * Math.PI / 2), t, tarda);
  }
  function pararAmbiente() {
    if (!capas) return;
    const c = capas; capas = null; const t = ctx.currentTime;
    for (const k of [c.hielo, c.brasa]) { k.g.gain.cancelScheduledValues(t); k.g.gain.setTargetAtTime(0, t, 0.5); for (const o of k.os) o.stop(t + 3.5); }
  }
  /** Una nota suelta de vez en cuando, más aguda y cálida cuanto más cerca está el grupo. */
  function gota(t = ctx.currentTime + 0.02) {
    if (!capas) return;
    const frias = [N.E4, N.A4, N.B4, N.E5]; const cal = [N.D4, N.Fs4, N.A4, N.D5]; const de = Math.random() < calor ? cal : frias;
    marimba(de[Math.floor(Math.random() * de.length)], t, 0.2, Math.random() * 1.2 - 0.6, musica, ecoM);
  }
  const subir = (g, v, t = 0.25) => { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(v, ctx.currentTime, t); };
  return { tocar, arrancarAmbiente, pararAmbiente, temperatura, gota, efectos: (si, t) => subir(efectos, si ? 0.62 : 0, t), musica: (si, t) => subir(musica, si ? 0.12 : 0, t) };
}

/** Lo que usa el juego: recuerda lo elegido y espera al primer toque, que es cuando el navegador deja sonar. */
const Sonido = (() => {
  'use strict';
  const C = window.AudioContext || window.webkitAudioContext;
  let ctx = null; let son = null; let ronda = false; let calor = 0; let goteo = null;
  let pref = { efectos: false, musica: false };
  try { pref = { ...pref, ...JSON.parse(localStorage.getItem('frio:sonido')) }; } catch { /* sin almacenamiento */ }
  const oyentes = [];

  function preparar() {
    if (!C || !(pref.efectos || pref.musica)) return false;
    if (!ctx) { try { ctx = new C(); son = Son(ctx); aplicar(0.02); } catch { ctx = null; return false; } }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  }
  function aplicar(t) {
    if (!son) return;
    son.efectos(pref.efectos, t); son.musica(pref.musica && !document.hidden, t);
    clearInterval(goteo);
    if (ronda && pref.musica) { son.arrancarAmbiente(); son.temperatura(calor); goteo = setInterval(() => { if (!document.hidden && ctx.state === 'running' && Math.random() < 0.55) son.gota(); }, 2600); } else son.pararAmbiente();
  }
  function cambiar(que, si) {
    pref[que] = si;
    try { localStorage.setItem('frio:sonido', JSON.stringify(pref)); } catch { /* sin almacenamiento */ }
    preparar(); aplicar(); oyentes.forEach((f) => f(pref));
  }
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => { if (ctx?.state !== 'running') { if (preparar()) aplicar(); } }, { passive: true });
  document.addEventListener('visibilitychange', () => aplicar());

  return {
    pref, cambiar, alCambiar: (f) => { oyentes.push(f); f(pref); },
    suena(que, ...x) { if (pref.efectos && ctx?.state === 'running') son.tocar[que](ctx.currentTime + 0.02, ...x); },
    ronda(si) { if (ronda === si) return; ronda = si; if (si) preparar(); aplicar(); },
    calor(h) { if (Math.abs(h - calor) < 0.005) return; calor = h; son?.temperatura(h); },
  };
})();
