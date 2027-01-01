# Frío o caliente

Juego de Singular Club para los directos. Hay una palabra secreta, cada persona escribe palabras desde su móvil u ordenador y el juego dice si están frías, templadas, calientes o ardiendo por el significado. Las palabras calientes y ardiendo las ve todo el grupo.

## Arrancar

`node servidor.js` y abrir http://localhost:3000. Necesita Node 20 o superior y nada más.

## Cambiar palabras

En `datos/palabras.json`:

- `secretas`: las palabras que pueden salir, en tres listas (cotidianas, variadas, nuestro). Van sin tildes.
- `tildes`: cómo se escribe bien cada palabra.
- `vetadas`: se pueden escribir, pero no se enseñan al grupo.

En `datos/campos.json`, `propias` son las palabras del club que no venían en los datos (hiperfoco, masking…) y las palabras que las explican.

## Licencias

- Código del juego: Singular Club.
- `datos/campos.json`: campos de palabras de Clueless Party, de Cristian Trigo (MIT), https://github.com/cristiantrigo/Clueless
- `datos/vectores.bin`: ConceptNet Numberbatch 19.08, CC BY-SA 4.0. Speer, Chin y Havasi (2017), ConceptNet 5.5.
- Las tildes se han recuperado con el diccionario español de RLA-ES.
