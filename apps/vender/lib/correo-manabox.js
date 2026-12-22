const {
  envolver, escaparHtml, euros, parrafo, lista, destacado, firmaTexto, limitesPaquete,
  bloqueEtiqueta, bloqueEtiquetaTexto, plazoEtiqueta, plazoEtiquetaTexto,
  aprovecharCaja, aprovecharCajaTexto,
  pedirDireccion, pedirDireccionTexto
} = require('./correo-plantilla');
const { NOTAS_INTERNAS, APROVECHAR_CAJA, MANABOX } = require('./textos-correo');
const { calcularPresupuesto } = require('./presupuesto');
const { componerDesgloseCsv } = require('./desglose');
const { copiarManaboxCsv } = require('./exportar-manabox');
const { componerNotas, nombreDeFichero } = require('./notas');
const { rangoDeCartas } = require('./lead-confirmado');
const { lineaCodigoPostal, lugarCodigoPostal } = require('./codigo-postal');

const SEPARADOR = ' - ';

const cuerpoHtml = ({ lead, mazo, presupuesto, rangoCartas, limites }) => [
  parrafo(MANABOX.saludo(escaparHtml(lead.nombre))),
  parrafo(MANABOX.intro),
  destacado([
    `    <div style="font-size:13px;text-transform:uppercase;letter-spacing:1px;color:#666;">${MANABOX.ofertaEtiqueta}</div>`,
    `    <div style="font-size:40px;font-weight:bold;color:#333;padding:8px 0;">${euros(presupuesto.oferta)} €</div>`,
    `    <div style="font-size:14px;color:#666;">${MANABOX.cartas(presupuesto.totalCartas)}${mazo.nombre ? ` &middot; ${escaparHtml(mazo.nombre)}` : ''}</div>`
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

const cuerpoTexto = ({ lead, mazo, presupuesto, rangoCartas, limites }) => [
  MANABOX.saludo(lead.nombre),
  '',
  MANABOX.intro,
  '',
  `    ${euros(presupuesto.oferta)} EUR`,
  `    ${MANABOX.cartas(presupuesto.totalCartas)}${mazo.nombre ? ` - ${mazo.nombre}` : ''}`,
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

const notas = ({ lead, mazo, presupuesto, csv, manabox }) =>
  componerNotas({
    nombre: lead.nombre,
    direccion: lead.direccion,
    mensaje: lead.mensaje,
    csv,
    manabox,
    asuntoCliente: MANABOX.asuntoCliente,
    lineas: [
      `${NOTAS_INTERNAS.correo} ${lead.email}`,
      `${NOTAS_INTERNAS.codigoPostal} ${lineaCodigoPostal(lead.codigoPostal)}`,
      mazo.esCsv ? `${MANABOX.notas.origen} ${MANABOX.notas.csv}` : `${MANABOX.notas.enlace} ${lead.url}`,
      `${MANABOX.notas.mazo} ${[mazo.nombre, mazo.formato].filter(Boolean).join(SEPARADOR)}`,
      `${MANABOX.notas.mercado} ${euros(presupuesto.valorMercado)} EUR${SEPARADOR}${MANABOX.notas.sePaga(Math.round((presupuesto.oferta / presupuesto.valorMercado) * 100))}`,
      `${MANABOX.notas.foils} ${presupuesto.totalFoils}`,
      ...(presupuesto.costeEnvio > 0 ? [`${MANABOX.notas.envio} ${euros(presupuesto.costeEnvio)} EUR`] : []),
      ...(presupuesto.bajoMinimo ? [MANABOX.notas.bajoMinimo] : []),
      `${MANABOX.notas.desglose} ${presupuesto.tramos.filter(({ cartas }) => cartas > 0).map(({ etiqueta, cartas, oferta }) => `${etiqueta}: ${cartas} a ${euros(oferta)} EUR`).join(SEPARADOR)}`
    ]
  });

const componerCorreoMazo = ({ lead, mazo, cartas, entorno = process.env }) => {
  const presupuesto = calcularPresupuesto(cartas, entorno);
  const csv = `desglose-${nombreDeFichero(lead.nombre, 'presupuesto')}.csv`;
  // Con un enlace no hace falta: el mazo se vuelve a descargar desde las notas.
  const manabox = lead.csv ? `manabox-${nombreDeFichero(lead.nombre, 'cliente')}.csv` : null;
  const rangoCartas = rangoDeCartas(presupuesto.totalCartas);
  const partes = { lead, mazo, presupuesto, rangoCartas, limites: limitesPaquete(rangoCartas) };
  const notasInternas = notas({ ...partes, csv, manabox });

  return {
    subject: MANABOX.asunto({
      nombre: lead.nombre,
      donde: ` (${lugarCodigoPostal(lead.codigoPostal)})`,
      oferta: euros(presupuesto.oferta),
      bajoMinimo: presupuesto.bajoMinimo,
      conDireccion: Boolean(lead.direccion)
    }),
    replyTo: lead.email,
    text: `${notasInternas}\n\n${cuerpoTexto(partes)}`,
    html: envolver(cuerpoHtml(partes), 'correo-manabox-firma', notasInternas),
    attachments: [
      {
        filename: csv,
        content: componerDesgloseCsv(cartas, entorno),
        contentType: 'text/csv; charset=utf-8'
      },
      ...(manabox ? [{
        filename: manabox,
        content: copiarManaboxCsv(lead.csv),
        contentType: 'text/csv; charset=utf-8'
      }] : [])
    ]
  };
};

module.exports = { componerCorreoMazo };
