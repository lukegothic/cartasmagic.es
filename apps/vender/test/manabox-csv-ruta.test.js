const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// El csv recorre el camino de verdad del formulario de ManaBox: se lee, se le ponen precios y
// sale el mismo correo de presupuesto que con un enlace. Scryfall y el correo se sustituyen
// en la cache de modulos para no salir a la red.
const sustituir = (modulo, exports) => {
  const ruta = require.resolve(modulo);
  require.cache[ruta] = { id: ruta, filename: ruta, loaded: true, exports };
};

const arrancar = async ({ ponerPrecios, enviarAviso = async () => {} }) => {
  const correos = [];
  const leads = [];
  sustituir('../lib/mailer', { enviarAviso: async (correo) => { await enviarAviso(correo); correos.push(correo); } });
  sustituir('../lib/ga4-servidor', { enviarEventoGa4: (evento) => { leads.push(evento); } });
  sustituir('../lib/scryfall-precios', { ponerPrecios });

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

const veinteEuros = async (cartas) => cartas.map((carta) => ({ ...carta, precio: 20 }));

test('un csv de ManaBox recibe el presupuesto por correo como un enlace', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  const respuesta = await enviar(puerto, [CABECERA, fila(1), fila(2)].join('\r\n'));

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
  // Dos cartas de 20 EUR en el tramo premium: 20 x 0,85 x 70 % cada una, menos el envio.
  assert.match(correos[0].subject, /Presupuesto para Iván Pérez .*: 18,80 EUR/);
  assert.match(correos[0].text, /2 cartas/);
});

test('una coleccion grande cabe en el envio del formulario', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  const filas = Array.from({ length: 1500 }, (_, i) => fila(i));
  const respuesta = await enviar(puerto, [CABECERA, ...filas].join('\r\n'));

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
});

test('un fichero que no es de ManaBox vuelve al formulario con su aviso', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  const respuesta = await enviar(puerto, 'Carta;Cantidad\r\nShock;1');

  assert.equal(respuesta.status, 400);
  assert.match(await respuesta.text(), /CSV de ManaBox/);
  assert.equal(correos.length, 0);
});

test('si Scryfall no responde, el formulario lo dice y no sale ningun correo', async (t) => {
  const caido = async () => { throw Object.assign(new Error('PRECIOS_NO_DISPONIBLES'), { code: 'PRECIOS_NO_DISPONIBLES' }); };
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: caido });
  t.after(cerrar);

  const respuesta = await enviar(puerto, [CABECERA, fila(1)].join('\r\n'));

  assert.equal(respuesta.status, 503);
  assert.match(await respuesta.text(), /precios/);
  assert.equal(correos.length, 0);
});

test('las notas internas dicen que la lista llego en csv', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  await enviar(puerto, [CABECERA, fila(1)].join('\r\n'));

  const notas = correos[0].text.slice(0, correos[0].text.indexOf('FIN DE LAS NOTAS'));
  assert.match(notas, /CSV/);
  assert.doesNotMatch(notas, /Enlace: \r?\n/);
});

const manaboxDe = ({ attachments }) => attachments.find(({ filename }) => filename.startsWith('manabox-'));

// El desglose no lleva ni la version ni el estado ni el idioma de cada carta: sin el fichero
// del cliente, mtginvestor tiene que adivinarlos.
test('el csv del cliente viaja adjunto, con todas sus columnas', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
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
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  await enviar(puerto, [CABECERA, fila(1).replace('Carta 1', '"=HYPERLINK(""x"")"')].join('\r\n'));

  assert.match(manaboxDe(correos[0]).content, /\r\n"'=HYPERLINK\(""x""\)",M19,/);
});

test('las notas avisan de quitar el csv del cliente antes de reenviar', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  await enviar(puerto, [CABECERA, fila(1)].join('\r\n'));

  const notas = correos[0].text.slice(0, correos[0].text.indexOf('FIN DE LAS NOTAS'));
  assert.match(notas, /Quita .*manabox-Ivan-Perez\.csv/);
});

// --- Listas grandes: se confirman antes de tener los precios ---

const lista = (total) => [CABECERA, ...Array.from({ length: total }, (_, i) => fila(i))].join('\r\n');

const esperarA = async (condicion) => {
  for (let i = 0; i < 200 && !condicion(); i += 1) await new Promise((listo) => setTimeout(listo, 10));
  assert.ok(condicion(), 'no llego a pasar a tiempo');
};

// Los precios no llegan hasta que el test los suelta, como un Scryfall que tarda minutos.
const preciosRetenidos = () => {
  let soltar;
  const espera = new Promise((listo) => { soltar = listo; });
  return { soltar: () => soltar(), ponerPrecios: async (cartas) => { await espera; return veinteEuros(cartas); } };
};

test('2.000 cartas distintas se valoran al momento, en un solo correo', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  const respuesta = await enviar(puerto, lista(2000));

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
  assert.match(correos[0].subject, /Presupuesto para/);
});

test('2.001 cartas distintas se confirman sin esperar a los precios', async (t) => {
  const { soltar, ponerPrecios } = preciosRetenidos();
  const { puerto, correos, leads, cerrar } = await arrancar({ ponerPrecios });
  t.after(cerrar);

  const respuesta = await enviar(puerto, lista(2001), { mensaje: 'Son de mi hermano' });

  assert.equal(respuesta.status, 303);
  assert.equal(correos.length, 1);
  const [aviso] = correos;
  assert.match(aviso.subject, /Lista grande de Iván Pérez/);
  assert.equal(aviso.replyTo, 'ivan@correo.com');
  assert.match(aviso.text, /ivan@correo\.com/);
  assert.match(aviso.text, /28001/);
  assert.match(aviso.text, /Son de mi hermano/);
  assert.match(aviso.text, /2001 cartas/);
  assert.equal(manaboxDe(aviso).content.split('\r\n').length, 2002);

  soltar();
  await esperarA(() => correos.length === 2);
  assert.match(correos[1].subject, /Presupuesto para Iván Pérez/);
  assert.equal(leads.length, 1);
});

test('10.000 cartas distintas con todas las columnas caben en el formulario', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  const cabecera = `${CABECERA},Misprint,Altered,Signed,Condition,Language,Proxy,Purchase price currency,Added`;
  const filas = Array.from({ length: 10000 }, (_, i) => `${fila(i)},false,false,false,near_mint,es,false,EUR,2025-02-11T05:37:55.398Z`);
  const respuesta = await enviar(puerto, [cabecera, ...filas].join('\r\n'));

  assert.equal(respuesta.status, 303);
  await esperarA(() => correos.length === 2);
});

test('por encima de 10.000 cartas distintas el formulario pide escribir', async (t) => {
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: veinteEuros });
  t.after(cerrar);

  const respuesta = await enviar(puerto, lista(10001));

  assert.equal(respuesta.status, 400);
  assert.match(await respuesta.text(), /demasiadas cartas distintas/);
  assert.equal(correos.length, 0);
});

test('si el aviso de una lista grande no sale, el visitante lo sabe y no se valora nada', async (t) => {
  let valoraciones = 0;
  const { puerto, leads, cerrar } = await arrancar({
    ponerPrecios: async (cartas) => { valoraciones += 1; return cartas; },
    enviarAviso: async () => { throw new Error('SMTP caido'); }
  });
  t.after(cerrar);

  const respuesta = await enviar(puerto, lista(2001));

  assert.equal(respuesta.status, 500);
  assert.equal(valoraciones, 0);
  assert.equal(leads.length, 0);
});

test('si los precios fallan despues de confirmar, llega un aviso y el servidor sigue en pie', async (t) => {
  const caido = async () => { throw Object.assign(new Error('PRECIOS_NO_DISPONIBLES'), { code: 'PRECIOS_NO_DISPONIBLES' }); };
  const { puerto, correos, cerrar } = await arrancar({ ponerPrecios: caido });
  t.after(cerrar);

  const respuesta = await enviar(puerto, lista(2001));

  assert.equal(respuesta.status, 303);
  await esperarA(() => correos.length === 2);
  assert.match(correos[1].subject, /Sin valorar.*Iván Pérez/);
  assert.equal(correos[1].replyTo, 'ivan@correo.com');
  assert.equal((await fetch(`http://127.0.0.1:${puerto}/presupuesto-manabox`)).status, 200);
});

// server.js cierra el proceso ante un rechazo sin atender: ni con el correo caido puede escaparse uno.
test('si tampoco sale el aviso del fallo, no queda ningun rechazo sin atender', async (t) => {
  const rechazos = [];
  const apuntar = (motivo) => rechazos.push(motivo);
  process.on('unhandledRejection', apuntar);
  t.after(() => process.off('unhandledRejection', apuntar));

  let envios = 0;
  const { puerto, cerrar } = await arrancar({
    ponerPrecios: veinteEuros,
    enviarAviso: async () => { envios += 1; if (envios > 1) throw new Error('SMTP caido'); }
  });
  t.after(cerrar);

  await enviar(puerto, lista(2001));
  await esperarA(() => envios === 3);
  await new Promise((listo) => setTimeout(listo, 20));
  assert.deepEqual(rechazos, []);
});
