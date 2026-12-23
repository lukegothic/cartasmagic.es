const fs = require('node:fs');
const path = require('node:path');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');
const { enlaceVender } = require('./enlaces');

// html: false escapa cualquier etiqueta que venga en el markdown. Las entradas las
// genera un proceso automatizado, asi que el cuerpo se trata como texto, no como HTML
// de confianza.
const md = new MarkdownIt({ html: false, linkify: true, typographer: false });

// Los enlaces a vender escritos dentro del markdown salen medidos con la campana del
// articulo, para no depender de que quien escribe se acuerde de ponerlos.
const VENDER = 'https://vendercartasmagic.es';

const PUBLICO = path.join(__dirname, '..', 'public');

const enlaceMedido = (md_, campana) => {
  const original =
    md_.renderer.rules.link_open ||
    ((tokens, i, opciones, env, self) => self.renderToken(tokens, i, opciones));

  return (tokens, i, opciones, env, self) => {
    const href = tokens[i].attrGet('href');
    if (href && href.startsWith(VENDER)) {
      tokens[i].attrSet('href', enlaceVender(href.slice(VENDER.length) || '/', campana));
      tokens[i].attrSet('rel', 'noopener');
    }
    return original(tokens, i, opciones, env, self);
  };
};

// El alt no vive en los atributos del token sino en sus hijos, asi que se delega en la
// regla original en vez de pintar el token a mano: hacerlo a mano deja las fotos sin
// texto alternativo.
const imagenOriginal = md.renderer.rules.image;

// Las guias comparativas llevan decenas de fotos a tamano completo. Sin la carga
// diferida el navegador se las trae todas antes de pintar la primera pantalla.
md.renderer.rules.image = (tokens, i, opciones, env, self) => {
  tokens[i].attrSet('loading', 'lazy');
  tokens[i].attrSet('decoding', 'async');
  return imagenOriginal(tokens, i, opciones, env, self);
};

// markdown-it envuelve cada imagen en su propio parrafo, asi que en el HTML el pie no
// va detras de la <img> sino detras del <p> que la contiene. Un selector img + p no casa
// nunca, y sin clase el pie se lee con el mismo cuerpo que el texto del articulo.
const esParrafoDeSoloImagen = (tokens, i) => {
  const contenido = tokens[i + 1];
  return (
    tokens[i].type === 'paragraph_open' &&
    contenido?.type === 'inline' &&
    contenido.children?.length > 0 &&
    contenido.children.every(
      (hijo) =>
        hijo.type === 'image' ||
        hijo.type === 'softbreak' ||
        (hijo.type === 'text' && hijo.content.trim() === '')
    )
  );
};

const imagenesDe = (tokens, i) => tokens[i + 1].children.filter(({ type }) => type === 'image');

const esFotoSinPublicar = (tokens, i, publico) =>
  esParrafoDeSoloImagen(tokens, i) &&
  imagenesDe(tokens, i).every((imagen) => {
    const src = imagen.attrGet('src');
    return src.endsWith('.pendiente.svg') && !fs.existsSync(path.join(publico, src));
  });

// .dockerignore deja los marcadores fuera de produccion. Alli la foto pendiente se omite
// con su pie, que sin la foto comenta algo que no se ve.
md.core.ruler.push('fotos_sin_publicar', ({ tokens, env }) => {
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    if (!esFotoSinPublicar(tokens, i, env.publico)) continue;
    const llevaPie =
      tokens[i + 3]?.type === 'paragraph_open' && !esParrafoDeSoloImagen(tokens, i + 3);
    tokens.splice(i, llevaPie ? 6 : 3);
  }
});

const parrafoOriginal =
  md.renderer.rules.paragraph_open ||
  ((tokens, i, opciones, env, self) => self.renderToken(tokens, i, opciones));

md.renderer.rules.paragraph_open = (tokens, i, opciones, env, self) => {
  // Un parrafo ocupa tres tokens, asi que i - 3 cae en la apertura del bloque anterior.
  // Que ademas se exija que sea un paragraph_open es lo que descarta las listas, las
  // tablas y los titulares, donde esa posicion la ocupa otro tipo de token.
  // Dos fotos seguidas no se comentan entre si: la segunda no es el pie de la primera.
  if (i >= 3 && esParrafoDeSoloImagen(tokens, i - 3) && !esParrafoDeSoloImagen(tokens, i)) {
    tokens[i].attrSet('class', 'pie-de-foto');
  }
  if (esParrafoDeSoloImagen(tokens, i) && imagenesDe(tokens, i).length > 1) {
    tokens[i].attrSet('class', 'comparacion');
  }
  return parrafoOriginal(tokens, i, opciones, env, self);
};

// El slug sale del nombre del fichero y acaba tal cual en la URL y en el canonical.
const SLUG_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// YAML convierte una fecha sin comillas en un Date, pero entrecomillada llega como
// cadena. El pipeline genera las dos formas, asi que se admiten ambas y se normaliza a
// YYYY-MM-DD, que es lo que esperan el atributo datetime y el sitemap.
const normalizarFecha = (fecha) => {
  if (fecha instanceof Date) {
    return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString().slice(0, 10);
  }
  if (typeof fecha !== 'string' || Number.isNaN(Date.parse(fecha))) return null;
  return fecha.slice(0, 10);
};

const formatearFecha = (fecha) =>
  new Date(fecha).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

// Devuelve null en vez de lanzar: una entrada a medio generar se descarta y el resto
// del blog sigue publicandose.
const leerEntrada = (directorio, fichero, publico) => {
  const slug = path.basename(fichero, '.md');
  if (!SLUG_VALIDO.test(slug)) return null;

  let data;
  let content;
  try {
    ({ data, content } = matter(fs.readFileSync(path.join(directorio, fichero), 'utf8')));
  } catch (err) {
    console.error(`Frontmatter invalido en ${fichero}, se descarta:`, err.message);
    return null;
  }

  const { titulo, descripcion, borrador, keywords } = data;
  const fecha = normalizarFecha(data.fecha);

  if (borrador) return null;
  if (!titulo || !descripcion || !fecha) return null;

  return {
    slug,
    titulo,
    descripcion,
    fecha,
    fechaLegible: formatearFecha(fecha),
    keywords: keywords || '',
    html: renderizar(content, `articulo-${slug}`, publico)
  };
};

// El renderizador se configura por articulo porque la campana cambia con el slug.
const renderizar = (texto, campana, publico) => {
  const anterior = md.renderer.rules.link_open;
  md.renderer.rules.link_open = enlaceMedido(md, campana);
  const html = md.render(texto, { publico });
  md.renderer.rules.link_open = anterior;
  return html;
};

const leerEntradas = (directorio, publico = PUBLICO) => {
  if (!fs.existsSync(directorio)) return [];

  return fs
    .readdirSync(directorio)
    .filter((fichero) => fichero.endsWith('.md'))
    .map((fichero) => leerEntrada(directorio, fichero, publico))
    .filter(Boolean)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
};

module.exports = { leerEntradas, formatearFecha };
