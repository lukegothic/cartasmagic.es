const { consultaGA4 } = require('./google');
const { numero, porcentaje, seccion, tabla } = require('./formato');

// El embudo de vender contado en el servidor (#20). Los pasos de cliente solo cuentan a
// quien acepta las cookies, menos de la mitad, y ahi no se veia donde se iba la gente.
// Estos cuentan a todos y terminan en lead_confirmado, que tambien manda el servidor, asi
// que las proporciones entre pasos si se pueden leer. Cada evento lleva un client_id
// nuevo, asi que solo valen los recuentos de eventos, nunca los de usuarios.

const PASOS = [
  { evento: 'ver_formulario_srv', etiqueta: 'Formulario visto' },
  { evento: 'empezar_formulario_srv', etiqueta: 'Formulario empezado' },
  { evento: 'intento_envio_srv', etiqueta: 'Intento de envio' },
  { evento: 'lead_confirmado', etiqueta: 'Lead (lead_confirmado)' }
];
const FORMULARIOS = ['valoracion', 'manabox'];
const ES_PASO_CONTADO = (evento) => evento.endsWith('_srv');

const isoDeGA4 = (fecha) => `${fecha.slice(0, 4)}-${fecha.slice(4, 6)}-${fecha.slice(6, 8)}`;

// lead_confirmado existe desde mucho antes que los pasos: contar sus dias anteriores daria
// mas leads que intentos. El embudo empieza el primer dia con algun paso contado.
const primerDia = (filas) =>
  filas
    .filter(({ claves: [, evento] }) => ES_PASO_CONTADO(evento))
    .map(({ claves: [fecha] }) => fecha)
    .sort()[0];

const contar = (filas, desde) => {
  const cuenta = new Map();
  for (const { claves: [fecha, evento, formulario], valores: [veces] } of filas) {
    if (fecha < desde || !PASOS.some((paso) => paso.evento === evento)) continue;
    const clave = `${evento}:${formulario}`;
    cuenta.set(clave, (cuenta.get(clave) || 0) + veces);
  }
  return cuenta;
};

const filaPaso = (cuenta) => ({ evento, etiqueta }, i) => [
  etiqueta,
  ...FORMULARIOS.flatMap((formulario) => {
    const valor = cuenta.get(`${evento}:${formulario}`) || 0;
    const anterior = i > 0 ? cuenta.get(`${PASOS[i - 1].evento}:${formulario}`) || 0 : 0;
    return [numero(valor), anterior ? porcentaje(valor / anterior) : ''];
  })
];

const tablaAbandonos = (filas) =>
  tabla(
    ['formulario', 'ultimo campo', 'abandonos'],
    filas
      .slice()
      .sort((a, b) => b.valores[0] - a.valores[0])
      .map(({ claves: [formulario, campo], valores: [veces] }) => [formulario, campo, numero(veces)])
  );

const CABECERA = seccion('Embudo de vender contado sin cookies (#20)');

// Sin filtro por dominio: el Measurement Protocol no lleva hostName.
const bloqueEmbudoServidor = async (auth, ga4, ventana, pedirGA4 = consultaGA4) => {
  if (!ga4) return null;
  const rango = ventana.ga4 || ventana;

  try {
    const filas = await pedirGA4(auth, ga4, {
      ...rango,
      dimensiones: ['date', 'eventName', 'customEvent:formulario'],
      metricas: ['eventCount'],
      limite: 10000
    });
    const inicio = primerDia(filas);
    if (!inicio) return `${CABECERA}\n  Todavia no hay pasos contados en el servidor.`;

    const desde = isoDeGA4(inicio);
    const abandonos = await pedirGA4(auth, ga4, {
      desde,
      hasta: rango.hasta,
      evento: 'abandonar_formulario_srv',
      dimensiones: ['customEvent:formulario', 'customEvent:ultimo_campo'],
      metricas: ['eventCount']
    });
    const cuenta = contar(filas, inicio);

    return [
      CABECERA,
      `  Desde ${desde}, primer dia con pasos contados en el servidor. Cuenta eventos, no personas:`,
      '  quien envia varias veces suma varios leads.',
      '',
      tabla(
        ['paso', ...FORMULARIOS.flatMap((formulario) => [formulario, 'del anterior'])],
        PASOS.map(filaPaso(cuenta))
      ),
      '\n  Abandonos por ultimo campo tocado (abandonar_formulario_srv)',
      tablaAbandonos(abandonos)
    ].join('\n');
  } catch ({ message }) {
    return `${CABECERA}\n  No se pudo leer: ${message}`;
  }
};

module.exports = { bloqueEmbudoServidor };
