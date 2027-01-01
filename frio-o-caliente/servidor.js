/**
 * Servidor de «Frío o caliente». Node sin dependencias.
 * Del servidor al navegador: Server-Sent Events (/api/vivo). Al revés: POST con JSON.
 */
import http from 'node:http';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { Sala } from './sala.js';
import { TOTAL } from './motor.js';

const PUERTO = process.env.PORT || 3000;
const MAX_SALAS = 60;
const salas = new Map();
const arranque = Date.now();

// ─── Ficheros ────────────────────────────────────────────────────────────────
const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', woff2: 'font/woff2' };
const ficheros = new Map();
for (const f of fs.readdirSync(new URL('./publico/', import.meta.url))) {
  const cuerpo = fs.readFileSync(new URL(`./publico/${f}`, import.meta.url));
  ficheros.set(`/${f}`, { cuerpo, gz: f.endsWith('.woff2') ? null : zlib.gzipSync(cuerpo), tipo: TIPOS[f.split('.').pop()] ?? 'application/octet-stream', etag: `"${createHash('sha1').update(cuerpo).digest('base64url')}"` });
}
ficheros.set('/', ficheros.get('/index.html'));
const SEGURIDAD = {
  'content-security-policy': "default-src 'self'; font-src 'self' data:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
};

// ─── Hablar con los navegadores ──────────────────────────────────────────────
const conexiones = new Map(); // token → res
const escribir = (res, tipo, dato) => res.write(`event: ${tipo}\ndata: ${JSON.stringify(dato)}\n\n`);
function difundir(sala, tipo, dato) {
  const t = `event: ${tipo}\ndata: ${JSON.stringify(dato)}\n\n`;
  for (const token of sala.gente.keys()) conexiones.get(token)?.write(t);
}
const personal = (sala, p) => ({ yo: p.id, mias: sala.mias(p.token), copia: p.organiza ? sala.copia() : undefined });
function estado(sala) {
  clearTimeout(sala.pendiente); sala.pendiente = null;
  const comun = JSON.stringify(sala.comun()).slice(0, -1);
  for (const p of sala.gente.values()) {
    const res = conexiones.get(p.token);
    if (res) res.write(`event: estado\ndata: ${comun},${JSON.stringify(personal(sala, p)).slice(1)}\n\n`);
  }
}
/** Junta varias entradas y salidas seguidas en un solo envío. */
const estadoPronto = (sala) => { sala.pendiente ??= setTimeout(() => estado(sala), 250); };

// ─── Relojes ─────────────────────────────────────────────────────────────────
function terminar(sala) {
  clearTimeout(sala.reloj); (sala.avisos ?? []).forEach(clearTimeout); sala.avisos = [];
  if (sala.cerrar()) estado(sala);
}
function ponerReloj(sala) { clearTimeout(sala.reloj); sala.reloj = setTimeout(() => terminar(sala), Math.max(0, sala.ronda.acaba - Date.now())); }
function darPista(sala) {
  const texto = sala.pista();
  if (texto) difundir(sala, 'pista', { pistas: sala.ronda.pistas });
  return texto;
}

// ─── Acciones ────────────────────────────────────────────────────────────────
const no = (error, clase) => ({ ok: false, error, clase });
const alta = (sala, r) => (r.ok ? { ok: true, codigo: sala.codigo, token: r.persona.token, nombre: r.persona.nombre } : r);
function buscar({ codigo, token }) {
  const sala = salas.get(String(codigo ?? ''));
  if (!sala) return {};
  const p = sala.gente.get(String(token ?? ''));
  return { sala, p: p && !p.fuera ? p : null };
}

const ACCIONES = {
  crear({ nombre, config, copia }) {
    if (salas.size >= MAX_SALAS) return no('Ahora mismo hay demasiadas salas abiertas. Prueba en un rato.');
    let sala;
    if (copia) {
      if (!/^\d{4}$/.test(copia.codigo ?? '') || salas.has(copia.codigo)) return no('La sala ya existe.', 'existe');
      sala = Sala.revivir(copia);
    } else {
      let c; do c = String(Math.floor(1000 + Math.random() * 9000)); while (salas.has(c));
      sala = new Sala(c, config);
    }
    const r = sala.entrar({ nombre, organiza: true });
    if (r.ok) salas.set(sala.codigo, sala);
    return alta(sala, r);
  },
  entrar({ codigo, nombre, token }) {
    const sala = salas.get(String(codigo ?? '').replace(/\D/g, ''));
    if (!sala) return no('No hay ninguna sala con ese código.', 'sin-sala');
    const r = sala.entrar({ nombre, token: token && String(token) });
    if (r.ok && r.nueva) estadoPronto(sala);
    return alta(sala, r);
  },
  jugar(d) {
    const { sala, p } = buscar(d);
    if (!p) return no('No estás en la sala.', sala ? 'fuera' : 'sin-sala');
    const ahora = Date.now();
    if (ahora - (p.ultimo ?? 0) < 200) return no('Espera un momento entre palabra y palabra.');
    p.ultimo = ahora;
    const r = sala.probar(p.token, String(d.palabra ?? '').slice(0, 40), ahora);
    if (!r.ok || r.repetida) return r;
    difundir(sala, 'jugada', { fila: r.fila, compartida: r.compartida, acierta: r.acierta, primera: r.primera, resta: sala.ronda.acaba - ahora });
    if (r.acierta) {
      if (sala.config.alAcertar === 'fin' || sala.todasHanAcertado) setTimeout(() => terminar(sala), 900);
      else ponerReloj(sala);
    }
    return { ok: true, intento: r.intento, acierta: r.acierta, primera: r.primera, privada: r.privada };
  },
  latido(d) { const { p } = buscar(d); return p ? { ok: true } : no('', 'sin-sala'); },
  salir(d) {
    const { sala, p } = buscar(d);
    if (!p) return { ok: true };
    conexiones.get(p.token)?.end();
    conexiones.delete(p.token);
    if (!p.organiza && sala.fase === 'espera') sala.gente.delete(p.token); else p.conectada = false;
    estadoPronto(sala);
    return { ok: true };
  },
  mandar(d) {
    const { sala, p } = buscar(d);
    if (!p?.organiza) return no('Esto solo lo puede hacer quien organiza.', sala ? undefined : 'sin-sala');
    switch (d.que) {
      case 'configurar':
        if (sala.fase === 'ronda') return no('Los ajustes se cambian entre ronda y ronda.');
        sala.configurar(d.config); estadoPronto(sala); return { ok: true };
      case 'empezar': {
        if (!sala.jugando.some((x) => !x.fuera)) return no('Todavía no hay nadie para jugar.');
        const r = sala.empezar();
        if (!r.ok) return r;
        ponerReloj(sala);
        if (sala.config.pistas) sala.avisos = [0.35, 0.6, 0.8].map((f) => setTimeout(() => darPista(sala), sala.config.segundos * 1000 * f));
        estado(sala); return r;
      }
      case 'pista': return darPista(sala) ? { ok: true } : no('No quedan más pistas.');
      case 'minuto':
        if (sala.fase !== 'ronda') return no('No hay ronda en marcha.');
        sala.ronda.acaba += 60000; ponerReloj(sala);
        difundir(sala, 'reloj', { resta: sala.ronda.acaba - Date.now() }); return { ok: true };
      case 'terminar': terminar(sala); return { ok: true };
      case 'otra': clearTimeout(sala.reloj); sala.otraPartida(); estado(sala); return { ok: true };
      case 'secreta':
        if (sala.config.juega || sala.fase !== 'ronda') return no('Si juegas, tampoco puedes ver la palabra.');
        return { ok: true, secreta: sala.resumen().secreta };
      case 'echar': {
        const q = sala.echar(Number(d.id));
        if (!q) return no('Esa persona ya no está.');
        const res = conexiones.get(q.token);
        if (res) { escribir(res, 'fuera', {}); res.end(); conexiones.delete(q.token); }
        estado(sala); return { ok: true };
      }
      default: return no('Acción desconocida.');
    }
  },
};

function vivo(req, res, q) {
  const { sala, p } = buscar({ codigo: q.get('codigo'), token: q.get('token') });
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', connection: 'keep-alive' });
  if (!p) { escribir(res, sala ? 'fuera' : 'sin-sala', {}); return res.end(); }
  const otra = conexiones.get(p.token);
  if (otra) { escribir(otra, 'otra-pestana', {}); otra.end(); }
  conexiones.set(p.token, res);
  clearTimeout(p.adios);
  const volvia = p.conectada;
  p.conectada = true;
  res.on('error', () => {});
  res.write(`retry: 1500\nevent: estado\ndata: ${JSON.stringify({ ...sala.comun(), ...personal(sala, p) })}\n\n`);
  if (!volvia) estadoPronto(sala);
  const pulso = setInterval(() => res.write(': sigo aquí\n\n'), 15000);
  res.on('close', () => {
    clearInterval(pulso);
    if (conexiones.get(p.token) !== res) return;
    conexiones.delete(p.token);
    // Margen para quien cambia de app o pierde la cobertura un momento.
    p.adios = setTimeout(() => {
      p.conectada = false;
      estadoPronto(sala);
      if (sala.fase === 'espera' && !p.organiza) p.adios = setTimeout(() => { if (!p.conectada && sala.fase === 'espera') { sala.gente.delete(p.token); estadoPronto(sala); } }, 60000);
      if (sala.fase === 'ronda' && sala.ronda.aciertos.length && sala.todasHanAcertado) terminar(sala);
    }, 8000);
  });
}

// ─── HTTP ────────────────────────────────────────────────────────────────────
const creadas = new Map(); // freno: salas creadas por dirección y minuto
async function leerJson(req) {
  let t = '';
  for await (const c of req) { t += c; if (t.length > 20000) throw new Error('grande'); }
  const d = JSON.parse(t || '{}');
  if (!d || typeof d !== 'object') throw new Error('raro');
  return d;
}

export const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (codigo, d) => { res.writeHead(codigo, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEGURIDAD }); res.end(JSON.stringify(d)); };
  try {
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (url.pathname === '/api/salud') return json(200, { ok: true, salas: salas.size, palabras: TOTAL, segundos: Math.round((Date.now() - arranque) / 1000) });
      if (url.pathname === '/api/vivo') return vivo(req, res, url.searchParams);
      const f = ficheros.get(url.pathname);
      if (!f) return json(404, no('No existe.'));
      if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, { etag: f.etag }); return res.end(); }
      const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
      res.writeHead(200, { 'content-type': f.tipo, 'cache-control': f.gz ? 'no-cache' : 'public, max-age=604800', etag: f.etag, vary: 'accept-encoding', ...(gz && { 'content-encoding': 'gzip' }), ...SEGURIDAD });
      return res.end(req.method === 'HEAD' ? undefined : gz ? f.gz : f.cuerpo);
    }
    const accion = url.pathname.replace('/api/', '');
    if (req.method !== 'POST' || !Object.hasOwn(ACCIONES, accion)) return json(404, no('No existe.'));
    if (accion === 'crear') {
      const quien = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0];
      const k = `${quien}|${Math.floor(Date.now() / 60000)}`;
      creadas.set(k, (creadas.get(k) ?? 0) + 1);
      if (creadas.get(k) > 12) return json(200, no('Has creado muchas salas seguidas. Espera un minuto.'));
    }
    return json(200, ACCIONES[accion](await leerJson(req)));
  } catch (e) {
    if (!res.headersSent) json(400, no('No he entendido la petición.'));
    if (!['grande', 'raro'].includes(e.message) && !(e instanceof SyntaxError)) console.error(e);
  }
});

setInterval(() => {
  creadas.clear();
  for (const [c, s] of salas) {
    const quieta = Date.now() - s.movimiento; const sola = s.todas.every((p) => !p.conectada);
    if (quieta > 3 * 3600e3 || (sola && quieta > 20 * 60e3)) { clearTimeout(s.reloj); salas.delete(c); }
  }
}, 5 * 60e3).unref();

servidor.listen(PUERTO, () => console.log(`Frío o caliente en http://localhost:${PUERTO} con ${TOTAL} palabras`));
