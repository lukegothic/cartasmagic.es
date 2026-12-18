const test = require('node:test');
const assert = require('node:assert/strict');
const { validarLeadMazo } = require('../lib/lead');

const valido = { nombre: 'Iván Pérez', email: 'ivan@correo.com', codigoPostal: '28001', url: 'https://manabox.app/decks/AZ7lfIfhflqh2vgQaCEtkg' };

test('validarLeadMazo acepta un lead correcto y normaliza el id', () => {
  const { lead, error } = validarLeadMazo(valido);
  assert.equal(error, undefined);
  assert.equal(lead.idMazo, 'AZ7lfIfhflqh2vgQaCEtkg');
  assert.equal(lead.nombre, 'Iván Pérez');
});

test('validarLeadMazo exige nombre y correo válido', () => {
  assert.equal(validarLeadMazo({ ...valido, nombre: '  ' }).error, 'CAMPOS_OBLIGATORIOS');
  assert.equal(validarLeadMazo({ ...valido, email: 'no-es-un-correo' }).error, 'EMAIL_NO_VALIDO');
});

test('validarLeadMazo rechaza un enlace que no es de manabox', () => {
  assert.equal(validarLeadMazo({ ...valido, url: 'https://moxfield.com/decks/abc123' }).error, 'ENLACE_NO_VALIDO');
  assert.equal(validarLeadMazo({ ...valido, url: '' }).error, 'ENLACE_NO_VALIDO');
});

// El csv es la otra forma de mandar la lista: la coleccion entera de una vez, en lugar de un
// mazo por envio. Con el csv el enlace sobra.
const CSV = 'Name,Set name,Foil,Rarity,Quantity,Scryfall ID\r\nShock,M19,normal,common,1,e3285e6b-3e79-4d7c-bf96-d920f973b122';

test('validarLeadMazo acepta un csv en lugar del enlace', () => {
  const { lead, error } = validarLeadMazo({ ...valido, url: '', csv: CSV });
  assert.equal(error, undefined);
  assert.equal(lead.csv, CSV);
  assert.equal(lead.idMazo, null);
});

test('validarLeadMazo da prioridad al csv si llegan los dos', () => {
  const { lead } = validarLeadMazo({ ...valido, csv: CSV });
  assert.equal(lead.csv, CSV);
  assert.equal(lead.idMazo, null);
});

test('validarLeadMazo no devuelve el csv para repintarlo en el formulario', () => {
  const { valores } = validarLeadMazo({ ...valido, nombre: '', csv: CSV });
  assert.equal(valores.csv, undefined);
});

test('validarLeadMazo sin csv sigue pidiendo un enlace valido', () => {
  assert.equal(validarLeadMazo({ ...valido, url: '', csv: '   ' }).error, 'ENLACE_NO_VALIDO');
});
