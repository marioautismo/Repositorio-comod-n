/* Frío o caliente · lo que pasa en el navegador. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const NIVEL = { frio: 'frío', templado: 'templado', caliente: 'caliente', ardiendo: 'ardiendo', acierto: 'adivinada' };
  const el = (tag, clase, ...hijos) => { const n = document.createElement(tag); if (clase) n.className = clase; n.append(...hijos.filter((h) => h != null)); return n; };
  const num = (n) => n.toLocaleString('es-ES');
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  let S = null;          // último estado de la sala
  let sesion = null;     // { codigo, token, nombre, organiza }
  let fuente = null;
  let fin = 0;           // fin de la ronda según el reloj de este aparato
  let recientes = new Set();
  let volviendo = 0;

  const cofre = {
    leer(k) { try { return JSON.parse(localStorage.getItem(`frio:${k}`)); } catch { return null; } },
    poner(k, v) { try { v == null ? localStorage.removeItem(`frio:${k}`) : localStorage.setItem(`frio:${k}`, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
  };

  /** Cuadro propio en lugar de las ventanas del navegador. Sin botón de cancelar si solo informa. */
  function preguntar(texto, si = 'De acuerdo', conNo = true) {
    const d = $('#dialogo');
    $('#d-texto').textContent = texto; $('#d-si').textContent = si; $('#d-no').hidden = !conNo; d.returnValue = 'no';
    if (!d.open) d.showModal();
    return new Promise((ok) => { d.onclose = () => ok(d.returnValue === 'si'); });
  }
  const contar = (t) => preguntar(t, 'De acuerdo', false);
  const calorDe = (puesto) => (puesto <= 1 ? 100 : Math.max(3, (1 - Math.log(puesto) / Math.log(9350)) * 100));

  async function pedir(accion, datos = {}) {
    try {
      const r = await fetch(`/api/${accion}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codigo: sesion?.codigo, token: sesion?.token, ...datos }) });
      return await r.json();
    } catch { return { ok: false, clase: 'red', error: 'No hay conexión ahora mismo. Prueba otra vez.' }; }
  }
  const persona = (id) => S.gente.find((g) => g.id === id);
  const nombre = (id) => (id === S.yo ? 'tú' : persona(id)?.nombre ?? 'alguien que se ha ido');
  function ini(p) {
    const partes = p.nombre.split(' ').filter(Boolean);
    const n = el('span', 'ini', (partes.length > 1 ? [...partes[0]][0] + [...partes[1]][0] : [...p.nombre].slice(0, 2).join('')).toUpperCase());
    n.style.setProperty('--c', p.color); n.setAttribute('aria-hidden', 'true');
    return n;
  }

  // ─── Entrar ────────────────────────────────────────────────────────────────
  function notaInicio(t) { $('#nota-inicio').textContent = t; $('#nota-inicio').hidden = !t; }
  function alInicio(t = '') {
    fuente?.close(); fuente = null; sesion = null; S = null; volviendo = 0;
    cofre.poner('sesion', null);
    document.body.dataset.fase = 'inicio'; document.body.className = '';
    $('#inicio').hidden = false; $('#sala').hidden = true;
    notaInicio(t);
  }
  function guardarSesion(r, organiza) {
    sesion = { codigo: r.codigo, token: r.token, nombre: r.nombre, organiza };
    cofre.poner('sesion', sesion);
    history.replaceState(null, '', `${location.pathname}?sala=${r.codigo}`);
    conectar();
  }
  $('#f-entrar').addEventListener('submit', async (e) => {
    e.preventDefault(); notaInicio('');
    const r = await pedir('entrar', { codigo: $('#codigo').value, nombre: $('#apodo').value, token: undefined });
    r.ok ? guardarSesion(r, false) : notaInicio(r.error);
  });
  $('#f-crear').addEventListener('submit', async (e) => {
    e.preventDefault(); notaInicio('');
    const apodo = $('#apodo').value.trim();
    if (apodo.length < 2) { notaInicio('Escribe antes tu apodo, que es lo que verá el grupo.'); $('#apodo').focus(); return; }
    const r = await pedir('crear', { nombre: apodo });
    r.ok ? guardarSesion(r, true) : notaInicio(r.error);
  });

  // ─── Conexión ──────────────────────────────────────────────────────────────
  function conectar() {
    fuente?.close();
    const f = new EventSource(`/api/vivo?codigo=${sesion.codigo}&token=${sesion.token}`);
    fuente = f;
    const al = (t, fn) => f.addEventListener(t, (e) => { if (f === fuente) fn(JSON.parse(e.data)); });
    al('estado', (d) => { volviendo = 0; $('#corte').hidden = true; recibir(d); });
    al('jugada', jugada);
    al('pista', (d) => { S.ronda.pistas = d.pistas; pintarPistas(); });
    al('reloj', (d) => { ponerFin(d.resta); });
    al('fuera', () => alInicio('Quien organiza te ha sacado de la sala.'));
    al('otra-pestana', () => { f.close(); fuente = null; $('#corte').textContent = 'Has abierto la sala en otra pestaña. Sigue jugando allí.'; $('#corte').hidden = false; });
    al('sin-sala', () => { f.close(); recuperar(); });
    f.onerror = () => {
      if (f !== fuente) return;
      $('#corte').textContent = 'Se ha cortado la conexión. Estoy volviendo a entrar.'; $('#corte').hidden = false;
      if (f.readyState === 2) { f.close(); setTimeout(() => f === fuente && conectar(), 2000); }
    };
  }
  /** El servidor se ha reiniciado y ha olvidado la sala: quien organiza la rehace y el resto vuelve a entrar. */
  async function recuperar() {
    if (!sesion) return;
    if (++volviendo > 40) return alInicio('La sala ya no existe. Pide un código nuevo.');
    $('#corte').textContent = 'Estoy recuperando la sala. No hace falta que hagas nada.'; $('#corte').hidden = false;
    const copia = cofre.leer('copia');
    const mia = sesion;
    if (mia.organiza && copia?.codigo !== mia.codigo) return alInicio('La sala ya no existe. Puedes crear otra.');
    const r = mia.organiza ? await pedir('crear', { nombre: mia.nombre, copia }) : await pedir('entrar', { codigo: mia.codigo, nombre: mia.nombre, token: undefined });
    if (sesion !== mia) return;
    if (r.ok) return guardarSesion(r, mia.organiza);
    if (!S && r.clase === 'sin-sala' && volviendo > 2) return alInicio('Esa sala ya ha terminado. Pide un código nuevo.');
    setTimeout(recuperar, 2000);
  }
  setInterval(async () => { if (sesion && fuente) { const r = await pedir('latido'); if (r.clase === 'sin-sala' && fuente?.readyState === 1 && sesion) { fuente.close(); recuperar(); } } }, 30000);

  // ─── Estado ────────────────────────────────────────────────────────────────
  function recibir(d) {
    const antes = S; S = d;
    if (d.copia) cofre.poner('copia', d.copia);
    const yo = persona(d.yo); const B = document.body;
    B.dataset.fase = d.fase;
    B.classList.toggle('organiza', yo.organiza); B.classList.toggle('juega', yo.participa);
    $('#inicio').hidden = true; $('#sala').hidden = false;
    $('#b-codigo').textContent = d.codigo;
    $('#b-ronda').textContent = d.fase === 'espera' ? '' : d.fase === 'final' ? 'Final' : `Ronda ${d.n} de ${d.config.rondas}`;
    $('#b-yo').textContent = yo.nombre;
    if (d.fase !== 'ronda') B.style.removeProperty('--h');
    const nuevaRonda = d.fase === 'ronda' && (antes?.fase !== 'ronda' || antes.n !== d.n);
    if (antes?.fase !== d.fase) scrollTo(0, 0);
    if (nuevaRonda) {
      recientes = new Set();
      $('#ultima').textContent = ''; $('#palabra').value = '';
      $('#ver-secreta').textContent = 'Ver la palabra';
      verPanel('grupo');
      if (yo.participa && matchMedia('(min-width:900px)').matches) setTimeout(() => $('#palabra').focus(), 50);
    }
    if (d.fase === 'espera') pintarEspera();
    if (d.fase === 'ronda') { ponerFin(d.ronda.resta); pintarRonda(); } else $('#reloj').hidden = true;
    if (d.fase === 'resultado' || d.fase === 'final') pintarResultado();
  }

  function jugada(d) {
    if (S?.fase !== 'ronda') return;
    const i = S.ronda.filas.findIndex((f) => f.id === d.fila.id);
    i < 0 ? S.ronda.filas.push(d.fila) : (S.ronda.filas[i] = d.fila);
    if (d.compartida) {
      const g = S.ronda.grupo; const k = g.findIndex((x) => x.palabra === d.compartida.palabra);
      if (k < 0) {
        g.push(d.compartida); recientes.add(d.compartida.palabra);
        setTimeout(() => recientes.delete(d.compartida.palabra), 2400);
        if ($('#columnas').dataset.panel !== 'grupo') $('[data-panel=grupo][role=tab]').classList.add('nueva');
      } else g[k] = d.compartida;
    }
    if (d.acierta) ponerFin(d.resta);
    pintarRonda();
  }

  // ─── Reloj (con lo que queda, no con la hora de cada aparato) ───────────────
  function ponerFin(resta) { fin = performance.now() + resta; tic(); }
  function tic() {
    if (S?.fase !== 'ronda') return;
    const r = Math.max(0, fin - performance.now());
    const n = $('#reloj'); n.hidden = false; n.textContent = mmss(Math.ceil(r / 1000) * 1000); n.classList.toggle('poco', r < 30500);
  }
  setInterval(tic, 250);

  // ─── Sala de espera ────────────────────────────────────────────────────────
  const enlace = () => `${location.origin}${location.pathname}?sala=${S.codigo}`;
  function pintarEspera() {
    $('#direccion').textContent = location.host; $('#codigo-grande').textContent = S.codigo;
    $('#cuenta').textContent = S.gente.length;
    const organizo = persona(S.yo).organiza;
    $('#gente').replaceChildren(...S.gente.map((g) => {
      const li = el('li', g.conectada ? '' : 'lejos', ini(g), el('span', '', g.nombre), g.organiza ? el('small', '', 'organiza') : null);
      if (organizo && !g.organiza) {
        const b = el('button', '', '×'); b.type = 'button'; b.setAttribute('aria-label', `Sacar a ${g.nombre}`);
        b.onclick = async () => { if (await preguntar(`¿Sacar a ${g.nombre} de la sala?`, 'Sacar')) pedir('mandar', { que: 'echar', id: g.id }); };
        li.append(b);
      }
      return li;
    }));
    const f = $('#ajustes'); const c = S.config;
    if (!f.contains(document.activeElement)) {
      f.rondas.value = c.rondas; f.minutos.value = Math.round(c.segundos / 60); f.max.value = c.max;
      f.pack.value = c.pack; f.compartir.value = c.compartir; f.alAcertar.value = c.alAcertar; f.juega.checked = c.juega; f.pistas.checked = c.pistas;
    }
    $('#ayuda-pack').textContent = { mezcla: 'Cotidianas y de nuestro mundo.', cotidianas: 'Animales, comida, casa… Son las más fáciles.', nuestro: 'Rutina, ruido, calma, murciélago…', variadas: 'Más difíciles: secreto, gravedad, himno…' }[c.pack];
    $('#ayuda-juega').textContent = c.juega ? 'Si compartes pantalla mientras juegas, se verán también tus palabras frías.' : 'Tu pantalla queda de marcador y la puedes compartir en el directo. La palabra secreta solo sale si pulsas el botón.';
  }
  $('#ajustes').addEventListener('submit', (e) => e.preventDefault());
  $('#ajustes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-paso]');
    if (!b) return;
    e.preventDefault();
    const i = b.parentNode.querySelector('input'); i.value = +i.value + +b.dataset.paso;
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  $('#ajustes').addEventListener('change', async () => {
    const f = $('#ajustes');
    for (const i of f.querySelectorAll('[type=number]')) i.value = Math.max(+i.min, Math.min(+i.max, Math.round(+i.value) || +i.min));
    const r = await pedir('mandar', { que: 'configurar', config: { rondas: f.rondas.value, segundos: f.minutos.value * 60, max: f.max.value, pack: f.pack.value, compartir: f.compartir.value, alAcertar: f.alAcertar.value, juega: f.juega.checked, pistas: f.pistas.checked } });
    if (!r.ok) contar(r.error);
  });
  $('#copiar').addEventListener('click', async () => {
    const b = $('#copiar');
    try { await navigator.clipboard.writeText(enlace()); b.textContent = 'Enlace copiado'; setTimeout(() => { b.textContent = 'Copiar enlace'; }, 2000); } catch { contar(enlace()); }
  });

  // ─── Ronda ─────────────────────────────────────────────────────────────────
  function filaPalabra(w, extra) {
    const li = el('li', `${w.nivel}${recientes.has(w.palabra) && extra ? ' recien' : ''}`, el('span', 'p', w.palabra),
      extra ? el('span', 'q', extra) : null,
      el('span', 'n', NIVEL[w.nivel], w.nivel === 'acierto' ? null : el('small', '', `n.º ${num(w.puesto)}`)));
    li.style.setProperty('--w', `${calorDe(w.puesto)}%`);
    return li;
  }
  const orden = (a, b) => (a.orden || 999) - (b.orden || 999) || (a.mejor ?? 1e6) - (b.mejor ?? 1e6);
  function pintarRonda() {
    const R = S.ronda; const yo = persona(S.yo);
    const grupo = [...R.grupo].sort((a, b) => a.puesto - b.puesto);
    $('#grupo').replaceChildren(...grupo.map((w) => filaPalabra(w, w.de.length > 3 ? `${w.de.slice(0, 2).map(nombre).join(', ')} y ${w.de.length - 2} más` : w.de.map(nombre).join(', '))));
    $('#n-grupo').textContent = grupo.length;
    $('#v-grupo').hidden = grupo.length > 0;
    $('#v-grupo').textContent = S.config.compartir === 'nada' ? 'En esta partida las palabras se ven al acabar la ronda.' : `Cuando alguien escriba una palabra ${S.config.compartir === 'templado' ? 'templada, ' : ''}caliente o ardiendo, la veréis aquí.`;
    const mias = [...S.mias].sort((a, b) => a.puesto - b.puesto);
    $('#mias').replaceChildren(...mias.map((w) => filaPalabra(w)));
    $('#n-mias').textContent = mias.length; $('#v-mias').hidden = mias.length > 0;
    const filas = R.filas.filter((f) => persona(f.id)).sort(orden);
    $('#personas').replaceChildren(...filas.map((f) => {
      const p = persona(f.id);
      const d = f.acierto != null ? el('span', 'd acierto', 'adivinada', el('small', '', `en ${mmss(f.acierto)}`))
        : f.mejor == null ? el('span', 'd', el('small', '', 'sin palabras aún'))
          : el('span', `d ${f.nivel}`, NIVEL[f.nivel], el('small', '', f.intentos === 1 ? '1 palabra' : `${f.intentos} palabras`));
      return el('li', `${f.id === S.yo ? 'yo ' : ''}${p.conectada ? '' : 'lejos'}`, ini(p), el('span', 'quien', p.nombre), d);
    }));
    pintarTermo(filas);
    pintarPistas();
    const hecha = mias.some((w) => w.nivel === 'acierto');
    $('#palabra').disabled = hecha; $('#f-palabra .boton').disabled = hecha;
    if (yo.participa) $('#palabra').placeholder = hecha ? 'Ya la tienes' : 'Escribe una palabra';
  }
  const puntos = new Map();
  function pintarTermo(filas) {
    const caja = $('#puntos'); const ancho = caja.clientWidth || 300; const movil = innerWidth < 900;
    const lado = parseFloat(getComputedStyle($('#termo')).getPropertyValue('--lado')); const hueco = lado + 1; const alto = lado + 3; const ocupado = []; const vivos = new Set();
    for (const f of [...filas].filter((x) => x.mejor != null).sort((a, b) => b.calor - a.calor)) {
      const p = persona(f.id); const c = f.acierto != null ? 100 : f.calor; const x = (c / 100) * ancho;
      let piso = ocupado.findIndex((u) => u - x >= hueco);
      if (piso < 0) piso = ocupado.length < (movil ? 3 : 4) ? ocupado.length : ocupado.indexOf(Math.max(...ocupado)); // con mucha gente se solapan
      ocupado[piso] = x; vivos.add(f.id);
      let n = puntos.get(f.id);
      if (!n) { n = ini(p); n.title = p.nombre; puntos.set(f.id, n); }
      if (n.parentNode !== caja) caja.append(n);
      n.classList.toggle('yo', f.id === S.yo);
      n.style.left = `${c}%`; n.style.bottom = `${6 + piso * alto}px`;
    }
    for (const [id, n] of puntos) if (!vivos.has(id)) { n.remove(); puntos.delete(id); }
    const mejor = Math.max(0, ...filas.map((f) => (f.acierto != null ? 100 : f.mejor == null ? 0 : f.calor)));
    $('#mercurio').style.setProperty('--hasta', `${mejor && mejor < 100 ? `calc(${mejor}% + ${lado / 2 - (mejor / 100) * lado}px)` : `${mejor}%`}`);
    document.body.style.setProperty('--h', (mejor / 100).toFixed(2));
    caja.style.setProperty('--pisos', Math.max(1, ocupado.length));
  }
  addEventListener('resize', () => S?.fase === 'ronda' && pintarTermo(S.ronda.filas));
  function pintarPistas() {
    const ul = $('#pistas'); const P = S.ronda.pistas;
    if (ul.children.length > P.length) ul.replaceChildren();
    for (const t of P.slice(ul.children.length)) ul.append(el('li', '', t));
  }
  function verPanel(p) {
    $('#columnas').dataset.panel = p;
    for (const b of document.querySelectorAll('[role=tab]')) { const si = b.dataset.panel === p; b.setAttribute('aria-selected', si); if (si) b.classList.remove('nueva'); }
  }
  document.querySelectorAll('[role=tab]').forEach((b) => b.addEventListener('click', () => verPanel(b.dataset.panel)));

  let enviando = false;
  $('#f-palabra').addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = $('#palabra'); const t = c.value.trim(); const U = $('#ultima');
    if (!t || enviando) return;
    enviando = true;
    const r = await pedir('jugar', { palabra: t });
    enviando = false;
    if (!r.ok) { U.replaceChildren(r.error); c.select(); return; }
    c.value = '';
    const w = r.intento;
    U.className = `ultima solo-juega ${w.nivel}`;
    const nota = r.acierta ? (r.primera ? 'Nadie la había adivinado antes que tú.' : 'La has adivinado.') : r.repetida ? 'Ya la habías probado.' : r.privada ? 'Esta no se enseña al grupo.' : '';
    U.replaceChildren(el('span', 'p', w.palabra), el('span', 'l', r.acierta ? '¡es esa!' : NIVEL[w.nivel]), ...(nota ? [el('small', '', nota)] : []));
    if (!r.repetida && S?.fase === 'ronda') { S.mias.push(w); pintarRonda(); }
    if (!r.acierta) c.focus();
  });

  // ─── Resultado ─────────────────────────────────────────────────────────────
  function pintarResultado() {
    const F = S.ronda.final; const final = S.fase === 'final';
    $('#secreta').textContent = F.secreta;
    $('#cerca').replaceChildren(...F.cerca.map((w) => el('li', '', w)));
    const A = F.por.filter((p) => p.acierto != null);
    $('#quien-acierta').textContent = !A.length ? 'Esta vez no la ha adivinado nadie.' : `${nombre(A[0].id) === 'tú' ? 'La has adivinado tú' : `La ha adivinado ${nombre(A[0].id)}`} en ${mmss(A[0].acierto)}${A.length > 1 ? `, y después ${A.length === 2 ? nombre(A[1].id) : `${A.length - 1} personas más`}` : ''}.`;
    $('#t-marcador').textContent = final ? 'Marcador final' : 'Marcador';
    const M = S.gente.filter((g) => g.participa).sort((a, b) => b.puntos - a.puntos || b.ganadas - a.ganadas);
    const podio = final && M.length >= 3 && M[0].puntos > 0;
    $('#podio').hidden = !podio;
    $('#podio').replaceChildren(...(podio ? M.slice(0, 3).map((g) => el('li', '', ini(g), el('span', 'quien', g.nombre), el('div', 'base', num(g.puntos), g.ganadas ? el('small', '', g.ganadas === 1 ? '1 ronda ganada' : `${g.ganadas} ganadas`) : null))) : []));
    $('#marcador').replaceChildren(...M.map((g, i) => {
      const gana = F.por.find((p) => p.id === g.id)?.ganados;
      const pos = i && M[i - 1].puntos === g.puntos ? '' : i + 1;
      return el('li', `${g.id === S.yo ? 'yo ' : ''}${g.conectada ? '' : 'lejos'}`, el('span', 'pos', String(pos)), ini(g), el('span', 'quien', g.nombre), el('span', 'pts', gana ? el('small', '', `+${gana}`) : null, num(g.puntos)));
    }));
    $('#probadas').replaceChildren(...F.por.map((p) => {
      const g = persona(p.id);
      if (!g) return null;
      const d = el('details', '', el('summary', '', ini(g), el('span', 'quien', g.nombre), el('small', '', `${p.total === 1 ? '1 palabra' : `${p.total} palabras`}${p.acierto != null ? ', adivinada' : ''}`)),
        el('ul', '', ...p.palabras.map((w) => el('li', w.nivel, w.palabra, el('small', '', num(w.puesto))))));
      if (g.id === S.yo) d.open = true;
      return d;
    }).filter(Boolean));
    $('#siguiente').hidden = final; $('#otra').hidden = !final;
    $('#espera-sig').textContent = final ? 'Gracias por jugar. Si hay otra partida, empieza aquí mismo.' : 'La siguiente ronda la empieza quien organiza.';
  }

  // ─── Mandos ────────────────────────────────────────────────────────────────
  document.querySelectorAll('[data-mandar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true; const r = await pedir('mandar', { que: b.dataset.mandar }); b.disabled = false;
    if (!r.ok) contar(r.error);
  }));
  $('#terminar').addEventListener('click', async () => { if (await preguntar('¿Terminar la ronda y enseñar la palabra?', 'Terminar')) pedir('mandar', { que: 'terminar' }); });
  $('#ver-secreta').addEventListener('click', async () => {
    const b = $('#ver-secreta');
    if (b.textContent !== 'Ver la palabra') { b.textContent = 'Ver la palabra'; return; }
    const r = await pedir('mandar', { que: 'secreta' }); b.textContent = r.ok ? `Es «${r.secreta}» · Ocultar` : 'Ver la palabra';
  });
  $('#salir').addEventListener('click', async () => {
    const organiza = persona(S.yo)?.organiza;
    if (!await preguntar(organiza ? '¿Salir? La sala se queda sin nadie que la organice.' : '¿Salir de la sala?', 'Salir')) return;
    await pedir('salir'); alInicio(); history.replaceState(null, '', location.pathname);
  });

  // ─── Arranque ──────────────────────────────────────────────────────────────
  const pedida = new URLSearchParams(location.search).get('sala');
  const previa = cofre.leer('sesion');
  if (previa?.nombre) $('#apodo').value = previa.nombre;
  if (pedida && previa?.codigo === pedida) { sesion = previa; conectar(); } else if (pedida) { $('#codigo').value = pedida; $('#f-crear').hidden = true; $('#apodo').focus(); }
})();
