/**
 * Motor de cercanía de «Frío o caliente».
 *
 * El orden de cada palabra secreta ya viene calculado en datos/puestos.bin.gz:
 * una fila por secreta con el puesto de cada palabra del vocabulario. Sale de
 * mezclar cómo se usan las palabras en textos reales, un diccionario de
 * relaciones y una lista de asociaciones escrita a mano (ver herramientas/).
 * Así el servidor solo consulta y no calcula nada durante la partida.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

const leer = (f) => fs.readFileSync(new URL(`./datos/${f}`, import.meta.url));
const { secretas, vetadas, sinPuesto, tildes, formas } = JSON.parse(leer('palabras.json'));

/** Minúsculas y sin tildes. La ñ se conserva. */
export function normalizar(t) {
  return String(t ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC').replace(/[^a-zñ]/g, '');
}

// ─── Puestos ─────────────────────────────────────────────────────────────────
const bruto = zlib.gunzipSync(leer('puestos.bin.gz'));
const fin = bruto.indexOf(10);
const cab = JSON.parse(bruto.subarray(0, fin).toString('utf8'));
export const PALABRAS = cab.palabras;
/** Palabras que ocupan puesto: el número más alto que puede salir. */
export const TOTAL = cab.puestos;
const N = PALABRAS.length;
const indice = new Map(PALABRAS.map((p, i) => [p, i]));
const fila = new Map(cab.secretas.map((p, i) => [p, i]));
const inicio = bruto.length - cab.secretas.length * N * 2;
// Nombres propios, conjugaciones y palabras rarísimas: se pueden escribir, pero
// no ocupan puesto ni salen en las listas, para no alejar a las normales.
const limpia = new Uint8Array(N).fill(1);
for (const p of sinPuesto) limpia[indice.get(p)] = 0;

/** 1 es la secreta, 2 la más cercana, y así hasta TOTAL. */
export const puestoDe = (secreta, palabra) => bruto.readUInt16LE(inicio + (fila.get(secreta) * N + indice.get(palabra)) * 2);

const ordenes = new Map();
function ordenar(secreta) {
  if (!ordenes.has(secreta)) {
    const o = [];
    for (let i = 0; i < N; i++) if (limpia[i]) o[puestoDe(secreta, PALABRAS[i]) - 1] = PALABRAS[i];
    if (ordenes.size > 20) ordenes.delete(ordenes.keys().next().value);
    ordenes.set(secreta, o);
  }
  return ordenes.get(secreta);
}
/** Las n más cercanas, sin contar la secreta ni las `desde - 1` primeras. */
export const vecinas = (secreta, n, desde = 1) => ordenar(secreta).slice(desde, desde + n);

// ─── Niveles ─────────────────────────────────────────────────────────────────
export const LIMITE = { ardiendo: 25, caliente: 150, templado: 1000 };
export function nivel(puesto) {
  if (puesto === 1) return 'acierto';
  if (puesto <= LIMITE.ardiendo) return 'ardiendo';
  if (puesto <= LIMITE.caliente) return 'caliente';
  if (puesto <= LIMITE.templado) return 'templado';
  return 'frio';
}
/** De 0 a 100 en escala logarítmica, para la barra de cada palabra. */
export const calor = (puesto) => Math.round((1 - Math.log(puesto) / Math.log(TOTAL)) * 1000) / 10;

// ─── Lo que escribe cada persona ─────────────────────────────────────────────
const deForma = new Map();
for (const [p, fs_] of Object.entries(formas)) for (const f of fs_.split(' ')) deForma.set(f, p);

/** Devuelve la palabra del vocabulario, tolerando plural, género, conjugación y diminutivo, o null. */
export function resolver(texto) {
  const b = normalizar(texto);
  if (b.length < 2) return null;
  if (indice.has(b)) return b;
  if (deForma.has(b)) return deForma.get(b);
  const raices = [b];
  if (b.endsWith('ces')) raices.push(`${b.slice(0, -3)}z`);
  if (b.endsWith('es')) raices.push(b.slice(0, -2));
  if (b.endsWith('s')) raices.push(b.slice(0, -1));
  const pruebas = [...raices, `${b}s`, `${b}es`];
  for (const f of raices) {
    if (/a$/.test(f)) pruebas.push(`${f.slice(0, -1)}o`);
    if (/o$/.test(f)) pruebas.push(`${f.slice(0, -1)}a`);
    if (/it[oa]$/.test(f)) pruebas.push(f.slice(0, -3) + f.slice(-1), f.slice(0, -3));
  }
  return pruebas.find((p) => p.length > 1 && indice.has(p)) ?? null;
}

/** La palabra bien escrita, con su tilde. */
export const bonita = (p) => tildes[p] ?? p;
const veto = new Set(vetadas);
/** Palabrotas e insultos: se pueden probar, pero nunca se enseñan al resto. */
export const esPublica = (p) => !veto.has(p);

// ─── Palabras secretas ───────────────────────────────────────────────────────
export const PACKS = Object.keys(secretas);
export function elegirSecreta(pack, usadas) {
  const todas = pack === 'mezcla' ? [...secretas.cotidianas, ...secretas.nuestro] : secretas[pack] ?? secretas.cotidianas;
  const libres = todas.filter((p) => !usadas.has(p));
  const de = libres.length ? libres : todas;
  return de[Math.floor(Math.random() * de.length)];
}
export const SECRETAS = secretas;
