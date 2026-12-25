// Los datos del formulario van arriba del todo en el cuerpo, entre dos lineas que marcan lo
// que hay que borrar antes de reenviar. Antes viajaban como adjunto, pero asi habia que abrir
// un fichero para leer lo que escribe el cliente.
const { PASOS_REENVIO, NOTAS_INTERNAS } = require('./textos-correo');

// Solo se deja pasar lo que puede ir dentro de un nombre de fichero sin dar problemas. La NFD
// separa la tilde de su letra, asi que hay que quitarla antes: si no, "Rodríguez" se partia en
// "Rodri-guez" al convertir la tilde suelta en guion.
const nombreDeFichero = (texto, siVacio) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || siVacio;

// La direccion ocupa varias lineas, asi que se sangra debajo de su etiqueta en vez de ir
// pegada a ella.
const bloqueDireccion = (direccion) => [
  NOTAS_INTERNAS.direccion,
  ...direccion.texto.split('\n').map((l) => `  ${l.trim()}`),
  ...(direccion.pareceIncompleta ? [`  ${NOTAS_INTERNAS.direccionIncompleta}`] : []),
  ...(direccion.tieneOtroCodigoPostal ? [`  ${NOTAS_INTERNAS.otroCodigoPostal}`] : [])
];

// El orden es el del reenvio: lo que se puede olvidar del todo va antes que lo que se ve al
// escribir. Solo se listan los pasos que aplican, para que ninguno se lea en balde.
const bloquePasos = ({ csv, manabox, direccion, asuntoCliente }) => [
  PASOS_REENVIO.inicio,
  '',
  PASOS_REENVIO.titulo,
  ...[
    ...PASOS_REENVIO.pasos,
    PASOS_REENVIO.borrarNotas,
    ...(manabox ? [PASOS_REENVIO.quitarManabox(manabox)] : []),
    ...(csv ? [PASOS_REENVIO.quitarCsv(csv)] : []),
    ...(direccion ? [PASOS_REENVIO.adjuntarEtiqueta] : [])
  ].map((paso, i) => `  ${i + 1}. ${paso}`),
  '',
  PASOS_REENVIO.asunto,
  asuntoCliente,
  '',
  PASOS_REENVIO.separador,
  ''
];

const componerNotas = ({ nombre, lineas, direccion, mensaje, csv, manabox, asuntoCliente }) => [
  ...bloquePasos({ csv, manabox, direccion, asuntoCliente }),
  NOTAS_INTERNAS.titulo,
  '',
  `${NOTAS_INTERNAS.nombre} ${nombre}`,
  ...lineas,
  ...(direccion ? bloqueDireccion(direccion) : []),
  `${NOTAS_INTERNAS.diceCliente} ${mensaje || NOTAS_INTERNAS.sinMensaje}`,
  '',
  PASOS_REENVIO.fin
].join('\n');

module.exports = { componerNotas, bloqueDireccion, nombreDeFichero };
