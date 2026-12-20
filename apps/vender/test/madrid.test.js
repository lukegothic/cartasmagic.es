const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const montarRutas = require('../routes/main');

const PUBLICO = path.join(__dirname, '../public');
const RUTA = '/vender-cartas-magic-madrid';

const pedir = async (ruta) => {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '../views'));
  app.use(require('express-ejs-layouts'));
  montarRutas(app);
  const servidor = app.listen(0);
  await new Promise((listo) => servidor.once('listening', listo));
  try {
    const respuesta = await fetch(`http://127.0.0.1:${servidor.address().port}${ruta}`);
    return { status: respuesta.status, html: await respuesta.text() };
  } finally {
    await new Promise((listo) => servidor.close(listo));
  }
};

test('la pagina de Madrid se sirve, se indexa y lleva al formulario', async () => {
  const { status, html } = await pedir(RUTA);
  assert.equal(status, 200);
  assert.match(html, new RegExp(`<link rel="canonical" href="https://vendercartasmagic.es${RUTA}">`));
  assert.doesNotMatch(html, /noindex/);
  assert.match(html, /href="\/valoracion-cartas-magic" class="btn-mythic"/);
});

// Quien busca en Madrid espera una direccion a la que ir. Descubrir que no la hay despues de
// rellenar el formulario es un lead perdido.
test('avisa de que no hay tienda en Madrid', async () => {
  const { html } = await pedir(RUTA);
  assert.match(html, /no tenemos tienda en Madrid/i);
});

test('solo ensena testimonios de Madrid', async () => {
  const { html } = await pedir(RUTA);
  const ciudades = [...html.matchAll(/<figcaption><strong>[^<]*<\/strong>, (.*?) &middot;/g)].map(([, ciudad]) => ciudad);
  assert.ok(ciudades.length > 0);
  assert.ok(ciudades.every((ciudad) => ciudad === 'Madrid'));
});

test('los datos de schema.org son JSON valido', async () => {
  const { html } = await pedir(RUTA);
  const [, json] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(JSON.parse(json)['@graph'].some((nodo) => nodo['@type'] === 'FAQPage'));
});

test('se llega a ella desde la portada, el sitemap y el llm.txt', async () => {
  const { html } = await pedir('/');
  assert.ok(html.includes(`href="${RUTA}"`));
  ['sitemap.xml', 'llm.txt'].forEach((fichero) =>
    assert.ok(fs.readFileSync(path.join(PUBLICO, fichero), 'utf8').includes(RUTA), fichero)
  );
});
