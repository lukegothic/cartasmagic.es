// Cascaron comun de los correos que se reenvian al cliente. Arriba van las notas internas,
// que se borran al reenviar (ver notas.js), y debajo lo que el cliente debe leer.
//
// Aqui vive la maquetacion, no la prosa: el texto de los correos esta en textos-correo.js.
const { FIRMA, LIMITES_PAQUETE, PLAZO_ETIQUETA, APROVECHAR_CAJA, ETIQUETA, PEDIR_DIRECCION } = require('./textos-correo');

const escaparHtml = (texto) =>
  String(texto).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const euros = (valor) =>
  valor.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });

// La campaña la pone quien envuelve el correo: el enlace es el mismo en los dos, y sin
// ella no se sabria de cual sale la visita.
const firmaHtml = (campana) =>
  `  <p style="font-size:16px;margin:0;">${FIRMA.despedida}<br>${FIRMA.nombre}<br><a href="${FIRMA.url(campana)}" style="color:#f5901e;">${FIRMA.sitio}</a></p>`;

const firmaTexto = () => [FIRMA.despedida, FIRMA.nombre, FIRMA.sitio];

// Fuera de la tarjeta del cliente y en rojo, para que no se pueda reenviar sin verlo.
const notasHtml = (notas) =>
  `<div style="max-width:600px;margin:0 auto 24px;background:#fff;border:2px solid #c62828;border-radius:8px;padding:16px;font-family:monospace;font-size:13px;white-space:pre-wrap;">${escaparHtml(notas)}</div>`;

const envolver = (cuerpo, campana, notas) => `<!doctype html>
<html lang="es">
<body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#333;">
${notasHtml(notas)}
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;padding:32px;">
${cuerpo}

${firmaHtml(campana)}
</div>
</body>
</html>`;

const parrafo = (texto) => `  <p style="font-size:16px;line-height:1.5;margin:0 0 16px;">${texto}</p>`;

const lista = (puntos) =>
  `  <ul style="font-size:15px;line-height:1.7;margin:0 0 24px;padding-left:20px;">\n${puntos.map((p) => `    <li>${p}</li>`).join('\n')}\n  </ul>`;

const destacado = (contenido) =>
  `  <div style="background:#fff8e1;border:2px solid #f5901e;border-radius:8px;padding:24px;text-align:center;margin:0 0 24px;">\n${contenido}\n  </div>`;

// Recibe los rangos de volumen del formulario (lib/lead.js). Quien no sabe cuantas tiene va
// con la pequeña, que es la etiqueta normal.
const tamanoPaquete = (rangoCartas) => (rangoCartas === 'mas-1000' ? 'grande' : 'pequeno');

const limitesPaquete = (rangoCartas) => LIMITES_PAQUETE[tamanoPaquete(rangoCartas)];

const introCaja = (rangoCartas) =>
  tamanoPaquete(rangoCartas) === 'grande' ? APROVECHAR_CAJA.introGrande : APROVECHAR_CAJA.intro;

// Cuando el cliente ya ha dejado su direccion, el correo no se la vuelve a pedir: habla de la
// etiqueta como si viniese adjunta.
const bloqueEtiqueta = ({ peso, medidas }) => [
  parrafo(ETIQUETA.intro),
  lista(ETIQUETA.pasos),
  parrafo(ETIQUETA.seguimiento),
  parrafo(ETIQUETA.limite(peso, medidas))
].join('\n\n');

const bloqueEtiquetaTexto = ({ peso, medidas }) => [
  ETIQUETA.intro,
  ...ETIQUETA.pasos.map((p) => `  - ${p}`),
  '',
  ETIQUETA.seguimiento,
  '',
  ETIQUETA.limiteTexto(peso, medidas)
].join('\n');

// Va detras de los pasos del envio en las dos vias y tanto si la etiqueta viaja adjunta como
// si todavia se esta pidiendo la direccion: el cliente decide que mete en la caja en los cuatro
// casos. `extras` solo lo pasa ManaBox, donde el precio sale de una lista cerrada.
// Cierra el bloque logistico: detras del peso y las medidas, delante de la invitacion a
// llenar la caja. `conOferta` lo pasa ManaBox, donde ademas de la etiqueta caduca la cifra.
const plazoEtiqueta = (conOferta = false) =>
  parrafo(conOferta ? PLAZO_ETIQUETA.conOferta : PLAZO_ETIQUETA.etiqueta);

const plazoEtiquetaTexto = (conOferta = false) =>
  conOferta ? PLAZO_ETIQUETA.conOferta : PLAZO_ETIQUETA.etiqueta;

const aprovecharCaja = (rangoCartas, extras = '') =>
  [introCaja(rangoCartas), extras].filter(Boolean).map(parrafo).join('\n\n');

const aprovecharCajaTexto = (rangoCartas, extras = '') =>
  [introCaja(rangoCartas), extras].filter(Boolean).join('\n\n');

const pedirDireccion = () => parrafo(PEDIR_DIRECCION.html);

const pedirDireccionTexto = () => PEDIR_DIRECCION.texto;

module.exports = {
  envolver, escaparHtml, euros, parrafo, lista, destacado, firmaTexto, limitesPaquete,
  bloqueEtiqueta, bloqueEtiquetaTexto, plazoEtiqueta, plazoEtiquetaTexto,
  aprovecharCaja, aprovecharCajaTexto,
  pedirDireccion, pedirDireccionTexto
};
