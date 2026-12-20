const test = require('node:test');
const assert = require('node:assert/strict');
const { leadsSinRespuesta, seccionSinRespuesta, resumenSinRespuesta, aMensaje } = require('../lib/leads-sin-respuesta');

const PROPIAS = ['yo@gmail.com'];
const DE_LA_WEB = ['valoracion@vender.es', 'contacto@vender.es'];
const AHORA = new Date('2026-12-18T10:00:00Z');
const haceHoras = (h) => new Date(AHORA.getTime() - h * 3600 * 1000);

// El aviso que manda la web por cada formulario: de la web al buzon, con el vendedor en Reply-To.
const aviso = ({ vendedor = 'ana@correo.es', horas = 72, asunto = 'Nueva colección: Ana (menos de 500, Salt)', enBandeja = true } = {}) => ({
  de: 'valoracion@vender.es', nombreDe: '', para: ['yo@gmail.com'], responderA: vendedor, fecha: haceHoras(horas), asunto, enBandeja
});

const correoDirecto = ({ vendedor = 'paco@correo.es', nombre = 'Paco', horas = 72, asunto = 'Cartas Magic', enBandeja = true } = {}) => ({
  de: vendedor, nombreDe: nombre, para: ['contacto@vender.es'], responderA: null, fecha: haceHoras(horas), asunto, enBandeja
});

const respuesta = ({ vendedor = 'ana@correo.es', horas = 10, de = 'valoracion@vender.es' } = {}) => ({
  de, nombreDe: '', para: [vendedor], responderA: null, fecha: haceHoras(horas), asunto: 'Tu etiqueta', enBandeja: false
});

const pendientes = (mensajes) => leadsSinRespuesta({ mensajes, propias: PROPIAS, deLaWeb: DE_LA_WEB, ahora: AHORA });

test('un formulario sin contestar en mas de 48 horas sale en la lista', () => {
  const [lead] = pendientes([aviso({ horas: 72 })]);
  assert.equal(lead.tipo, 'formulario');
  assert.equal(lead.asunto, 'Nueva colección: Ana (menos de 500, Salt)');
  assert.equal(lead.dias, 3);
});

test('un correo directo a la web sin contestar sale con el nombre de quien escribe', () => {
  const [lead] = pendientes([correoDirecto()]);
  assert.equal(lead.tipo, 'correo');
  assert.equal(lead.nombre, 'Paco');
});

test('no lleva la direccion de correo del vendedor', () => {
  const [lead] = pendientes([correoDirecto()]);
  assert.ok(!JSON.stringify(lead).includes('paco@correo.es'));
});

test('con menos de 48 horas todavia no es un retraso', () => {
  assert.deepEqual(pendientes([aviso({ horas: 47 })]), []);
});

test('un lead contestado despues de llegar no sale, conteste desde la direccion que conteste', () => {
  assert.deepEqual(pendientes([aviso(), respuesta()]), []);
  assert.deepEqual(pendientes([aviso(), respuesta({ de: 'yo@gmail.com' })]), []);
});

test('una respuesta anterior no cubre un correo nuevo del mismo vendedor', () => {
  const [lead] = pendientes([
    aviso({ vendedor: 'paco@correo.es', horas: 400 }),
    respuesta({ vendedor: 'paco@correo.es', horas: 390 }),
    correoDirecto({ horas: 380 }),
    correoDirecto({ horas: 50, asunto: 'Cartas Magic otra vez' })
  ]);
  // Espera desde el primero que quedo sin contestar, no desde el ultimo.
  assert.equal(lead.dias, 15);
  assert.equal(lead.asunto, 'Cartas Magic otra vez');
  assert.equal(lead.mensajes, 2);
});

test('varios formularios del mismo vendedor cuentan como un solo lead', () => {
  const lista = pendientes([aviso({ horas: 100 }), aviso({ horas: 90 }), aviso({ horas: 80 })]);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].mensajes, 3);
});

test('archivar el hilo lo quita de la lista', () => {
  assert.deepEqual(pendientes([aviso({ enBandeja: false })]), []);
});

test('el aviso de la web no cuenta como respuesta al vendedor', () => {
  assert.equal(pendientes([aviso()]).length, 1);
});

test('el correo que no va a una direccion de la web no es un lead', () => {
  const ajeno = { ...correoDirecto(), para: ['yo@gmail.com'] };
  assert.deepEqual(pendientes([ajeno]), []);
});

test('la lista va de la espera mas larga a la mas corta', () => {
  const lista = pendientes([aviso({ vendedor: 'a@x.es', horas: 60 }), aviso({ vendedor: 'b@x.es', horas: 200 })]);
  assert.deepEqual(lista.map(({ dias }) => dias), [8, 2]);
});

test('las direcciones se comparan sin mayusculas', () => {
  assert.deepEqual(pendientes([aviso({ vendedor: 'Ana@Correo.es' }), respuesta({ vendedor: 'ana@correo.es' })]), []);
});

test('la seccion lista cada lead con su espera y explica como quitarlo', () => {
  const texto = seccionSinRespuesta(pendientes([correoDirecto({ horas: 100 })]));
  assert.match(texto, /Leads sin respuesta/);
  assert.match(texto, /4 dias/);
  assert.match(texto, /Cartas Magic \(Paco\)/);
  assert.match(texto, /[Aa]rchivar/);
});

test('sin leads pendientes no hay seccion', () => {
  assert.equal(seccionSinRespuesta([]), null);
});

test('aMensaje convierte lo que devuelve imapflow', () => {
  const mensaje = aMensaje({
    envelope: {
      date: '2026-12-16T21:48:30.000Z',
      subject: 'Cartas Magic',
      from: [{ name: 'Paco', address: 'Paco@Correo.es' }],
      to: [{ name: '', address: 'contacto@vender.es' }],
      cc: [{ address: 'otro@vender.es' }],
      replyTo: [{ address: 'Paco@Correo.es' }]
    },
    labels: new Set(['\\Inbox', '\\Important'])
  });

  assert.deepEqual(mensaje, {
    de: 'paco@correo.es',
    nombreDe: 'Paco',
    para: ['contacto@vender.es', 'otro@vender.es'],
    responderA: 'paco@correo.es',
    fecha: new Date('2026-12-16T21:48:30.000Z'),
    asunto: 'Cartas Magic',
    enBandeja: true
  });
});

test('aMensaje tolera un sobre sin destinatarios ni etiquetas', () => {
  const mensaje = aMensaje({ envelope: { date: '2026-12-16T21:48:30.000Z', from: [{ address: 'a@b.es' }] } });
  assert.deepEqual(mensaje.para, []);
  assert.equal(mensaje.responderA, null);
  assert.equal(mensaje.enBandeja, false);
  assert.equal(mensaje.asunto, '');
});

// Un codigo de verificacion que llega a contacto@ no es un vendedor esperando respuesta.
test('los correos automaticos a la web no son leads', () => {
  const automaticos = [
    correoDirecto({ vendedor: 'otp@tm1.openai.com', nombre: 'ChatGPT' }),
    correoDirecto({ vendedor: 'noreply@cardmarket.com' }),
    correoDirecto({ vendedor: 'no-reply@accounts.google.com' }),
    correoDirecto({ vendedor: 'mailer-daemon@googlemail.com' }),
    { ...correoDirecto({ vendedor: 'avisos@tienda.es' }), responderA: 'noreply@tienda.es' }
  ];
  assert.deepEqual(pendientes(automaticos), []);
});

// Paco escribio lo mismo desde Hotmail y desde Gmail, se le contesto al Gmail y el Hotmail
// salio 19 dias como lead perdido con la venta ya cerrada.
test('contestar a una direccion cubre las otras desde las que escribio la misma persona', () => {
  const mensajes = [
    correoDirecto({ vendedor: 'paco@hotmail.com', nombre: 'Paco Aguilar', horas: 100 }),
    correoDirecto({ vendedor: 'paco@gmail.com', nombre: 'paco  aguilar', horas: 99, enBandeja: false }),
    respuesta({ vendedor: 'paco@gmail.com', horas: 90 })
  ];
  assert.deepEqual(pendientes(mensajes), []);
});

test('un correo posterior a la respuesta sigue pendiente aunque venga de otra direccion', () => {
  const lista = pendientes([
    correoDirecto({ vendedor: 'paco@gmail.com', nombre: 'Paco Aguilar', horas: 100 }),
    respuesta({ vendedor: 'paco@gmail.com', horas: 90 }),
    correoDirecto({ vendedor: 'paco@hotmail.com', nombre: 'Paco Aguilar', horas: 80 })
  ]);
  assert.equal(lista.length, 1);
});

test('un nombre de pila solo no basta para dar dos direcciones por la misma persona', () => {
  const lista = pendientes([
    correoDirecto({ vendedor: 'paco@hotmail.com', nombre: 'Paco', horas: 100 }),
    correoDirecto({ vendedor: 'paco@gmail.com', nombre: 'Paco', horas: 99 }),
    respuesta({ vendedor: 'paco@gmail.com', horas: 90 })
  ]);
  assert.equal(lista.length, 1);
});

test('el asunto concuerda con el numero de leads', () => {
  assert.equal(resumenSinRespuesta(1), '1 lead sin respuesta');
  assert.equal(resumenSinRespuesta(3), '3 leads sin respuesta');
});
