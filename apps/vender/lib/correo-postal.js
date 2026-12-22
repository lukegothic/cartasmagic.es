const {
  envolver, escaparHtml, parrafo, firmaTexto, limitesPaquete,
  bloqueEtiqueta, bloqueEtiquetaTexto, plazoEtiqueta, plazoEtiquetaTexto,
  aprovecharCaja, aprovecharCajaTexto,
  pedirDireccion, pedirDireccionTexto
} = require('./correo-plantilla');
const { NOTAS_INTERNAS, PEDIR_DIRECCION, POSTAL } = require('./textos-correo');
const { componerNotas } = require('./notas');
const { lineaCodigoPostal, lugarCodigoPostal } = require('./codigo-postal');

const cuerpoHtml = ({ nombre, direccion, rangoCartas, limites }) => [
  parrafo(POSTAL.saludo(escaparHtml(nombre))),
  parrafo(POSTAL.intro),
  parrafo(POSTAL.proceso),
  direccion ? bloqueEtiqueta(limites) : pedirDireccion(),
  direccion ? '' : parrafo(PEDIR_DIRECCION.limite(limites.peso, limites.medidas)),
  plazoEtiqueta(),
  aprovecharCaja(rangoCartas)
].filter(Boolean).join('\n\n');

const cuerpoTexto = ({ nombre, direccion, rangoCartas, limites }) => [
  POSTAL.saludo(nombre),
  '',
  POSTAL.intro,
  '',
  POSTAL.proceso,
  '',
  direccion ? bloqueEtiquetaTexto(limites) : pedirDireccionTexto(),
  '',
  // Sin direccion el texto plano se quedaba sin los limites, que en html si van: el parrafo
  // siguiente habla del tamaño de la caja y necesita que este dicho antes.
  ...(direccion ? [] : [PEDIR_DIRECCION.limite(limites.peso, limites.medidas), '']),
  plazoEtiquetaTexto(),
  '',
  aprovecharCajaTexto(rangoCartas),
  '',
  ...firmaTexto()
].join('\n');

const notas = ({ nombre, email, volumen, mensaje, codigoPostal, direccion }) =>
  componerNotas({
    nombre,
    direccion,
    mensaje,
    asuntoCliente: POSTAL.asuntoCliente,
    lineas: [
      `${NOTAS_INTERNAS.correo} ${email}`,
      `${NOTAS_INTERNAS.codigoPostal} ${lineaCodigoPostal(codigoPostal)}`,
      `${NOTAS_INTERNAS.volumen} ${volumen.largo}`
    ]
  });

const asunto = ({ nombre, volumen, codigoPostal, direccion }) =>
  POSTAL.asunto({
    nombre,
    volumen: volumen.corto,
    donde: `, ${lugarCodigoPostal(codigoPostal)}`,
    conDireccion: Boolean(direccion)
  });

const componerCorreoPostal = (datos) => {
  const partes = { ...datos, limites: limitesPaquete(datos.rangoCartas) };

  return {
    subject: asunto(datos),
    replyTo: datos.email,
    text: `${notas(datos)}\n\n${cuerpoTexto(partes)}`,
    html: envolver(cuerpoHtml(partes), 'correo-postal-firma', notas(datos))
  };
};

module.exports = { componerCorreoPostal };
