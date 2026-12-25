const test = require('node:test');
const assert = require('node:assert/strict');
const { leerCsvManabox, contarDistintas } = require('../lib/manabox-csv');

const CABECERA = 'Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID,Purchase price,Misprint,Altered,Signed,Condition,Language,Proxy,Purchase price currency,Added';

const fila = ({ nombre = 'Lightning Bolt', foil = 'normal', cantidad = 1, id = 'e3285e6b-3e79-4d7c-bf96-d920f973b122', estado = 'near_mint', idioma = 'es' } = {}) =>
  `${nombre},M10,Magic 2010,146,${foil},common,${cantidad},12345,${id},1.5,false,false,false,${estado},${idioma},false,EUR,2025-02-11T05:37:55.398Z`;

const csv = (...filas) => [CABECERA, ...filas].join('\r\n');

test('leerCsvManabox saca de cada fila la cantidad y la version', () => {
  assert.deepEqual(leerCsvManabox(csv(fila({ cantidad: 3 }))), [
    { cantidad: 3, scryfallId: 'e3285e6b-3e79-4d7c-bf96-d920f973b122' }
  ]);
});

test('leerCsvManabox respeta las comas dentro de un nombre entre comillas', () => {
  const [carta] = leerCsvManabox(csv(fila({ nombre: '"Yomiji, Who Bars the Way"', cantidad: 2 })));
  assert.equal(carta.cantidad, 2);
});

test('leerCsvManabox acepta el BOM y los saltos de linea de Unix', () => {
  const cartas = leerCsvManabox(`﻿${CABECERA}\n${fila()}\n${fila({ nombre: 'Shock' })}\n`);
  assert.equal(cartas.length, 2);
});

test('leerCsvManabox descarta las filas sin cantidad', () => {
  const cartas = leerCsvManabox(csv(fila({ cantidad: 0 }), fila({ cantidad: 2 })));
  assert.equal(cartas.length, 1);
});

test('leerCsvManabox rechaza un fichero sin las columnas que hacen falta', () => {
  assert.throws(() => leerCsvManabox('Carta;Cantidad\r\nShock;1'), { code: 'CSV_NO_VALIDO' });
  assert.throws(() => leerCsvManabox(''), { code: 'CSV_NO_VALIDO' });
});

test('leerCsvManabox rechaza un fichero sin cartas', () => {
  assert.throws(() => leerCsvManabox(CABECERA), { code: 'CSV_VACIO' });
});

test('leerCsvManabox no pone tope de cartas: nadie espera a que se valoren', () => {
  const filas = Array.from({ length: 12000 }, (_, i) => fila({ id: `id-${i}` }));
  assert.equal(leerCsvManabox(csv(...filas)).length, 12000);
});

test('contarDistintas cuenta como una la misma carta repetida en varias filas', () => {
  assert.equal(contarDistintas(leerCsvManabox(csv(fila(), fila(), fila({ id: 'otra' })))), 2);
});
