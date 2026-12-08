const test = require('node:test');
const assert = require('node:assert');
const { construirIndice } = require('../lib/keywords');

// El indice se construye leyendo los ficheros reales del repo, asi que este test es el
// unico que se entera si una pagina cambia de sitio y el scanner se queda mirando donde
// ya no hay nada. Los demas tests le pasan paginas a mano y por eso no lo veian.
test('encuentra las paginas de los dos dominios, no solo los articulos del hub', () => {
  const { paginas } = construirIndice();
  const rutas = paginas.map(({ dominio, ruta }) => `${dominio}${ruta}`);

  for (const esperada of [
    'cartasmagic.es/',
    'cartasmagic.es/blog',
    'vendercartasmagic.es/',
    'vendercartasmagic.es/como-vender-cartas-magic',
    'vendercartasmagic.es/valoracion-cartas-magic',
    'vendercartasmagic.es/presupuesto-manabox'
  ]) {
    assert.ok(rutas.includes(esperada), `falta ${esperada} en el indice: ${rutas.join(', ')}`);
  }
});

test('cita el fichero donde de verdad se editan las keywords', () => {
  const { paginas } = construirIndice();
  const portada = paginas.find(({ dominio, ruta }) => dominio === 'vendercartasmagic.es' && ruta === '/');

  assert.equal(portada.fichero, 'apps/vender/lib/metadatos.js');
  const lineas = require('node:fs')
    .readFileSync(require('node:path').resolve(__dirname, '../../../', portada.fichero), 'utf8')
    .split('\n');
  assert.match(lineas[portada.numeroLinea - 1], /keywords:/);
});

test('las keywords de venta que ya estan declaradas no salen como huerfanas', () => {
  const { porKeyword } = construirIndice();

  for (const keyword of [
    'vender cartas',
    'donde vender cartas magic',
    'compra venta cartas magic',
    'vender cartas magic online',
    'tasar cartas magic',
    'valorar cartas magic'
  ]) {
    assert.ok(porKeyword.has(keyword), `${keyword} deberia tener pagina`);
  }
});

// Son de compra: declararlas en vender hacia que el informe pidiera reescribir la portada
// para gente que no quiere vender. Ver docs/reparto-keywords.md.
test('ninguna pagina declara las consultas de anuncio', () => {
  const { porKeyword } = construirIndice();

  for (const keyword of ['venta cartas magic', 'venta de cartas magic', 'venta magic', 'vendo cartas magic']) {
    assert.ok(!porKeyword.has(keyword), `${keyword} no deberia tener pagina`);
  }
});

// Sin la fecha de publicacion no hay forma de saber si una pagina existia durante la
// ventana que se esta midiendo, y el informe acaba proponiendo cambios sobre un articulo
// que Google todavia no habia rastreado.
test('los articulos del hub traen su fecha de publicacion', () => {
  const { paginas } = construirIndice();
  const articulo = paginas.find(
    ({ ruta }) => ruta === '/blog/que-colecciones-antiguas-valen-dinero'
  );

  assert.ok(articulo, 'no se ha encontrado el articulo en el indice');
  assert.equal(articulo.fecha, '2026-09-05');
});

// The Cooldown needs the text a Target holds today to tell when it changed.
test('every page carries its current title, description and visible copy', () => {
  const { paginas } = construirIndice();
  const portada = paginas.find(({ dominio, ruta }) => dominio === 'vendercartasmagic.es' && ruta === '/');
  const hub = paginas.find(({ dominio, ruta }) => dominio === 'cartasmagic.es' && ruta === '/');

  assert.match(portada.texto.title, /^Vender cartas Magic/);
  assert.match(portada.texto.description, /^Vende tu colecci/);
  assert.ok(portada.texto.copy.length > 100);
  assert.match(hub.texto.title, /\| CartasMagic\.es$/);
  assert.ok(hub.texto.description.length > 20);
});

test('an article carries its title, description and body', () => {
  const { paginas } = construirIndice();
  const articulo = paginas.find(({ ruta }) => ruta === '/blog/que-colecciones-antiguas-valen-dinero');

  assert.match(articulo.texto.title, / \| CartasMagic\.es$/);
  assert.ok(articulo.texto.description.length > 20);
  assert.ok(articulo.texto.copy.length > 200);
  assert.ok(!articulo.texto.copy.startsWith('---'));
});

test('the copy of an application page is read from the files that render it', () => {
  const { paginas } = construirIndice();
  const manabox = paginas.find(({ ruta }) => ruta === '/presupuesto-manabox');

  assert.deepEqual(manabox.ficherosCopy, [
    'apps/vender/views/presupuesto-manabox.ejs',
    'apps/vender/lib/textos.js'
  ]);
});
