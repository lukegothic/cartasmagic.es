// Hasta 1.000 cartas caben en la etiqueta de 2 kg y por encima hace falta la de 5 kg. Un
// correo que anuncia 2 kg a quien manda 1.866 cartas acaba en una segunda etiqueta.
const test = require('node:test');
const assert = require('node:assert/strict');
const { componerCorreo } = require('../lib/lead');
const { componerCorreoMazo } = require('../lib/correo-manabox');
const { leerDireccion } = require('../lib/direccion');

const codigoPostal = { codigo: '46110', localidad: 'Godella' };
const direccion = leerDireccion({ direccion: 'Calle Mayor 1\n46110 Godella (Valencia)' }, codigoPostal);

const postal = (volumen, extra = {}) => componerCorreo({
  nombre: 'Jordi', email: 'jordi@correo.com', codigoPostal, volumen, mensaje: '', ...extra
});

const manabox = (cantidad, extra = {}) => componerCorreoMazo({
  lead: { nombre: 'Ana', email: 'ana@correo.com', codigoPostal, url: 'https://manabox.app/decks/A', idMazo: 'A', mensaje: '', ...extra },
  mazo: { nombre: 'M', formato: 'Commander' },
  cartas: [{ nombre: 'x', cantidad, esFoil: false, set: 's', rareza: 'r', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 1 }]
});

// Las notas internas van encima y mencionan pesos y cartas: aqui solo cuenta lo que lee el cliente.
const paraCliente = (cuerpo) => cuerpo.slice(cuerpo.indexOf('FIN DE LAS NOTAS'));

const comprobar = (caso, componer, { lleva, noLleva }) =>
  test(caso, () => {
    const { html, text } = componer();
    [html, text].map(paraCliente).forEach((cuerpo) => {
      lleva.forEach((patron) => assert.match(cuerpo, patron));
      noLleva.forEach((patron) => assert.doesNotMatch(cuerpo, patron));
    });
  });

const PEQUENO = { lleva: [/2 kg ni de 30 x 20 x 20 cm/, /unas 1\.000 cartas/], noLleva: [/5 kg/] };
// La cuenta de 1.000 cartas es de la caja de 2 kg: en la grande se quedaria corta.
const GRANDE = { lleva: [/5 kg ni de 30 x 20 x 25 cm/, /mandarla llena/], noLleva: [/2 kg/, /unas 1\.000 cartas/] };

[['pidiendo direccion', {}], ['con etiqueta', { direccion }]].forEach(([caso, extra]) => {
  ['menos-500', '500-1000', 'ni-idea'].forEach((volumen) =>
    comprobar(`postal ${volumen} anuncia 2 kg (${caso})`, () => postal(volumen, extra), PEQUENO));
  comprobar(`postal mas-1000 anuncia 5 kg (${caso})`, () => postal('mas-1000', extra), GRANDE);
  comprobar(`manabox con 1.000 cartas anuncia 2 kg (${caso})`, () => manabox(1000, extra), PEQUENO);
  comprobar(`manabox con 1.001 cartas anuncia 5 kg (${caso})`, () => manabox(1001, extra), GRANDE);
});
