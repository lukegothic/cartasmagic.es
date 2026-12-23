const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { leerEntradas, formatearFecha } = require('../lib/contenido');

// Cada caso trabaja sobre su propio directorio para que el orden de ejecucion no
// importe y los ficheros de un test no se cuelen en otro.
const conDirectorio = (ficheros) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-contenido-'));
  Object.entries(ficheros).forEach(([nombre, texto]) => {
    fs.writeFileSync(path.join(dir, nombre), texto);
  });
  return dir;
};

const ARTICULO = `---
titulo: Cómo saber cuánto vale una carta Magic
descripcion: Los siete factores que establecen el precio
fecha: 2026-09-05
---

## Los factores

El primero es la edición.
`;

test('lee una entrada con su frontmatter y su cuerpo en HTML', () => {
  const dir = conDirectorio({ 'valor-carta.md': ARTICULO });

  const [entrada] = leerEntradas(dir);

  assert.equal(entrada.slug, 'valor-carta');
  assert.equal(entrada.titulo, 'Cómo saber cuánto vale una carta Magic');
  assert.equal(entrada.descripcion, 'Los siete factores que establecen el precio');
  assert.equal(entrada.fecha, '2026-09-05');
  assert.match(entrada.html, /<h2>Los factores<\/h2>/);
});

test('ordena las entradas de la más reciente a la más antigua', () => {
  const dir = conDirectorio({
    'antigua.md': '---\ntitulo: Antigua\ndescripcion: d\nfecha: 2026-01-01\n---\n\nTexto.\n',
    'reciente.md': '---\ntitulo: Reciente\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'media.md': '---\ntitulo: Media\ndescripcion: d\nfecha: 2026-05-01\n---\n\nTexto.\n'
  });

  assert.deepEqual(
    leerEntradas(dir).map((e) => e.titulo),
    ['Reciente', 'Media', 'Antigua']
  );
});

test('descarta las entradas marcadas como borrador', () => {
  const dir = conDirectorio({
    'publicada.md': '---\ntitulo: Publicada\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'borrador.md': '---\ntitulo: Borrador\ndescripcion: d\nfecha: 2026-09-05\nborrador: true\n---\n\nTexto.\n'
  });

  assert.deepEqual(
    leerEntradas(dir).map((e) => e.titulo),
    ['Publicada']
  );
});

// El pipeline automatizado escribe estos ficheros sin supervision: una entrada a medio
// generar no puede tumbar el sitio entero ni publicarse con el titulo vacio.
test('descarta las entradas sin titulo, descripcion o fecha', () => {
  const dir = conDirectorio({
    'buena.md': '---\ntitulo: Buena\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'sin-titulo.md': '---\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'sin-fecha.md': '---\ntitulo: Sin fecha\ndescripcion: d\n---\n\nTexto.\n',
    'sin-descripcion.md': '---\ntitulo: Sin descripcion\nfecha: 2026-09-05\n---\n\nTexto.\n'
  });

  assert.deepEqual(
    leerEntradas(dir).map((e) => e.titulo),
    ['Buena']
  );
});

test('descarta las entradas con una fecha que no es una fecha', () => {
  const dir = conDirectorio({
    'mala.md': '---\ntitulo: Mala\ndescripcion: d\nfecha: pasado mañana\n---\n\nTexto.\n'
  });

  assert.deepEqual(leerEntradas(dir), []);
});

// Los slugs salen del nombre del fichero y acaban en la URL. Uno con caracteres raros
// produciria una URL que no coincide con su propio canonical.
test('descarta los ficheros cuyo nombre no sirve como slug', () => {
  const dir = conDirectorio({
    'slug-valido.md': '---\ntitulo: Valido\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'Slug Inválido.md': '---\ntitulo: Invalido\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n'
  });

  assert.deepEqual(
    leerEntradas(dir).map((e) => e.slug),
    ['slug-valido']
  );
});

test('ignora los ficheros que no son markdown', () => {
  const dir = conDirectorio({
    'articulo.md': '---\ntitulo: Articulo\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'notas.txt': 'Esto no es una entrada.',
    'borrador.md.bak': 'Ni esto.'
  });

  assert.equal(leerEntradas(dir).length, 1);
});

test('devuelve una lista vacia si el directorio no existe', () => {
  assert.deepEqual(leerEntradas(path.join(os.tmpdir(), 'no-existe-jamas')), []);
});

// El contenido lo genera un LLM: si un articulo trae HTML, se escapa en vez de pintarse.
test('escapa el HTML que venga dentro del markdown', () => {
  const dir = conDirectorio({
    'con-html.md': '---\ntitulo: Con HTML\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto <script>alert(1)</script> más texto.\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.ok(!entrada.html.includes('<script>'));
  assert.match(entrada.html, /&lt;script&gt;/);
});

// Un frontmatter con YAML invalido (dos puntos sin comillas, por ejemplo) no puede
// tumbar el blog entero: la entrada rota se descarta y las demas se publican.
test('descarta las entradas con el frontmatter roto sin arrastrar a las demas', () => {
  const dir = conDirectorio({
    'buena.md': '---\ntitulo: Buena\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n',
    'rota.md': '---\ntitulo: Estado: NM, LP\ndescripcion: d\nfecha: 2026-09-05\n---\n\nTexto.\n'
  });

  assert.deepEqual(
    leerEntradas(dir).map((e) => e.titulo),
    ['Buena']
  );
});

test('formatea la fecha en castellano', () => {
  assert.equal(formatearFecha('2026-09-05'), '5 de septiembre de 2026');
});

// Los enlaces a vender que se escriben dentro del markdown tienen que salir medidos
// igual que los de las plantillas, o el articulo que los lleve no se puede atribuir.
test('anade los parametros de medicion a los enlaces hacia vender', () => {
  const dir = conDirectorio({
    'valor.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      'Mira [la valoracion](https://vendercartasmagic.es/valoracion-cartas-magic).\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /utm_source=cartasmagic/);
  assert.match(entrada.html, /utm_campaign=articulo-valor/);
});

test('no toca los enlaces internos del propio hub', () => {
  const dir = conDirectorio({
    'a.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      'Ver [la otra guia](/blog/otra-guia).\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /href="\/blog\/otra-guia"/);
  assert.ok(!entrada.html.includes('utm_'));
});

// Las guias con fotos comparativas necesitan que la sintaxis de imagen de markdown
// llegue como <img>, aunque el renderizador escape el HTML que venga escrito a mano.
test('pinta las imagenes escritas con la sintaxis de markdown', () => {
  const dir = conDirectorio({
    'con-foto.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      '![Reverso de una carta autentica](/blog/con-foto/green-dot-real.jpg)\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /<img[^>]+src="\/blog\/con-foto\/green-dot-real\.jpg"/);
  assert.match(entrada.html, /alt="Reverso de una carta autentica"/);
});

// Una guia comparativa lleva decenas de fotos y pesa varios megas: sin carga diferida
// el navegador se las trae todas antes de pintar nada.
test('difiere la carga de las imagenes', () => {
  const dir = conDirectorio({
    'con-foto.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      '![Un reverso](/blog/con-foto/reverso.jpg)\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /loading="lazy"/);
  assert.match(entrada.html, /decoding="async"/);
});

// El pie de foto se distingue del cuerpo por una clase, no por ir detras de la imagen:
// markdown-it envuelve cada imagen en su propio parrafo, asi que un selector img + p no
// llega a casar nunca y el pie se lee como texto normal.
test('marca como pie de foto el parrafo que sigue a una imagen', () => {
  const dir = conDirectorio({
    'con-foto.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      '![Un reverso](/blog/con-foto/reverso.jpg)\n\n' +
      '**Auténtica.** Pesa 1,76 gramos.\n\n' +
      'Este parrafo ya no es un pie de foto.\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /<p class="pie-de-foto"><strong>Auténtica\.<\/strong>/);
  assert.match(entrada.html, /<p>Este parrafo ya no es un pie de foto\.<\/p>/);
});

// Un parrafo de texto corriente que caiga justo antes de una imagen no es su pie.
test('no marca como pie el parrafo que precede a una imagen', () => {
  const dir = conDirectorio({
    'con-foto.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      'Texto que introduce la foto.\n\n' +
      '![Un reverso](/blog/con-foto/reverso.jpg)\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /<p>Texto que introduce la foto\.<\/p>/);
});

// Dos fotos seguidas, sin pie entre ellas: la segunda es una foto, no el pie de la
// primera. Sin esta comprobacion la imagen se lleva la clase del pie.
test('no marca como pie una imagen que sigue a otra imagen', () => {
  const dir = conDirectorio({
    'dos-fotos.md':
      '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n' +
      '![Primera](/blog/dos-fotos/1.jpg)\n\n' +
      '![Segunda](/blog/dos-fotos/2.jpg)\n\n' +
      'Pie de la segunda.\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.ok(!/<p class="pie-de-foto"><img[^>]+2\.jpg/.test(entrada.html));
  assert.match(entrada.html, /<p class="pie-de-foto">Pie de la segunda\.<\/p>/);
});

const CABECERA = '---\ntitulo: T\ndescripcion: d\nfecha: 2026-09-05\n---\n\n';

const FOTO_PENDIENTE =
  CABECERA +
  'Antes.\n\n![Una foto](/blog/a/foto.pendiente.svg)\n\nPie de la foto.\n\nDespues.\n';

// El marcador no llega a produccion, asi que alli su etiqueta pinta una imagen rota con un
// pie que comenta algo que no se ve.
test('omite la foto pendiente y su pie cuando el marcador no esta publicado', () => {
  const [entrada] = leerEntradas(conDirectorio({ 'a.md': FOTO_PENDIENTE }), conDirectorio({}));

  assert.equal(entrada.html, '<p>Antes.</p>\n<p>Despues.</p>\n');
});

test('no se lleva el titular que sigue a una foto pendiente sin pie', () => {
  const dir = conDirectorio({
    'a.md': CABECERA + '![Una foto](/blog/a/foto.pendiente.svg)\n\n## Titular\n\nTexto.\n'
  });

  const [entrada] = leerEntradas(dir, conDirectorio({}));

  assert.equal(entrada.html, '<h2>Titular</h2>\n<p>Texto.</p>\n');
});

test('enseña la foto pendiente cuando el marcador existe', () => {
  const publico = conDirectorio({});
  fs.mkdirSync(path.join(publico, 'blog', 'a'), { recursive: true });
  fs.writeFileSync(path.join(publico, 'blog', 'a', 'foto.pendiente.svg'), '<svg/>');

  const [entrada] = leerEntradas(conDirectorio({ 'a.md': FOTO_PENDIENTE }), publico);

  assert.match(entrada.html, /foto\.pendiente\.svg/);
  assert.match(entrada.html, /<p class="pie-de-foto">Pie de la foto\.<\/p>/);
});

test('dos imagenes en el mismo parrafo son una comparacion y conservan su pie', () => {
  const dir = conDirectorio({
    'a.md': CABECERA + '![Una](/blog/a/1.webp)\n![Otra](/blog/a/2.webp)\n\nPie de las dos.\n'
  });

  const [entrada] = leerEntradas(dir);

  assert.match(entrada.html, /<p class="comparacion"><img[^>]+1\.webp[^>]+>\s*<img[^>]+2\.webp/);
  assert.match(entrada.html, /<p class="pie-de-foto">Pie de las dos\.<\/p>/);
});

// Una entrada que no se lee se descarta sin avisar y su URL pasa a dar 404 en produccion.
test('publica todos los articulos del directorio de contenido real', () => {
  const directorio = path.join(__dirname, '..', 'content');
  const ficheros = fs.readdirSync(directorio).filter((f) => f.endsWith('.md'));
  const publicados = leerEntradas(directorio).map(({ slug }) => `${slug}.md`);
  assert.deepStrictEqual(publicados.sort(), ficheros.sort());
});
