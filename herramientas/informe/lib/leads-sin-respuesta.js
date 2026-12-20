const { seccion, tabla } = require('./formato');

// Los leads que llevan mas de dos dias sin respuesta. En diciembre de 2026 dos de los mas
// grandes esperaron 10 y 17 dias y los que se perdieron se callaron justo cuando caducaba
// la etiqueta de 5 dias. Este bloque saca la espera al informe para que no vuelva a pasar
// sin que nadie lo vea.
const HORAS_MAXIMAS = 48;
const HORA_MS = 3600 * 1000;

const minusculas = (direccion) => String(direccion ?? '').trim().toLowerCase();

const direcciones = (lista) => (lista ?? []).map(({ address }) => minusculas(address)).filter(Boolean);

const aMensaje = ({ envelope = {}, labels }) => {
  const [remitente = {}] = envelope.from ?? [];
  return {
    de: minusculas(remitente.address),
    nombreDe: remitente.name ?? '',
    para: [...direcciones(envelope.to), ...direcciones(envelope.cc)],
    responderA: direcciones(envelope.replyTo)[0] ?? null,
    fecha: new Date(envelope.date),
    asunto: envelope.subject ?? '',
    enBandeja: Boolean(labels?.has('\\Inbox'))
  };
};

// Dos formas de entrar un lead: el aviso que manda la web por cada formulario, que sale de
// una direccion propia hacia el buzon con el vendedor en Reply-To, y el correo que el
// vendedor escribe directamente a una direccion de la web. Solo cuentan los que siguen en
// la bandeja: archivar el hilo es la forma de decir que ya esta atendido o descartado.
// Los que no escribe una persona: codigos de verificacion, avisos de plataformas, rebotes.
// Lo delata la parte local de quien lo manda o de a quien se contesta.
const AUTOMATICO = /^(no-?reply|do-?not-?reply|otp|notifications?|mailer-daemon|postmaster|bounces?)\b/;
const esAutomatico = (...direcciones) => direcciones.some((d) => d && AUTOMATICO.test(d.split('@')[0]));

const entrada = (mensaje, esPropia, esDeLaWeb) => {
  if (!mensaje.enBandeja) return null;

  const de = minusculas(mensaje.de);
  const para = mensaje.para.map(minusculas);
  const responderA = mensaje.responderA ? minusculas(mensaje.responderA) : null;
  if (esPropia(de) && responderA && !esPropia(responderA) && para.every(esPropia)) {
    return { contacto: responderA, tipo: 'formulario' };
  }
  // Solo lo que llega a una direccion de la web: al buzon personal escriben tambien
  // Cardmarket, Correos y cualquiera, y nada de eso es un lead.
  if (!esPropia(de) && para.some(esDeLaWeb) && !esAutomatico(de, responderA)) return { contacto: de, tipo: 'correo' };
  return null;
};

// Cualquier correo propio a una direccion de fuera cuenta como respuesta a esa direccion,
// salga de la direccion que salga.
const respondidos = (mensaje, esPropia) =>
  esPropia(minusculas(mensaje.de)) ? mensaje.para.map(minusculas).filter((a) => !esPropia(a)) : [];

// Un vendedor puede escribir lo mismo desde dos cuentas y recibir respuesta solo en una. Se
// le reconoce por el nombre completo: con una sola palabra, dos Pacos distintos se taparian.
const nombreCompleto = (nombre) => {
  const palabras = minusculas(nombre).split(/\s+/);
  return palabras.length > 1 ? palabras.join(' ') : null;
};

// Cada direccion con todas las que usan su mismo nombre. Mira tambien los correos archivados:
// archivar la conversacion contestada no puede devolver la otra a la lista.
const direccionesPorPersona = (mensajes, esPropia) => {
  const porNombre = new Map();
  mensajes.forEach(({ de, nombreDe }) => {
    const nombre = nombreCompleto(nombreDe);
    if (!nombre || esPropia(minusculas(de))) return;
    porNombre.set(nombre, (porNombre.get(nombre) ?? new Set()).add(minusculas(de)));
  });

  const porDireccion = new Map();
  porNombre.forEach((grupo) =>
    grupo.forEach((direccion) => porDireccion.set(direccion, new Set([...(porDireccion.get(direccion) ?? []), ...grupo])))
  );
  return porDireccion;
};

// propias son todas las direcciones desde las que se contesta, el buzon personal incluido.
// deLaWeb son las que publica la web, las unicas a las que escribe un vendedor.
const leadsSinRespuesta = ({ mensajes, propias, deLaWeb, ahora, horas = HORAS_MAXIMAS }) => {
  const web = new Set(deLaWeb.map(minusculas));
  const nuestras = new Set([...propias, ...deLaWeb].map(minusculas));
  const esPropia = (direccion) => nuestras.has(direccion);
  const esDeLaWeb = (direccion) => web.has(direccion);

  const ultimaRespuesta = new Map();
  const entradas = new Map();
  const mismaPersona = direccionesPorPersona(mensajes, esPropia);

  mensajes.forEach((mensaje) => {
    respondidos(mensaje, esPropia).forEach((contacto) => {
      if (!(ultimaRespuesta.get(contacto) >= mensaje.fecha)) ultimaRespuesta.set(contacto, mensaje.fecha);
    });

    const lead = entrada(mensaje, esPropia, esDeLaWeb);
    if (!lead) return;
    entradas.set(lead.contacto, [...(entradas.get(lead.contacto) ?? []), { ...lead, mensaje }]);
  });

  return [...entradas.entries()]
    .map(([contacto, lista]) => {
      const respuestas = [...(mismaPersona.get(contacto) ?? [contacto])].map((d) => ultimaRespuesta.get(d) ?? 0);
      const respondido = new Date(Math.max(...respuestas));
      const sinContestar = lista
        .filter(({ mensaje }) => mensaje.fecha > respondido)
        .sort((a, b) => a.mensaje.fecha - b.mensaje.fecha);
      if (!sinContestar.length) return null;

      const primero = sinContestar[0];
      const ultimo = sinContestar[sinContestar.length - 1];
      const horasEsperando = (ahora - primero.mensaje.fecha) / HORA_MS;
      if (horasEsperando < horas) return null;

      // Sin la direccion del vendedor: el informe se reenvia a un agente y no la necesita.
      // El asunto y el nombre bastan para encontrar el hilo en el buzon.
      return {
        tipo: ultimo.tipo,
        asunto: ultimo.mensaje.asunto,
        nombre: ultimo.tipo === 'correo' ? ultimo.mensaje.nombreDe : '',
        desde: primero.mensaje.fecha,
        dias: Math.floor(horasEsperando / 24),
        mensajes: sinContestar.length
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.desde - b.desde);
};

const describir = ({ asunto, nombre }) => (nombre ? `${asunto} (${nombre})` : asunto);

const resumenSinRespuesta = (total) => `${total} ${total === 1 ? 'lead' : 'leads'} sin respuesta`;

const seccionSinRespuesta = (pendientes) => {
  if (!pendientes.length) return null;

  return [
    seccion(`Leads sin respuesta: ${pendientes.length}`),
    '',
    tabla(
      ['Espera', 'Desde', 'Via', 'Correos', 'Asunto'],
      pendientes.map((lead) => [`${lead.dias} dias`, lead.desde.toISOString().slice(0, 10), lead.tipo, lead.mensajes, describir(lead)])
    ),
    '',
    'Contestar o archivar el hilo lo quita de esta lista. La etiqueta caduca a los 5 dias:',
    'los que se perdieron en diciembre de 2026 se callaron justo entonces.'
  ].join('\n');
};

module.exports = { leadsSinRespuesta, seccionSinRespuesta, resumenSinRespuesta, aMensaje };
