const {
  envolver, escaparHtml, parrafo, lista, destacado, firmaTexto, limitesPaquete,
  bloqueEtiqueta, bloqueEtiquetaTexto, plazoEtiqueta, plazoEtiquetaTexto,
  aprovecharCaja, aprovecharCajaTexto,
  pedirDireccion, pedirDireccionTexto
} = require('./correo-plantilla');
const { NOTAS_INTERNAS, APROVECHAR_CAJA, MANABOX } = require('./textos-correo');
const { componerManaboxCsv, copiarManaboxCsv } = require('./exportar-manabox');
const { contarDistintas } = require('./manabox-csv');
const { componerNotas, nombreDeFichero } = require('./notas');
const { rangoDeCartas } = require('./lead-confirmado');
const { lineaCodigoPostal, lugarCodigoPostal } = require('./codigo-postal');

const SEPARADOR = ' - ';

const cuerpoHtml = ({ lead, mazo, totalCartas, rangoCartas, limites }) => [
  parrafo(MANABOX.saludo(escaparHtml(lead.nombre))),
  parrafo(MANABOX.intro),
  destacado([
    `    <div style="font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#666;">${MANABOX.ofertaEtiqueta}</div>`,
    `    <div style="font-size:40px;font-weight:bold;color:#333;padding:8px 0;">${MANABOX.huecoOferta} €</div>`,
    `    <div style="font-size:14px;color:#666;">${MANABOX.cartas(totalCartas)}${mazo.nombre ? ` &middot; ${escaparHtml(mazo.nombre)}` : ''}</div>`
  ].join('\n')),
  parrafo(`<strong>${MANABOX.queIncluyeTitulo}</strong>`),
  lista(MANABOX.queIncluye),
  parrafo(MANABOX.confirmacion),
  parrafo(MANABOX.porQueBaja.intro),
  lista(MANABOX.porQueBaja.enlaces.map(({ texto, url }) => `<a href="${url}" style="color:#f5901e;">${texto}</a>`)),
  lead.direccion ? bloqueEtiqueta(limites) : pedirDireccion(),
  lead.direccion ? '' : parrafo(MANABOX.limite(limites.peso, limites.medidas)),
  plazoEtiqueta(true),
  aprovecharCaja(rangoCartas, APROVECHAR_CAJA.extras)
].filter(Boolean).join('\n\n');

const cuerpoTexto = ({ lead, mazo, totalCartas, rangoCartas, limites }) => [
  MANABOX.saludo(lead.nombre),
  '',
  MANABOX.intro,
  '',
  `    ${MANABOX.huecoOferta} EUR`,
  `    ${MANABOX.cartas(totalCartas)}${mazo.nombre ? ` - ${mazo.nombre}` : ''}`,
  '',
  `${MANABOX.queIncluyeTitulo}:`,
  ...MANABOX.queIncluye.map((p) => `  - ${p}`),
  '',
  MANABOX.confirmacionTexto,
  '',
  MANABOX.porQueBaja.intro,
  ...MANABOX.porQueBaja.enlaces.map(({ texto, url }) => `  - ${texto}: ${url}`),
  '',
  lead.direccion ? bloqueEtiquetaTexto(limites) : pedirDireccionTexto(),
  '',
  // Sin direccion el texto plano se quedaba sin los limites, que en html si van: el parrafo
  // siguiente habla del tamaño de la caja y necesita que este dicho antes.
  ...(lead.direccion ? [] : [MANABOX.limite(limites.peso, limites.medidas), '']),
  plazoEtiquetaTexto(true),
  '',
  aprovecharCajaTexto(rangoCartas, APROVECHAR_CAJA.extras),
  '',
  ...firmaTexto()
].join('\n');

const notas = ({ lead, mazo, totalCartas, distintas, manabox }) =>
  componerNotas({
    nombre: lead.nombre,
    direccion: lead.direccion,
    mensaje: lead.mensaje,
    manabox,
    asuntoCliente: MANABOX.asuntoCliente,
    lineas: [
      `${NOTAS_INTERNAS.correo} ${lead.email}`,
      `${NOTAS_INTERNAS.codigoPostal} ${lineaCodigoPostal(lead.codigoPostal)}`,
      lead.csv ? `${MANABOX.notas.origen} ${MANABOX.notas.csv}` : `${MANABOX.notas.enlace} ${lead.url}`,
      `${MANABOX.notas.mazo} ${[mazo.nombre, mazo.formato].filter(Boolean).join(SEPARADOR)}`,
      MANABOX.notas.tamano({ cartas: totalCartas, distintas })
    ]
  });

// mtginvestor abre los dos igual. El de un enlace se compone aqui, porque el mazo publico no trae
// fichero, y sale en near_mint e ingles: el mazo no guarda ni el estado ni el idioma.
const listaAdjunta = ({ lead, cartas }) => ({
  filename: `manabox-${nombreDeFichero(lead.nombre, 'cliente')}.csv`,
  content: lead.csv ? copiarManaboxCsv(lead.csv) : `\uFEFF${componerManaboxCsv(cartas, new Date())}`,
  contentType: 'text/csv; charset=utf-8'
});

const componerCorreoMazo = ({ lead, mazo, cartas }) => {
  const totalCartas = cartas.reduce((total, { cantidad }) => total + cantidad, 0);
  const rangoCartas = rangoDeCartas(totalCartas);
  const adjunto = listaAdjunta({ lead, cartas });
  const partes = { lead, mazo, totalCartas, rangoCartas, limites: limitesPaquete(rangoCartas) };
  const notasInternas = notas({ ...partes, distintas: contarDistintas(cartas), manabox: adjunto.filename });

  return {
    subject: MANABOX.asunto({
      nombre: lead.nombre,
      donde: ` (${lugarCodigoPostal(lead.codigoPostal)})`,
      cartas: totalCartas,
      conDireccion: Boolean(lead.direccion)
    }),
    replyTo: lead.email,
    text: `${notasInternas}\n\n${cuerpoTexto(partes)}`,
    html: envolver(cuerpoHtml(partes), 'correo-manabox-firma', notasInternas),
    attachments: [adjunto]
  };
};

module.exports = { componerCorreoMazo };
