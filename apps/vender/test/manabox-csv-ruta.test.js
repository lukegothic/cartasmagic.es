const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// El csv recorre el camino de verdad del formulario de ManaBox: se lee y sale por correo, sin
// valorarlo. El correo y GA4 se sustituyen en la cache de modulos para no salir a la red.
const sustituir = (modulo, exports) => {
  const ruta = require.resolve(modulo);
  require.cache[ruta] = { id: ruta, filename: ruta, loaded: true, exports };
};

const arrancar = async ({ enviarAviso = async () => {} } = {}) => {
  const correos = [];
  const leads = [];
  sustituir('../lib/mailer', { enviarAviso: async (correo) => { await enviarAviso(correo); correos.push(correo); } });
  sustituir('../lib/ga4-servidor', { enviarEventoGa4: (evento) => { leads.push(evento); } });

  delete require.cache[require.resolve('../routes/main')];
  const express = require('express');
  const expressLayouts = require('express-ejs-layouts');

  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(expressLayouts);
  // Igual que server.js: la coleccion entera no cabe en el limite por defecto.
  app.use('/presupuesto-manabox', express.urlencoded({ extended: false, limit: '3mb' }));
  app.use(express.urlencoded({ extended: false }));
  require('../routes/main')(app);

  const servidor = app.listen(0);
  await new Promise((listo) => servidor.once('listening', listo));

  return {
    correos,
    leads,
    puerto: servidor.address().port,
    cerrar: () => new Promise((listo) => servidor.close(listo))
  };
};

const CABECERA = 'Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID,Purchase price';
const fila = (i) => `Carta ${i},M19,Core Set 2019,${i},normal,rare,1,${i},00000000-0000-4000-8000-${String(i).padStart(12, '0')},0.10`;

const enviar = (puerto, csv, extra = {}) =>
  fetch(`http://127.0.0.1:${puerto}/presupuesto-manabox`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ nombre: 'Iván Pérez', email: 'ivan@correo.com', codigoPostal: '28001', url: '', csv, ...extra }),
    redirect: 'manual'
  });

test('un csv de ManaBox llega al buzon con el borrador de la respuesta', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  const respuesta = await enviar(puerto, [CABECERA, fila(1), fila(2)].join('\r\n'));

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
  assert.match(correos[0].subject, /Lista para valorar: Iván Pérez .*: 2 cartas/);
  assert.equal(correos[0].replyTo, 'ivan@correo.com');
  assert.match(correos[0].text, /\[OFERTA\] EUR/);
});

test('un fichero que no es de ManaBox vuelve al formulario con su aviso', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  const respuesta = await enviar(puerto, 'Carta;Cantidad\r\nShock;1');

  assert.equal(respuesta.status, 400);
  assert.match(await respuesta.text(), /CSV de ManaBox/);
  assert.equal(correos.length, 0);
});

test('las notas internas dicen que la lista llego en csv', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  await enviar(puerto, [CABECERA, fila(1)].join('\r\n'));

  const notas = correos[0].text.slice(0, correos[0].text.indexOf('FIN DE LAS NOTAS'));
  assert.match(notas, /CSV/);
  assert.doesNotMatch(notas, /Enlace: \r?\n/);
});

const manaboxDe = ({ attachments }) => attachments.find(({ filename }) => filename.startsWith('manabox-'));

// mtginvestor lee de el la version, el estado y el idioma de cada carta.
test('el csv del cliente viaja adjunto, con todas sus columnas', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  const cabecera = `${CABECERA},Condition,Language`;
  const carta = '"Yomiji, Who Bars the Way",CHK,Champions of Kamigawa,51,etched,rare,1,7,00000000-0000-4000-8000-000000000007,0.10,good,ja';
  await enviar(puerto, `\uFEFF${[cabecera, carta].join('\r\n')}\r\n`);

  const adjunto = manaboxDe(correos[0]);
  assert.equal(adjunto.filename, 'manabox-Ivan-Perez.csv');
  assert.match(adjunto.contentType, /text\/csv/);
  assert.equal(adjunto.content, `\uFEFF${[cabecera, carta].join('\r\n')}`);
});

test('el csv del cliente no puede ejecutar formulas al abrirlo', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  await enviar(puerto, [CABECERA, fila(1).replace('Carta 1', '"=HYPERLINK(""x"")"')].join('\r\n'));

  assert.match(manaboxDe(correos[0]).content, /\r\n"'=HYPERLINK\(""x""\)",M19,/);
});

test('las notas avisan de quitar el csv del cliente antes de reenviar', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  await enviar(puerto, [CABECERA, fila(1)].join('\r\n'));

  const notas = correos[0].text.slice(0, correos[0].text.indexOf('FIN DE LAS NOTAS'));
  assert.match(notas, /Quita .*manabox-Ivan-Perez\.csv/);
});

// Los 3 MB del formulario son el unico tope: 12.000 cartas pasan del que habia.
test('una coleccion de 12.000 cartas distintas se acepta en un solo correo', async (t) => {
  const { puerto, correos, leads, cerrar } = await arrancar();
  t.after(cerrar);

  const respuesta = await enviar(puerto, [CABECERA, ...Array.from({ length: 12000 }, (_, i) => fila(i))].join('\r\n'));

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
  assert.equal(leads.length, 1);
  assert.match(correos[0].text, /12000 cartas, 12000 distintas/);
  assert.equal(manaboxDe(correos[0]).content.split('\r\n').length, 12001);
});

test('10.000 cartas distintas con todas las columnas caben en el formulario', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  const cabecera = `${CABECERA},Misprint,Altered,Signed,Condition,Language,Proxy,Purchase price currency,Added`;
  const filas = Array.from({ length: 10000 }, (_, i) => `${fila(i)},false,false,false,near_mint,es,false,EUR,2025-02-11T05:37:55.398Z`);
  const respuesta = await enviar(puerto, [cabecera, ...filas].join('\r\n'));

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
});

// El buzon es la unica copia de la lista: si el correo no sale, el visitante tiene que saberlo.
test('si el correo no sale, el visitante lo sabe y no se cuenta el lead', async (t) => {
  const { puerto, leads, cerrar } = await arrancar({ enviarAviso: async () => { throw new Error('SMTP caido'); } });
  t.after(cerrar);

  const respuesta = await enviar(puerto, [CABECERA, fila(1)].join('\r\n'));

  assert.equal(respuesta.status, 500);
  assert.match(await respuesta.text(), /No se ha podido enviar/);
  assert.equal(leads.length, 0);
});

test('la confirmacion dice que la lista ha llegado y que el presupuesto viene despues', async (t) => {
  const { puerto, cerrar } = await arrancar();
  t.after(cerrar);

  const html = await (await fetch(`http://127.0.0.1:${puerto}/presupuesto-manabox/recibido`)).text();
  assert.match(html, /Hemos recibido tu colección/);
  assert.match(html, /en breve/);
});

test('el mismo correo en mayusculas tampoco se salta el limite con un csv', async (t) => {
  const { puerto, cerrar } = await arrancar();
  t.after(cerrar);

  const csv = [CABECERA, fila(1)].join('\r\n');
  for (let i = 0; i < 5; i += 1) await enviar(puerto, csv);

  assert.equal((await enviar(puerto, csv, { email: 'IVAN@correo.com' })).status, 429);
});

// El navegador ya frena el fichero antes, pero sin javascript o con un csv que crece mucho al
// codificarlo llega aqui, y la pagina de error general no decia que hacer.
test('un envio que pasa del tope del formulario explica como mandar la lista', async (t) => {
  const { puerto, correos, cerrar } = await arrancar();
  t.after(cerrar);

  const respuesta = await enviar(puerto, 'a'.repeat(3 * 1024 * 1024 + 1));
  const html = await respuesta.text();

  assert.equal(respuesta.status, 413);
  assert.match(html, /demasiado grande\. Escribe a contacto@cartasmagic\.es/);
  assert.match(html, /class="lead-form"/);
  assert.equal(correos.length, 0);
});
