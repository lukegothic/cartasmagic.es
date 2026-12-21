const test = require('node:test');
const assert = require('node:assert/strict');
const { leerCsvManabox, MAXIMO_CARTAS_DISTINTAS } = require('../lib/manabox-csv');

const CABECERA = 'Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID,Purchase price,Misprint,Altered,Signed,Condition,Language,Proxy,Purchase price currency,Added';

const fila = ({ nombre = 'Lightning Bolt', foil = 'normal', cantidad = 1, id = 'e3285e6b-3e79-4d7c-bf96-d920f973b122', estado = 'near_mint', idioma = 'es' } = {}) =>
  `${nombre},M10,Magic 2010,146,${foil},common,${cantidad},12345,${id},1.5,false,false,false,${estado},${idioma},false,EUR,2025-02-11T05:37:55.398Z`;

const csv = (...filas) => [CABECERA, ...filas].join('\r\n');

test('leerCsvManabox lee cada fila del export de ManaBox como una carta', () => {
  const [carta] = leerCsvManabox(csv(fila({ cantidad: 3 })));

  assert.deepEqual(carta, {
    nombre: 'Lightning Bolt',
    cantidad: 3,
    esFoil: false,
    set: 'Magic 2010',
    rareza: 'common',
    precio: 0,
    codigoSet: 'M10',
    numero: '146',
    manaboxId: '12345',
    scryfallId: 'e3285e6b-3e79-4d7c-bf96-d920f973b122',
    acabado: 'normal',
    estado: 'NM',
    idioma: 'es'
  });
});

test('leerCsvManabox pasa cada estado de ManaBox a su sigla de Cardmarket', () => {
  const estados = ['mint', 'near_mint', 'excellent', 'good', 'light_played', 'played', 'poor']
    .map((estado) => leerCsvManabox(csv(fila({ estado })))[0].estado);
  assert.deepEqual(estados, ['MT', 'NM', 'EX', 'GD', 'LP', 'PL', 'PO']);
});

test('leerCsvManabox deja sin estado el que no conoce', () => {
  assert.equal(leerCsvManabox(csv(fila({ estado: 'damaged' })))[0].estado, '');
});

test('leerCsvManabox escribe el idioma en minuscula y con guion bajo', () => {
  assert.equal(leerCsvManabox(csv(fila({ idioma: 'zh_CN' })))[0].idioma, 'zh_cn');
  assert.equal(leerCsvManabox(csv(fila({ idioma: 'zh-TW' })))[0].idioma, 'zh_tw');
  assert.equal(leerCsvManabox(csv(fila({ idioma: 'JA' })))[0].idioma, 'ja');
});

test('leerCsvManabox respeta las comas dentro de un nombre entre comillas', () => {
  const [carta] = leerCsvManabox(csv(fila({ nombre: '"Yomiji, Who Bars the Way"' })));
  assert.equal(carta.nombre, 'Yomiji, Who Bars the Way');
});

test('leerCsvManabox no confunde el precio de compra con el de mercado', () => {
  const [carta] = leerCsvManabox(csv(fila()));
  assert.equal(carta.precio, 0);
});

test('leerCsvManabox marca como foil tanto la foil como la etched', () => {
  const [foil, etched] = leerCsvManabox(csv(fila({ foil: 'foil' }), fila({ foil: 'etched' })));
  assert.equal(foil.esFoil, true);
  assert.equal(foil.acabado, 'foil');
  assert.equal(etched.esFoil, true);
  assert.equal(etched.acabado, 'etched');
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

test('leerCsvManabox frena una coleccion con demasiadas cartas distintas para valorarla al momento', () => {
  const id = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
  const filas = Array.from({ length: MAXIMO_CARTAS_DISTINTAS + 1 }, (_, i) => fila({ id: id(i) }));
  assert.throws(() => leerCsvManabox(csv(...filas)), { code: 'CSV_DEMASIADO_GRANDE' });
});

test('leerCsvManabox cuenta como una la misma carta repetida en varias filas', () => {
  const filas = Array.from({ length: MAXIMO_CARTAS_DISTINTAS + 1 }, () => fila());
  assert.equal(leerCsvManabox(csv(...filas)).length, MAXIMO_CARTAS_DISTINTAS + 1);
});
