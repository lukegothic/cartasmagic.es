const test = require('node:test');
const assert = require('node:assert/strict');
const { avisoNavidad } = require('../lib/aviso-navidad');
const { NAVIDAD } = require('../lib/textos');

test('muestra el aviso antes de la fecha limite', () => {
  assert.equal(avisoNavidad(new Date('2026-12-01T10:00:00Z')), NAVIDAD.aviso);
});

test('sigue mostrandolo el ultimo dia hasta medianoche en Madrid', () => {
  assert.equal(avisoNavidad(new Date('2026-12-12T22:30:00Z')), NAVIDAD.aviso);
});

test('lo quita en cuanto empieza el 13 de diciembre en Madrid', () => {
  assert.equal(avisoNavidad(new Date('2026-12-12T23:30:00Z')), null);
});

test('no lo muestra pasada la Navidad', () => {
  assert.equal(avisoNavidad(new Date('2027-01-10T10:00:00Z')), null);
});
