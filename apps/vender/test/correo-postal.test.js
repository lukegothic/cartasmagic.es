const test = require('node:test');
const assert = require('node:assert/strict');
const { componerCorreo } = require('../lib/lead');
const { leerDireccion } = require('../lib/direccion');

const notasDe = ({ text }) => text.slice(0, text.indexOf('FIN DE LAS NOTAS'));
const paraClienteDe = ({ text }) => text.slice(text.indexOf('FIN DE LAS NOTAS'));

const base = {
  nombre: 'Jordi', email: 'jordi@correo.com', codigoPostal: { codigo: '46110', localidad: 'Godella' },
  volumen: '500-1000', mensaje: 'varios mazos de Commander'
};

test('el asunto identifica al cliente y el volumen que dice tener', () => {
  const c = componerCorreo(base);
  assert.match(c.subject, /Jordi/);
  assert.match(c.subject, /500/);
});

// El codigo postal es obligatorio, asi que la localidad sale en el asunto aunque el cliente
// no haya dejado la direccion entera.
test('el asunto lleva la localidad del codigo postal aunque no haya direccion', () => {
  const c = componerCorreo(base);
  assert.match(c.subject, /Godella/);
  assert.doesNotMatch(c.subject, /con direcci[oó]n/i);
});

test('sin localidad conocida el asunto lleva el codigo postal', () => {
  const c = componerCorreo({ ...base, codigoPostal: { codigo: '46110', localidad: null } });
  assert.match(c.subject, /46110/);
});

test('el codigo postal va en las notas', () => {
  const notas = notasDe(componerCorreo(base));
  assert.match(notas, /C[oó]digo postal: 46110 Godella/);
});

test('el asunto lleva la localidad cuando el cliente ha dejado la direccion', () => {
  const direccion = leerDireccion({ direccion: 'Calle Mayor 1\n46110 Godella (Valencia)' }, { codigo: '46110', localidad: 'Godella' });
  const c = componerCorreo({ ...base, direccion });
  assert.match(c.subject, /Godella/);
  assert.match(c.subject, /con direcci[oó]n/i);
});

test('el correo va listo para reenviar: replyTo al cliente y cuerpo html', () => {
  const c = componerCorreo(base);
  assert.equal(c.replyTo, 'jordi@correo.com');
  assert.match(c.html, /<html/i);
  assert.match(c.html, /Hola Jordi/);
});

test('explica el proceso y pide la direccion, que es lo que bloquea la etiqueta', () => {
  const { html } = componerCorreo(base);
  assert.match(html, /direcci[oó]n/i);
  assert.match(html, /devoluci[oó]n/i);
});

test('lleva los limites del paquete, para que no se pase de peso', () => {
  const { html } = componerCorreo(base);
  assert.match(html, /2\s*kg/i);
  assert.match(html, /30 x 20 x 20/);
});

test('deja claro que la devolucion la paga quien rechaza', () => {
  const { html } = componerCorreo(base);
  assert.match(html, /10 €/);
});

test('lo que dijo el cliente va en las notas, no en la parte del cliente', () => {
  const correo = componerCorreo(base);
  assert.doesNotMatch(paraClienteDe(correo), /varios mazos de Commander/);
  assert.match(notasDe(correo), /varios mazos de Commander/);
  assert.match(notasDe(correo), /Entre 500/, 'el volumen es informacion para ti');
});

test('sigue habiendo texto plano con lo esencial', () => {
  const c = componerCorreo(base);
  assert.match(c.text, /Jordi/);
  assert.match(c.text, /direcci/i);
});

test('sin mensaje del cliente no se rompe', () => {
  const { html } = componerCorreo({ ...base, mensaje: '' });
  assert.match(html, /Hola Jordi/);
});
