const test = require('node:test');
const assert = require('node:assert');
const { detectarGeo, agruparGeo } = require('../lib/geo');

test('reconoce una provincia en la consulta', () => {
  assert.equal(detectarGeo('vender cartas magic madrid'), 'madrid');
  assert.equal(detectarGeo('vender cartas magic barcelona'), 'barcelona');
  assert.equal(detectarGeo('tiendas magic valencia'), 'valencia');
});

test('no inventa geografia donde no la hay', () => {
  assert.equal(detectarGeo('vender cartas magic'), null);
  assert.equal(detectarGeo('cuanto vale una carta magic'), null);
});

// "magic" contiene "gi" y otras subcadenas que pegarian con nombres cortos si la
// comparacion no fuera por palabra completa.
test('no confunde una subcadena con un nombre de sitio', () => {
  assert.equal(detectarGeo('magic the gathering'), null);
  assert.equal(detectarGeo('vender cartas magic online'), null);
});

test('reconoce ciudades que no son capital de provincia', () => {
  assert.equal(detectarGeo('capellades'), 'barcelona');
});

test('agrupa las consultas por zona y suma impresiones', () => {
  const filas = [
    { claves: ['vender cartas magic madrid'], impresiones: 14, clics: 1, posicion: 12.6 },
    { claves: ['comprar cartas magic madrid'], impresiones: 6, clics: 0, posicion: 20 },
    { claves: ['vender cartas magic barcelona'], impresiones: 5, clics: 0, posicion: 29.4 },
    { claves: ['vender cartas magic'], impresiones: 250, clics: 23, posicion: 10.8 }
  ];
  const zonas = agruparGeo(filas);

  assert.equal(zonas.length, 2);
  assert.equal(zonas[0].zona, 'madrid');
  assert.equal(zonas[0].impresiones, 20);
  assert.equal(zonas[0].consultas.length, 2);
  assert.equal(zonas[1].zona, 'barcelona');
});

// In a niche a fixed impression count never fires: on 2026-12-04 Madrid had 25
// impressions, 6.5% of the head query, and a 150 floor called it noise.
test('a zone deserves a page by its share of the head query, not by a fixed count', () => {
  const zonas = agruparGeo([
    { claves: ['vender cartas magic'], impresiones: 387, clics: 27, posicion: 10.1 },
    { claves: ['vender cartas magic madrid'], impresiones: 24, clics: 1, posicion: 10.6 },
    { claves: ['comprar cartas magic madrid'], impresiones: 1, clics: 0, posicion: 30 },
    { claves: ['vender cartas magic barcelona'], impresiones: 5, clics: 0, posicion: 17.4 }
  ]);

  assert.equal(zonas.find(({ zona }) => zona === 'madrid').merecePagina, true);
  assert.equal(zonas.find(({ zona }) => zona === 'barcelona').merecePagina, false);
});

test('the head query is the busiest query without a zone', () => {
  const [madrid] = agruparGeo([
    { claves: ['vender cartas magic madrid'], impresiones: 30, clics: 0, posicion: 9 },
    { claves: ['vender cartas magic'], impresiones: 1000, clics: 50, posicion: 8 },
    { claves: ['donde vender cartas magic'], impresiones: 100, clics: 9, posicion: 6 }
  ]);

  assert.equal(madrid.merecePagina, false);
});

test('without a head query to compare against no zone deserves a page', () => {
  const [madrid] = agruparGeo([
    { claves: ['vender cartas magic madrid'], impresiones: 500, clics: 20, posicion: 5 }
  ]);

  assert.equal(madrid.merecePagina, false);
});

test('a zone whose page already exists is not proposed again', () => {
  const filas = [
    { claves: ['vender cartas magic'], impresiones: 350, clics: 25, posicion: 10.3 },
    { claves: ['vender cartas magic madrid'], impresiones: 24, clics: 1, posicion: 10.1 }
  ];
  const [madrid] = agruparGeo(filas, [{ keywords: ['vender cartas magic madrid'] }]);

  assert.equal(madrid.tienePagina, true);
  assert.equal(madrid.merecePagina, false);
});
