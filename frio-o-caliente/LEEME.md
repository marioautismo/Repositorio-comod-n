# Frío o caliente

Juego de Singular Club para los directos. Hay una palabra secreta, cada persona escribe palabras desde su móvil u ordenador y el juego dice si están frías, templadas, calientes o ardiendo por el significado. Las palabras calientes y ardiendo las ve todo el grupo.

## Arrancar

`node servidor.js` y abrir http://localhost:3000. Necesita Node 20 o superior y nada más.

## Cómo se calcula la cercanía

El orden de cada palabra secreta ya viene calculado en `datos/puestos.bin.gz`, así que el servidor solo consulta. Se obtiene mezclando cuatro cosas:

1. Cómo se usan las palabras en textos reales (vectores de Explosion).
2. Un diccionario de relaciones (ConceptNet Numberbatch).
3. Los campos de palabras de Clueless Party.
4. `herramientas/asociaciones.txt`: lo que a una persona le viene a la cabeza con cada palabra secreta, escrito a mano y de más a menos cercano. Estas asociaciones nunca quedan lejos.

## Cambiar palabras

Sin recalcular nada, en `datos/palabras.json`: quitar palabras de `secretas` (tres listas: cotidianas, variadas, nuestro), corregir `tildes` o ampliar `vetadas` (se pueden escribir, pero no se enseñan al grupo).

Para añadir una palabra secreta o acercar otra hay que recalcular: se añade su línea en `herramientas/asociaciones.txt` y su nombre en `secretas` de `herramientas/palabras_base.json`, y se ejecuta `FUENTES=carpeta python3 herramientas/genera.py`. En esa carpeta van el paquete `es_core_news_lg` 3.8.0 de spaCy descomprimido, `vectores.bin` de Clueless Party e `index.dic` de dictionary-es. Después se pone en `calorDe`, de `publico/app.js`, el número de palabras que escribe el programa.

## Licencias

- Código del juego: Singular Club.
- `datos/puestos.bin.gz` se deriva de ConceptNet Numberbatch 19.08, CC BY-SA 4.0 (Speer, Chin y Havasi, 2017, ConceptNet 5.5), y se comparte con esa misma licencia.
- Vectores de `es_core_news_lg` 3.8.0, de Explosion, CC0, https://github.com/explosion/spacy-models
- `herramientas/campos.json`: campos de palabras de Clueless Party, de Cristian Trigo (MIT), https://github.com/cristiantrigo/Clueless
- Las tildes se han recuperado con el diccionario español de RLA-ES.
