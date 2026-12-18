const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { componerConteo } = require('../lib/conteo-formulario');

// Los pasos del formulario contados sin cookies (#20). Cuentan a todo el que visita, haya
// aceptado o no, asi que no pueden llevar nada que identifique a nadie: ni ip, ni user
// agent, ni lo que se escribe. Solo el paso, el formulario, el campo y si es movil.

const MOVIL = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ESCRITORIO = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

const contar = (datos, userAgent = ESCRITORIO) => componerConteo({ datos, userAgent, clientId: 'id-aleatorio' });

test('la visita al formulario sale con el sufijo _srv, el formulario y el dispositivo', () => {
  assert.deepEqual(contar({ evento: 'ver_formulario', formulario: 'valoracion' }, MOVIL), {
    client_id: 'id-aleatorio',
    events: [{ name: 'ver_formulario_srv', params: { formulario: 'valoracion', dispositivo: 'mobile' } }]
  });
});

test('empezar lleva el primer campo y abandonar el ultimo', () => {
  assert.deepEqual(contar({ evento: 'empezar_formulario', formulario: 'manabox', campo: 'url' }).events[0], {
    name: 'empezar_formulario_srv',
    params: { formulario: 'manabox', dispositivo: 'desktop', primer_campo: 'url' }
  });
  assert.deepEqual(contar({ evento: 'abandonar_formulario', formulario: 'valoracion', campo: 'volumen' }).events[0], {
    name: 'abandonar_formulario_srv',
    params: { formulario: 'valoracion', dispositivo: 'desktop', ultimo_campo: 'volumen' }
  });
});

test('el intento de envio lleva si el formulario era valido', () => {
  assert.deepEqual(contar({ evento: 'intento_envio', formulario: 'valoracion', valido: 'true' }).events[0].params, {
    formulario: 'valoracion', dispositivo: 'desktop', valido: 'true'
  });
  assert.equal(contar({ evento: 'intento_envio', formulario: 'valoracion', valido: 'false' }).events[0].params.valido, 'false');
});

// El endpoint es publico: lo que no sea uno de los valores conocidos no llega a GA4, o
// cualquiera podria llenar la propiedad de eventos y dimensiones inventadas.
test('rechaza eventos, formularios y campos que no conoce', () => {
  assert.equal(contar({ evento: 'generate_lead', formulario: 'valoracion' }), null);
  assert.equal(contar({ evento: 'ver_formulario', formulario: 'contacto' }), null);
  assert.equal(contar({ evento: 'empezar_formulario', formulario: 'valoracion', campo: 'url' }), null);
  assert.equal(contar({ evento: 'empezar_formulario', formulario: 'manabox', campo: 'volumen' }), null);
  assert.equal(contar({ evento: 'abandonar_formulario', formulario: 'manabox' }), null);
  assert.equal(contar({ evento: 'intento_envio', formulario: 'manabox', valido: 'quizas' }), null);
  assert.equal(contar({}), null);
});

test('acepta todos los campos de cada formulario', () => {
  ['volumen', 'codigoPostal', 'nombre', 'email', 'direccion', 'mensaje'].forEach((campo) =>
    assert.ok(contar({ evento: 'empezar_formulario', formulario: 'valoracion', campo }), campo));
  ['url', 'csv', 'codigoPostal', 'nombre', 'email', 'direccion', 'mensaje'].forEach((campo) =>
    assert.ok(contar({ evento: 'abandonar_formulario', formulario: 'manabox', campo }), campo));
});

test('no cuenta a los bots ni a quien llega sin user agent', () => {
  const datos = { evento: 'ver_formulario', formulario: 'valoracion' };
  assert.equal(contar(datos, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), null);
  assert.equal(contar(datos, 'Mozilla/5.0 AppleWebKit/537.36 HeadlessChrome/131.0'), null);
  assert.equal(contar(datos, ''), null);
  assert.equal(componerConteo({ datos, userAgent: undefined, clientId: 'x' }), null);
});

test('un Android cuenta como movil', () => {
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
  assert.equal(contar({ evento: 'ver_formulario', formulario: 'manabox' }, android).events[0].params.dispositivo, 'mobile');
});

// Ruta: contesta sin esperar a GA4 y solo le manda lo que ha compuesto.
const stubModule = (relativePath, exports) => {
  const resolved = require.resolve(relativePath);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

const arrancar = async (enviarEvento) => {
  stubModule('../lib/ga4-servidor', { enviarEventoGa4: enviarEvento });
  delete require.cache[require.resolve('../routes/main')];
  const express = require('express');
  const expressLayouts = require('express-ejs-layouts');

  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(expressLayouts);
  app.use(express.urlencoded({ extended: false }));
  require('../routes/main')(app);

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    cerrar: () => new Promise((resolve) => server.close(resolve))
  };
};

// Lo mismo que manda navigator.sendBeacon con un URLSearchParams.
const mandar = (url, campos, userAgent = MOVIL) =>
  fetch(`${url}/conteo-formulario`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': userAgent },
    body: new URLSearchParams(campos)
  });

test('el endpoint manda a GA4 el paso contado y contesta 204', async (t) => {
  const eventos = [];
  const { url, cerrar } = await arrancar(async (cuerpo) => { eventos.push(cuerpo); });
  t.after(cerrar);

  const respuesta = await mandar(url, { evento: 'empezar_formulario', formulario: 'valoracion', campo: 'volumen' });

  assert.equal(respuesta.status, 204);
  assert.equal(eventos.length, 1);
  assert.deepEqual(eventos[0].events, [{
    name: 'empezar_formulario_srv',
    params: { formulario: 'valoracion', dispositivo: 'mobile', primer_campo: 'volumen' }
  }]);
  assert.doesNotMatch(JSON.stringify(eventos[0]), /127\.0\.0\.1|iPhone|Mozilla/);
});

test('el endpoint rechaza lo que no conoce sin llamar a GA4', async (t) => {
  const eventos = [];
  const { url, cerrar } = await arrancar(async (cuerpo) => { eventos.push(cuerpo); });
  t.after(cerrar);

  const respuesta = await mandar(url, { evento: 'inventado', formulario: 'valoracion' });

  assert.equal(respuesta.status, 400);
  assert.equal(eventos.length, 0);
});

test('el endpoint no llama a GA4 para un bot', async (t) => {
  const eventos = [];
  const { url, cerrar } = await arrancar(async (cuerpo) => { eventos.push(cuerpo); });
  t.after(cerrar);

  const respuesta = await mandar(url, { evento: 'ver_formulario', formulario: 'valoracion' }, 'Googlebot/2.1');

  assert.equal(respuesta.status, 204);
  assert.equal(eventos.length, 0);
});

test('cada paso contado lleva un client_id distinto', async (t) => {
  const eventos = [];
  const { url, cerrar } = await arrancar(async (cuerpo) => { eventos.push(cuerpo); });
  t.after(cerrar);

  await mandar(url, { evento: 'ver_formulario', formulario: 'valoracion' });
  await mandar(url, { evento: 'ver_formulario', formulario: 'valoracion' });

  assert.notEqual(eventos[0].client_id, eventos[1].client_id);
});

test('el endpoint contesta sin esperar a GA4', async (t) => {
  const { url, cerrar } = await arrancar(() => new Promise(() => {}));
  t.after(cerrar);

  const respuesta = await mandar(url, { evento: 'ver_formulario', formulario: 'manabox' });

  assert.equal(respuesta.status, 204);
});

// Navegador: el partial manda cada paso al endpoint para todo el mundo, sin depender de
// gtag, y sin tocar cookies ni almacenamiento del navegador.
test('el partial de medicion cuenta los pasos con sendBeacon y sin almacenamiento', () => {
  const partial = fs.readFileSync(path.join(__dirname, '../views/partials/medicion-embudo.ejs'), 'utf8');
  assert.match(partial, /navigator\.sendBeacon\('\/conteo-formulario'/);
  assert.doesNotMatch(partial, /document\.cookie|localStorage|sessionStorage/);
  assert.doesNotMatch(partial, /!form \|\| typeof gtag/, 'sin gtag tambien se cuenta');
});
