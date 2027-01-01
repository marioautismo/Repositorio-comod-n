/**
 * Motor de cercanía de «Frío o caliente».
 *
 * Para cada palabra secreta ordena todo el vocabulario de más a menos parecido
 * en significado. Mezcla dos fuentes: los campos semánticos de datos/campos.json
 * y los vectores de ConceptNet Numberbatch de datos/vectores.bin.
 */
import fs from 'node:fs';

const leer = (f) => fs.readFileSync(new URL(`./datos/${f}`, import.meta.url));
const { campos, propias } = JSON.parse(leer('campos.json'));
const { tildes, secretas, vetadas, raras } = JSON.parse(leer('palabras.json'));

/** Minúsculas y sin tildes. La ñ se conserva. */
export function normalizar(t) {
  return String(t ?? '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC').replace(/[^a-zñ]/g, '');
}

// ─── Vectores ────────────────────────────────────────────────────────────────
const bruto = leer('vectores.bin');
const fin = bruto.indexOf(10);
const cab = JSON.parse(bruto.subarray(0, fin).toString('utf8'));
const DIM = cab.dims;
const enFichero = new Map(cab.palabras.map((p, i) => [p, i]));

// ─── Vocabulario ─────────────────────────────────────────────────────────────
const conCampos = new Map(); // palabra → Map(campo → peso)
const anota = (p, c) => { if (!conCampos.has(p)) conCampos.set(p, new Map()); conCampos.get(p).set(c, 1); };
const nombresDeCampo = new Set();
for (const [cs, ps] of campos) {
  for (const c of cs.split(' ')) nombresDeCampo.add(c);
  for (const p of ps.split(' ')) for (const c of cs.split(' ')) anota(p, c);
}
for (const p of [...conCampos.keys()]) if (nombresDeCampo.has(p)) anota(p, p);

export const PALABRAS = [...new Set([...cab.palabras, ...conCampos.keys(), ...Object.keys(propias)])].sort();
export const TOTAL = PALABRAS.length;
const indice = new Map(PALABRAS.map((p, i) => [p, i]));
// Conjugaciones, nombres propios y extranjerismos: se pueden escribir, pero no
// ocupan puesto ni salen en las listas, para que no alejen a las palabras normales.
const limpia = new Uint8Array(TOTAL).fill(1);
for (const p of raras) if (indice.has(p)) limpia[indice.get(p)] = 0;
for (const p of vetadas) if (indice.has(p)) limpia[indice.get(p)] = 0;
const LIMPIAS = limpia.reduce((a, b) => a + b, 0);

// Matriz de vectores con norma 1. Las palabras del club («hiperfoco»,
// «masking»…) no están en Numberbatch: su vector es la media de las palabras
// que las explican, que se eligen a mano en datos/campos.json.
const M = new Float32Array(TOTAL * DIM);
const tieneVector = new Uint8Array(TOTAL);
function pon(i, v) {
  let n = 0;
  for (let d = 0; d < DIM; d++) n += v[d] * v[d];
  if (!n) return;
  n = Math.sqrt(n);
  for (let d = 0; d < DIM; d++) M[i * DIM + d] = v[d] / n;
  tieneVector[i] = 1;
}
for (const [p, j] of enFichero) pon(indice.get(p), new Int8Array(bruto.buffer, bruto.byteOffset + fin + 1 + j * DIM, DIM));
for (const [p, base] of Object.entries(propias)) {
  const v = new Float32Array(DIM);
  for (const b of base) { const i = indice.get(b); for (let d = 0; d < DIM; d++) v[d] += M[i * DIM + d]; }
  pon(indice.get(p), v);
}

// Cuanto más raro es un campo, más dice: «felino» pesa más que «animal».
const veces = new Map();
for (const cs of conCampos.values()) for (const c of cs.keys()) veces.set(c, (veces.get(c) ?? 0) + 1);
for (const [p, cs] of conCampos) {
  let n = 0;
  for (const c of cs.keys()) {
    const w = Math.log(1 + conCampos.size / veces.get(c)) * (c === p ? 2.6 : 1);
    cs.set(c, w); n += w * w;
  }
  n = Math.sqrt(n);
  for (const [c, w] of cs) cs.set(c, w / n);
}

function trigramas(w) { const s = new Set(); const p = `  ${w} `; for (let i = 0; i < p.length - 2; i++) s.add(p.slice(i, i + 3)); return s; }
function parecidoDeLetras(A, b) { const B = trigramas(b); let n = 0; for (const t of B) if (A.has(t)) n++; return (2 * n) / (A.size + B.size); }

function desempate(a, b) { // siempre igual para el mismo par, para que no haya azar
  const s = a < b ? `${a} ${b}` : `${b} ${a}`; let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) / 4294967296) * 0.004;
}

// ─── Orden para una palabra secreta ──────────────────────────────────────────
const cache = new Map();

/** @returns {{puesto: Uint16Array, orden: Uint16Array}} puesto[i] = 1 para la secreta */
export function ordenar(secreta) {
  if (cache.has(secreta)) return cache.get(secreta);
  const s = indice.get(secreta); const cs = conCampos.get(secreta); const tri = trigramas(secreta);
  const nota = new Float64Array(TOTAL);
  for (let i = 0; i < TOTAL; i++) {
    const p = PALABRAS[i];
    if (i === s) { nota[i] = 2; continue; }
    let vec = 0;
    if (tieneVector[i] && tieneVector[s]) { for (let d = 0, a = s * DIM, b = i * DIM; d < DIM; d++) vec += M[a + d] * M[b + d]; if (vec < 0) vec = 0; }
    const ct = conCampos.get(p); let campo = 0;
    if (cs && ct) for (const [c, w] of ct) campo += w * (cs.get(c) ?? 0);
    let v = cs && ct ? (tieneVector[i] && tieneVector[s] ? (vec + campo) / 2 : campo) : vec;
    // Parecerse solo en las letras no acerca: «rato» no es «gato».
    if (v > 0 && !campo && vec < 0.35 && parecidoDeLetras(tri, p) > 0.33) v *= 0.1;
    nota[i] = v + desempate(secreta, p);
  }
  const orden = Uint16Array.from({ length: TOTAL }, (_, i) => i).sort((a, b) => nota[b] - nota[a] || a - b);
  const puesto = new Uint16Array(TOTAL);
  let k = 0;
  for (const i of orden) puesto[i] = limpia[i] ? ++k : k + 1;
  const r = { puesto, orden };
  cache.set(secreta, r);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return r;
}

export const puestoDe = (secreta, palabra) => ordenar(secreta).puesto[indice.get(palabra)];
export const vecinas = (secreta, n, desde = 1) => {
  const r = [];
  let k = 0;
  for (const i of ordenar(secreta).orden) { if (limpia[i] && k++ >= desde) r.push(PALABRAS[i]); if (r.length >= n) break; }
  return r;
};

// ─── Niveles ─────────────────────────────────────────────────────────────────
export const LIMITE = { ardiendo: 25, caliente: 150, templado: 2000 };
export function nivel(puesto) {
  if (puesto === 1) return 'acierto';
  if (puesto <= LIMITE.ardiendo) return 'ardiendo';
  if (puesto <= LIMITE.caliente) return 'caliente';
  if (puesto <= LIMITE.templado) return 'templado';
  return 'frio';
}
/** De 0 a 100 en escala logarítmica, para la barra y el termómetro. */
export const calor = (puesto) => Math.round((1 - Math.log(puesto) / Math.log(LIMPIAS + 1)) * 1000) / 10;

// ─── Lo que escribe cada persona ─────────────────────────────────────────────
/** Devuelve la palabra del vocabulario, tolerando plural, género y diminutivo, o null. */
export function resolver(texto) {
  const b = normalizar(texto);
  if (b.length < 2) return null;
  if (indice.has(b)) return b;
  const formas = [b];
  if (b.endsWith('ces')) formas.push(`${b.slice(0, -3)}z`);
  if (b.endsWith('es')) formas.push(b.slice(0, -2));
  if (b.endsWith('s')) formas.push(b.slice(0, -1));
  const pruebas = [...formas, `${b}s`, `${b}es`];
  for (const f of formas) {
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
