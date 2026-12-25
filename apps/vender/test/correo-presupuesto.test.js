const test = require('node:test');
const assert = require('node:assert/strict');
const { componerCorreoMazo } = require('../lib/correo-manabox');

const base = {
  lead: { nombre: 'Pepe', email: 'pepe@correo.com', codigoPostal: { codigo: '46110', localidad: 'Godella' }, url: 'https://manabox.app/decks/AZ7', idMazo: 'AZ7', mensaje: 'algunas jugadas' },
  mazo: { nombre: 'Venta', formato: 'Commander' },
  cartas: [
    { nombre: 'Ancient Tomb', cantidad: 1, esFoil: true, set: 'Zendikar Expeditions', rareza: 'Mythic', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 365.28 },
    { nombre: 'Sol Ring', cantidad: 1, esFoil: false, set: 'C21', rareza: 'Uncommon', codigoSet: 'S', numero: '1', manaboxId: 1, scryfallId: 'x', precio: 1.5 }
  ]
};

const notasDe = ({ text }) => text.slice(0, text.indexOf('FIN DE LAS NOTAS'));
const paraClienteDe = (cuerpo) => cuerpo.slice(cuerpo.indexOf('FIN DE LAS NOTAS'));

test('el asunto dice de quien es la lista y cuantas cartas trae', () => {
  const { subject } = componerCorreoMazo(base);
  assert.match(subject, /Lista para valorar: Pepe/);
  assert.match(subject, /2 cartas/);
});

// La valoracion la hace una persona con mtginvestor: una cifra calculada aqui podria salir
// hacia el cliente sin que nadie la haya mirado.
test('el correo no lleva ninguna cifra calculada', () => {
  const { subject, text, html } = componerCorreoMazo(base);
  [subject, text, html].forEach((parte) => {
    assert.doesNotMatch(parte, /365,28|217,66|Mercado|se paga el/);
  });
});

test('el borrador deja el hueco de la oferta en las dos versiones', () => {
  const { html, text } = componerCorreoMazo(base);
  assert.match(paraClienteDe(html), /\[OFERTA\] €/);
  assert.match(paraClienteDe(text), /\[OFERTA\] EUR/);
});

test('los pasos recuerdan rellenar la oferta antes de reenviar', () => {
  assert.match(notasDe(componerCorreoMazo(base)), /\d\. .*\[OFERTA\]/);
});

test('el correo va listo para reenviar: destinatario en replyTo y cuerpo html', () => {
  const c = componerCorreoMazo(base);
  assert.equal(c.replyTo, 'pepe@correo.com');
  assert.match(c.html, /<html/i);
  assert.match(c.html, /Pepe/);
  assert.match(c.html, /Venta/);
  assert.match(c.html, /2 cartas/);
});

// Un enlace no trae fichero, asi que se compone uno que mtginvestor abre igual que el csv que
// exporta la app.
test('la lista de un enlace viaja como csv de ManaBox', () => {
  const [{ filename, content, contentType }] = componerCorreoMazo(base).attachments;
  const [cabecera, primera] = content.replace('\uFEFF', '').split('\r\n');
  assert.equal(filename, 'manabox-Pepe.csv');
  assert.match(contentType, /text\/csv/);
  assert.match(cabecera, /Quantity,ManaBox ID,Scryfall ID/);
  assert.match(primera, /^Ancient Tomb,S,Zendikar Expeditions,1,foil,mythic,1,1,x,/);
});

test('las notas para ti van separadas de la parte que se reenvia', () => {
  const correo = componerCorreoMazo(base);
  assert.doesNotMatch(paraClienteDe(correo.text), /algunas jugadas/, 'el mensaje del cliente no va en la parte del cliente');
  assert.doesNotMatch(paraClienteDe(correo.text), /manabox\.app/, 'el enlace original tampoco');
  assert.match(notasDe(correo), /algunas jugadas/);
  assert.match(notasDe(correo), /manabox\.app/);
});

// La cifra lleva el idioma y el estado de la lista, con el Near Mint de ManaBox como EX. Si
// el correo no lo dijera, el cliente con cartas en NM entenderia que se le paga como tal y la
// subida al revisarlas pareceria un error.
test('el correo dice que la cifra lleva idioma y estado, con Near Mint como EX, y que el NM real se paga mas', () => {
  const { html, text } = componerCorreoMazo(base);
  for (const cuerpo of [html, text]) {
    assert.match(cuerpo, /con el idioma y el estado que indica cada carta/);
    assert.match(cuerpo, /dicen Near Mint, como EX/);
    assert.match(cuerpo, /Near Mint se pagan más/);
  }
});
