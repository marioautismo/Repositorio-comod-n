/** Reglas de la partida. No sabe nada de la red: servidor.js la conecta con cada navegador. */
import { randomUUID } from 'node:crypto';
import { bonita, calor, elegirSecreta, esPublica, nivel, normalizar, PACKS, puestoDe, resolver, vecinas } from './motor.js';

const COLORES = ['#8FD3F4', '#FFC46B', '#F7A1B5', '#9FE0B8', '#C9B6F2', '#FF9F7A', '#7FD9D4', '#F3E08A', '#A9BEF5', '#E8B58C', '#D6EBA0', '#E3A6DE'];
const ORDEN_NIVEL = ['frio', 'templado', 'caliente', 'ardiendo'];
const entre = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d);
const fallo = (error, clase) => ({ ok: false, error, clase });

export class Sala {
  constructor(codigo, config = {}) {
    this.codigo = codigo;
    this.config = { rondas: 5, segundos: 240, pack: 'mezcla', max: 50, juega: true, pistas: true, compartir: 'caliente', alAcertar: 'minuto' };
    this.configurar(config);
    this.gente = new Map(); // token → persona
    this.fase = 'espera'; // espera | ronda | resultado | final
    this.n = 0;
    this.ronda = null;
    this.usadas = new Set();
    this.recuerdo = null; // puntos de una sala recuperada tras un reinicio
    this.siguienteId = 1;
    this.movimiento = Date.now();
  }

  configurar(c = {}) {
    const k = this.config;
    if (c.rondas !== undefined) k.rondas = entre(c.rondas, 1, 20, k.rondas);
    if (c.segundos !== undefined) k.segundos = entre(c.segundos, 60, 900, k.segundos);
    if (c.max !== undefined) k.max = entre(c.max, 2, 100, k.max);
    if ([...PACKS, 'mezcla'].includes(c.pack)) k.pack = c.pack;
    if (['caliente', 'templado', 'nada'].includes(c.compartir)) k.compartir = c.compartir;
    if (['minuto', 'seguir', 'fin'].includes(c.alAcertar)) k.alAcertar = c.alAcertar;
    if (c.juega !== undefined) k.juega = Boolean(c.juega);
    if (c.pistas !== undefined) k.pistas = Boolean(c.pistas);
  }

  get todas() { return [...this.gente.values()]; }
  participa(p) { return !p.organiza || this.config.juega; }
  get jugando() { return this.todas.filter((p) => this.participa(p)); }

  entrar({ nombre, token, organiza = false }) {
    const ya = token && this.gente.get(token);
    if (ya) return ya.fuera ? fallo('Ya no puedes entrar en esta sala.', 'fuera') : { ok: true, persona: ya, nueva: false };
    const limpio = String(nombre ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18);
    if (limpio.length < 2) return fallo('Escribe un apodo de al menos 2 letras.');
    if (!limpio.split(' ').concat(limpio).every((t) => esPublica(normalizar(t)))) return fallo('Prueba con otro apodo.');
    if (!organiza && this.todas.filter((p) => !p.organiza && !p.fuera).length >= this.config.max) return fallo('La sala está llena.');
    const clave = limpio.toLocaleLowerCase('es');
    const igual = this.todas.find((p) => !p.fuera && p.nombre.toLocaleLowerCase('es') === clave);
    if (igual) return fallo('Ese apodo ya está en la sala. Prueba con otro.');
    const r = this.recuerdo?.get(clave);
    const id = this.siguienteId++;
    const persona = { token: randomUUID(), id, nombre: limpio, color: COLORES[(id - 1) % COLORES.length], organiza, conectada: true, fuera: false, puntos: r?.[0] ?? 0, ganadas: r?.[1] ?? 0 };
    this.gente.set(persona.token, persona);
    this.movimiento = Date.now();
    return { ok: true, persona, nueva: true };
  }

  echar(id) {
    const p = this.todas.find((x) => x.id === id && !x.organiza);
    if (!p) return null;
    p.fuera = true; p.conectada = false;
    return p;
  }

  ficha(token) { // lo que lleva hecho cada persona en la ronda
    const r = this.ronda;
    if (!r.fichas.has(token)) r.fichas.set(token, { palabras: new Map(), mejor: null, acierto: null, puesto: 0 });
    return r.fichas.get(token);
  }

  empezar(ahora = Date.now()) {
    if (this.fase === 'ronda') return fallo('Ya hay una ronda en marcha.');
    if (this.fase === 'final') return fallo('La partida ha terminado.');
    const secreta = elegirSecreta(this.config.pack, this.usadas);
    this.usadas.add(secreta);
    this.n += 1;
    this.fase = 'ronda';
    this.ronda = { n: this.n, secreta, inicio: ahora, acaba: ahora + this.config.segundos * 1000, fichas: new Map(), grupo: new Map(), aciertos: [], pistas: [] };
    puestoDe(secreta, secreta); // deja el orden calculado antes del primer intento
    this.movimiento = ahora;
    return { ok: true };
  }

  probar(token, texto, ahora = Date.now()) {
    const p = this.gente.get(token); const r = this.ronda;
    if (!p || p.fuera) return fallo('No estás en la sala.');
    if (this.fase !== 'ronda' || ahora > r.acaba) return fallo('Ahora mismo no hay ronda.');
    if (!this.participa(p)) return fallo('En esta sala quien organiza no juega.');
    const f = this.ficha(token);
    if (f.acierto) return fallo('Ya la has adivinado.');
    const palabra = resolver(texto);
    if (!palabra) return fallo('No conozco esa palabra. Prueba en singular o con un verbo en infinitivo.');
    const puesto = puestoDe(r.secreta, palabra);
    // Una palabra «rara» pegada a la secreta puede empatar con ella: solo acierta la secreta.
    const acierta = palabra === r.secreta;
    const real = acierta ? 1 : Math.max(2, puesto);
    const intento = { palabra: bonita(palabra), puesto: real, nivel: nivel(real), calor: acierta ? 100 : calor(real) };
    if (f.palabras.has(palabra)) return { ok: true, repetida: true, intento };
    f.palabras.set(palabra, intento);
    if (f.mejor === null || real < f.mejor) f.mejor = real;
    this.movimiento = ahora;

    let primera = false;
    if (acierta) {
      f.acierto = ahora - r.inicio;
      r.aciertos.push(token);
      f.puesto = r.aciertos.length;
      primera = f.puesto === 1;
      f.ganados = Math.max(200, Math.round(1000 * 0.8 ** (f.puesto - 1)));
      p.puntos += f.ganados;
      if (primera) p.ganadas += 1;
      if (primera && this.config.alAcertar === 'minuto') r.acaba = Math.min(r.acaba, ahora + 60000);
    }

    // Lo importante de esta versión: las palabras que se acercan las ve todo el grupo.
    let compartida = null;
    const umbral = this.config.compartir;
    if (!acierta && umbral !== 'nada' && esPublica(palabra) && ORDEN_NIVEL.indexOf(intento.nivel) >= ORDEN_NIVEL.indexOf(umbral)) {
      const g = r.grupo.get(palabra) ?? { ...intento, de: [] };
      g.de.push(p.id);
      r.grupo.set(palabra, g);
      compartida = { palabra: g.palabra, puesto: g.puesto, nivel: g.nivel, de: g.de };
    }
    return { ok: true, intento, acierta, primera, compartida, fila: this.fila(p), privada: !esPublica(palabra) };
  }

  get todasHanAcertado() {
    const c = this.jugando.filter((p) => p.conectada && !p.fuera);
    return c.length > 0 && c.every((p) => this.ronda.fichas.get(p.token)?.acierto);
  }

  pista() {
    const r = this.ronda;
    if (this.fase !== 'ronda') return null;
    const s = r.secreta; const b = bonita(s); const n = r.pistas.length;
    const cerca = () => vecinas(s, 14, 6).find((w) => !r.grupo.has(w) && !w.includes(s.slice(0, 4))) ?? vecinas(s, 1, 9)[0];
    const t = [
      () => `Tiene ${b.length} letras`,
      () => `Una palabra cercana es «${bonita(cerca())}»`,
      () => `Empieza por «${b[0].toUpperCase()}»`,
      () => `Otra palabra cercana es «${bonita(vecinas(s, 6, 1).find((w) => !r.grupo.has(w) && !r.pistas.some((x) => x.includes(`«${bonita(w)}»`)) && !w.includes(s.slice(0, 4))) ?? vecinas(s, 1, 2)[0])}»`,
      () => `Termina en «${b.slice(-2)}»`,
      () => `Se escribe así: ${[...b].map((c, i) => (i % 2 ? '_' : c)).join(' ')}`,
    ][n];
    if (!t) return null;
    r.pistas.push(t());
    return r.pistas.at(-1);
  }

  cerrar() {
    if (this.fase !== 'ronda') return false;
    for (const [token, f] of this.ronda.fichas) {
      const p = this.gente.get(token);
      if (!p || f.acierto || f.mejor === null) continue;
      f.ganados = Math.max(1, Math.round(calor(f.mejor) * 2));
      p.puntos += f.ganados;
    }
    this.fase = this.n >= this.config.rondas ? 'final' : 'resultado';
    return true;
  }

  otraPartida() {
    this.fase = 'espera'; this.n = 0; this.ronda = null; this.recuerdo = null;
    for (const p of this.gente.values()) { p.puntos = 0; p.ganadas = 0; }
  }

  // ── Lo que ve cada navegador ───────────────────────────────────────────────
  fila(p) {
    const f = this.ronda?.fichas.get(p.token);
    return { id: p.id, mejor: f?.mejor ?? null, nivel: f?.mejor ? nivel(f.mejor) : null, calor: f?.mejor ? calor(f.mejor) : 0, intentos: f?.palabras.size ?? 0, acierto: f?.acierto ?? null, orden: f?.puesto ?? 0 };
  }

  comun(ahora = Date.now()) {
    const r = this.ronda; const visibles = this.todas.filter((p) => !p.fuera);
    const abierta = this.fase === 'ronda';
    return {
      codigo: this.codigo, fase: this.fase, config: this.config, n: this.n,
      gente: visibles.map((p) => ({ id: p.id, nombre: p.nombre, color: p.color, organiza: p.organiza, participa: this.participa(p), conectada: p.conectada, puntos: p.puntos, ganadas: p.ganadas })),
      ronda: r && {
        n: r.n, resta: abierta ? Math.max(0, r.acaba - ahora) : 0, pistas: r.pistas,
        filas: visibles.filter((p) => this.participa(p)).map((p) => this.fila(p)),
        grupo: [...r.grupo.values()].map(({ palabra, puesto, nivel: n, de }) => ({ palabra, puesto, nivel: n, de })),
        final: abierta ? null : this.resumen(),
      },
    };
  }

  resumen() {
    const r = this.ronda;
    return {
      secreta: bonita(r.secreta),
      cerca: vecinas(r.secreta, 8).map(bonita),
      por: [...r.fichas].map(([token, f]) => {
        const p = this.gente.get(token);
        if (!p || p.fuera || !f.palabras.size) return null;
        const pub = [...f.palabras].filter(([w]) => esPublica(w)).map(([, i]) => i).sort((a, b) => a.puesto - b.puesto);
        const muestra = pub.length > 13 ? [...pub.slice(0, 12), pub.at(-1)] : pub;
        return { id: p.id, acierto: f.acierto, orden: f.puesto, total: f.palabras.size, ganados: f.ganados ?? 0, mejor: f.mejor, palabras: muestra.map(({ palabra, puesto, nivel: n }) => ({ palabra, puesto, nivel: n })) };
      }).filter(Boolean).sort((a, b) => (a.orden || 999) - (b.orden || 999) || a.mejor - b.mejor),
    };
  }

  mias(token) { return [...(this.ronda?.fichas.get(token)?.palabras.values() ?? [])]; }

  /** Copia mínima que guarda el navegador de quien organiza, por si el servidor se reinicia. */
  copia() {
    const usadas = [...this.usadas];
    if (this.fase === 'ronda') usadas.pop(); // la palabra en juego no se cuenta a nadie
    return { codigo: this.codigo, config: this.config, n: this.fase === 'ronda' ? this.n - 1 : this.n, usadas, puntos: this.todas.filter((p) => !p.fuera).map((p) => [p.nombre, p.puntos, p.ganadas]) };
  }

  static revivir(c) {
    const s = new Sala(String(c.codigo), c.config);
    s.n = entre(c.n, 0, s.config.rondas - 1, 0);
    s.usadas = new Set((Array.isArray(c.usadas) ? c.usadas : []).slice(0, 60).map(String));
    s.recuerdo = new Map((Array.isArray(c.puntos) ? c.puntos : []).slice(0, 120).map(([n, a, b]) => [String(n).toLocaleLowerCase('es'), [entre(a, 0, 99999, 0), entre(b, 0, 99, 0)]]));
    return s;
  }
}
