const test = require('node:test');
const assert = require('node:assert/strict');
const { componerCorreo } = require('../lib/lead');
const { componerCorreoMazo } = require('../lib/correo-manabox');
const { leerDireccion } = require('../lib/direccion');

const notasDe = ({ text }) => text.slice(0, text.indexOf('FIN DE LAS NOTAS'));

const postal = (extra = {}) => componerCorreo({
  nombre: 'Jordi', email: 'jordi@correo.com', codigoPostal: { codigo: '46110', localidad: 'Godella' }, provincia: 'Valencia',
  tipo: 'mazos-albumes', volumen: '500-1000', mensaje: 'varios mazos',
  ...extra
});

// Se construye con la funcion de verdad: a mano se quedaba sin localidad y el asunto no lo notaba.
const direccion = leerDireccion({ direccion: 'Calle Baron de Santa Barbara 17, 46110 Godella (Valencia)' }, { codigo: '46110', localidad: 'Godella' });

test('sin direccion el correo la pide, como hasta ahora', () => {
  const { html } = postal();
  assert.match(html, /direcci[oó]n de remitente/i);
});

test('con direccion el correo ya no la pide y habla de la etiqueta adjunta', () => {
  const { html } = postal({ direccion });
  assert.doesNotMatch(html, /necesito una direcci[oó]n de remitente/i);
  assert.match(html, /etiqueta/i);
  assert.match(html, /Correos/);
});

test('la direccion aparece en las notas, para copiarla a Correos', () => {
  assert.match(notasDe(postal({ direccion })), /Godella/);
});

test('el asunto avisa de que hay direccion, para distinguirlo de un vistazo', () => {
  assert.match(postal({ direccion }).subject, /con direcci[oó]n/i);
  assert.doesNotMatch(postal().subject, /con direcci[oó]n/i);
});

test('una direccion dudosa se marca en las notas', () => {
  assert.match(notasDe(postal({ direccion: { texto: 'Madrid', pareceIncompleta: true } })), /revisar|incompleta/i);
});

test('la via de ManaBox se comporta igual', () => {
  const lead = { nombre: 'Pepe', email: 'pepe@correo.com', codigoPostal: { codigo: '46110', localidad: 'Godella' }, url: 'https://manabox.app/decks/AZ7', idMazo: 'AZ7', mensaje: '' };
  const cartas = [{ nombre: 'x', cantidad: 1, esFoil: false, set: 's', rareza: 'r', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 100 }];
  const sin = componerCorreoMazo({ lead, mazo: { nombre: 'M', formato: 'Commander' }, cartas });
  const con = componerCorreoMazo({ lead: { ...lead, direccion }, mazo: { nombre: 'M', formato: 'Commander' }, cartas });

  assert.match(sin.html, /direcci[oó]n de remitente/i);
  assert.match(con.html, /etiqueta/i);
  assert.match(con.subject, /con direcci[oó]n/i);
  assert.ok(con.attachments.some(({ filename }) => filename.endsWith('.csv')), 'el csv sigue viajando');
});

test('con direccion no se pide la direccion por ningun lado, en ninguna de las dos vias', () => {
  const lead = { nombre: 'P', email: 'p@x.es', codigoPostal: { codigo: '46110', localidad: 'Godella' }, url: 'https://manabox.app/decks/A', idMazo: 'A', mensaje: '', direccion };
  const mb = componerCorreoMazo({ lead, mazo: { nombre: 'M', formato: 'C' }, cartas: [{ nombre: 'x', cantidad: 1, esFoil: false, set: 's', rareza: 'r', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 100 }] });

  [mb, postal({ direccion })].forEach(({ html, text }) => {
    assert.doesNotMatch(html, /necesito una direcci[oó]n de remitente/i);
    assert.doesNotMatch(text, /necesito una direcci[oó]n de remitente/i);
  });
});

// La localidad en el asunto ahorra abrir
// el correo para saber si la etiqueta se puede generar ya.
test('el asunto de ManaBox lleva la localidad aunque no haya direccion', () => {
  const lead = { nombre: 'Ana', email: 'a@x.es', codigoPostal: { codigo: '46110', localidad: 'Godella' }, url: 'https://manabox.app/decks/A', idMazo: 'A', mensaje: '' };
  const { subject } = componerCorreoMazo({
    lead, mazo: { nombre: 'M', formato: 'C' },
    cartas: [{ nombre: 'x', cantidad: 1, esFoil: false, set: 's', rareza: 'r', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 100 }]
  });
  assert.match(subject, /Godella/);
});

test('las notas de ManaBox llevan el codigo postal', () => {
  const lead = { nombre: 'Ana', email: 'a@x.es', codigoPostal: { codigo: '46110', localidad: null }, url: 'https://manabox.app/decks/A', idMazo: 'A', mensaje: '' };
  const correo = componerCorreoMazo({
    lead, mazo: { nombre: 'M', formato: 'C' },
    cartas: [{ nombre: 'x', cantidad: 1, esFoil: false, set: 's', rareza: 'r', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 100 }]
  });
  assert.match(notasDe(correo), /C[oó]digo postal: 46110\n/);
});
