const { numero, decimal, porcentaje } = require('./formato');
const { agruparGeo, PROPORCION_PARA_PAGINA } = require('./geo');
const { agruparTemas, canibalizacionInterna, coberturaLlm } = require('./huecos');

const enlace = ({ fichero, numeroLinea }) => `\`${fichero}:${numeroLinea}\``;

const tabla = (cabeceras, filas) =>
  filas.length
    ? [
        `| ${cabeceras.join(' | ')} |`,
        `|${cabeceras.map(() => '---').join('|')}|`,
        ...filas.map((f) => `| ${f.join(' | ')} |`)
      ].join('\n')
    : '_Nada._';

const cifrasPorDominio = (apariciones) =>
  apariciones
    .map(({ dominio, impresiones, posicion }) => `${dominio}: ${numero(impresiones)} impr, pos ${decimal(posicion)}`)
    .join(' | ');

const seccionAcciones = (acciones) => {
  if (!acciones.length) return '## Acciones\n\n_Sin acciones pendientes._';

  const cuerpo = acciones
    .map(
      ({ titulo, porque, apariciones, donde, hacer, esNueva }, i) =>
        `### ${i + 1}. ${titulo}${esNueva ? ' _(NUEVA)_' : ''}\n\n` +
        `- **Por que:** ${porque}\n` +
        `- **Cifras:** ${cifrasPorDominio(apariciones)}\n` +
        `- **Donde:** ${donde.length ? donde.map(enlace).join(', ') : 'sin pagina asignada'}\n` +
        `- **Hacer:** ${hacer}`
    )
    .join('\n\n');

  const nuevas = acciones.filter(({ esNueva }) => esNueva).length;

  // El adjunto repite las acciones hasta que se aplican, asi que sin decir cuantas son
  // nuevas se lee como un inventario y no como una lista de trabajo.
  return (
    `## Acciones\n\n${acciones.length} en total, ${nuevas} sin ver ayer. ` +
    `Ordenadas por demanda.\n\n${cuerpo}`
  );
};

// Sin esta seccion un "Sin acciones pendientes" no se distingue de un informe roto: aqui
// se ve que candidatas hubo y por que ninguna llego a accion. Los motivos son codigos
// estables, no prosa.
const seccionDescartes = (descartes) => {
  const cuerpo = descartes.length
    ? tabla(
        ['candidata', 'motivo', 'demanda'],
        descartes.map(({ titulo, motivo, impresiones }) => [titulo, motivo, numero(impresiones)])
      )
    : '_Ningun candidato descartado._';

  return (
    '## Descartes\n\n' +
    'Candidatas que no han llegado a accion, con el motivo. No hay nada que aplicar aqui.\n\n' +
    cuerpo
  );
};

// Candidatas que solo fallan por demanda: se ven para notar una senal que crece, sin una
// instruccion pegada.
const seccionVigilancia = (vigilancia) => {
  const cuerpo = vigilancia.length
    ? vigilancia
        .map(
          ({ consulta, impresiones, apariciones }) =>
            `- **${consulta}** (demanda ${numero(impresiones)}): ${cifrasPorDominio(apariciones)}`
        )
        .join('\n')
    : '_Nada en vigilancia._';

  return (
    '## Vigilancia\n\n' +
    'Consultas con demanda por debajo de la que pide una accion. Son solo informacion: ' +
    'no hay nada que aplicar.\n\n' +
    cuerpo
  );
};

// El embudo solo sale los lunes, pero una alarma nueva manda el correo cualquier dia: sin
// esta seccion el adjunto de un martes no diria por que se envio.
const seccionAlarmas = (alarmas) =>
  '## Alarmas de medicion\n\n' +
  'Los datos de analitica estan mal, no hay una pagina que cambiar. Hay que arreglar la ' +
  'medicion antes de fiarse del embudo.\n\n' +
  alarmas
    .map(({ dominio, etiqueta }) => `- ${dominio}: ${etiqueta} tiene mas eventos que el paso anterior`)
    .join('\n');

const seccionGeo = (consultas, paginas) => {
  const zonas = agruparGeo(consultas, paginas);
  if (!zonas.length) return '## Intencion local\n\n_Ninguna consulta menciona una zona._';

  const filas = zonas.map(({ zona, impresiones, clics, consultas: cs, merecePagina, tienePagina }) => [
    zona,
    numero(impresiones),
    numero(clics),
    cs.length,
    tienePagina ? 'ya tiene' : merecePagina ? 'si' : 'no'
  ]);

  const conPagina = zonas.filter(({ merecePagina }) => merecePagina);
  const veredicto = conPagina.length
    ? `Zonas con volumen para una pagina propia: ${conPagina.map(({ zona }) => zona).join(', ')}.`
    : `Ninguna zona sin pagina llega al ${porcentaje(PROPORCION_PARA_PAGINA)} de las impresiones de la ` +
      'consulta principal, que es el minimo para que una pagina propia se sostenga. Una pagina ' +
      'por provincia serian 52 paginas casi iguales compitiendo entre ellas, que es lo que ' +
      'Google penaliza como doorway pages. Lo que si cabe es mencionar las zonas con demanda ' +
      'dentro de una pagina que ya existe.';

  return (
    '## Intencion local\n\n' +
    tabla(['zona', 'impresiones', 'clics', 'consultas', 'merece pagina'], filas) +
    `\n\n${veredicto}`
  );
};

const listQueries = (consultas) =>
  consultas
    .slice(0, 6)
    .map(({ consulta, impresiones: i, mejor }) => `  - ${consulta} (${numero(i)} impr, pos ${decimal(mejor.posicion)})`)
    .join('\n');

// El tema compra es la intencion de compra, que se queda sin dominio a proposito
// (docs/reparto-keywords.md). No es un hueco que cubrir, pero su cifra es la que el reparto
// manda vigilar, asi que se sigue viendo como informacion.
const seccionHuecos = (sinDuenno) => {
  const temas = agruparTemas(sinDuenno);
  const purchaseIntent = temas.find(({ tema }) => tema === 'compra');
  const gaps = temas.filter((tema) => tema !== purchaseIntent);

  const cuerpo = gaps.length
    ? 'Consultas con impresiones agrupadas por tema.\n\n' +
      gaps
        .slice(0, 6)
        .map(({ tema, impresiones, consultas }) =>
          `- **${tema}**: ${numero(impresiones)} impresiones sin pagina que las reclame\n${listQueries(consultas)}`
        )
        .join('\n')
    : '_Sin huecos._';

  const informacion = purchaseIntent
    ? `\n\n**compra**: ${numero(purchaseIntent.impresiones)} impresiones de intencion de compra, ` +
      'sin dominio a proposito (docs/reparto-keywords.md). No es un hueco que reclamar, ' +
      `solo la demanda a la vista.\n${listQueries(purchaseIntent.consultas)}`
    : '';

  return `## Huecos de contenido\n\n${cuerpo}${informacion}`;
};

const seccionLlm = (llms, consultas) => {
  const bloques = llms.map(({ dominio, fichero, texto }) => {
    const suyas = consultas.filter((c) => c.dominio === dominio);
    const { huecos } = coberturaLlm(texto, suyas);
    const top = huecos.filter(({ impresiones }) => impresiones >= 5).slice(0, 10);

    if (!top.length) return `### ${dominio}\n\n${enlace({ fichero, numeroLinea: 1 })}: sin huecos claros.`;

    const filas = top.map(({ consulta, impresiones, cobertura }) => [
      consulta,
      numero(impresiones),
      porcentaje(cobertura)
    ]);
    return (
      `### ${dominio}\n\n` +
      `Fichero: ${enlace({ fichero, numeroLinea: 1 })}\n\n` +
      tabla(['consulta con impresiones', 'impr', 'cubierta'], filas)
    );
  });

  return (
    '## Cobertura de llm.txt\n\n' +
    'Consultas reales que el llm.txt no responde. Un modelo no cita lo que no encuentra ' +
    'escrito.\n\n' +
    bloques.join('\n\n')
  );
};

const seccionCanibalizacionInterna = (porKeyword) => {
  const choques = canibalizacionInterna(porKeyword);
  if (!choques.length) return '## Canibalizacion interna\n\n_Ninguna keyword repetida dentro del mismo dominio._';

  const filas = choques.map(({ keyword, dominio, paginas }) => [
    keyword,
    dominio,
    paginas.map(({ ruta }) => ruta).join('<br>'),
    paginas.map(enlace).join('<br>')
  ]);

  return (
    '## Canibalizacion interna\n\n' +
    'La misma keyword declarada en varias paginas del mismo dominio: se quitan posiciones ' +
    'entre ellas.\n\n' +
    tabla(['keyword', 'dominio', 'paginas', 'ficheros'], filas)
  );
};

const seccionDatos = (porDominio) => {
  const bloques = porDominio.map(({ dominio, total, consultas, paginas }) => {
    const filasConsultas = consultas
      .slice()
      .sort((a, b) => b.impresiones - a.impresiones)
      .slice(0, 25)
      .map(({ claves, impresiones, clics, ctr, posicion }) => [
        claves[0],
        numero(impresiones),
        numero(clics),
        porcentaje(ctr),
        decimal(posicion)
      ]);

    const filasPaginas = paginas
      .slice()
      .sort((a, b) => b.impresiones - a.impresiones)
      .slice(0, 12)
      .map(({ claves, impresiones, clics, posicion }) => [
        claves[0],
        numero(impresiones),
        numero(clics),
        decimal(posicion)
      ]);

    return (
      `### ${dominio}\n\n` +
      `${numero(total.clics)} clics, ${numero(total.impresiones)} impresiones, ` +
      `CTR ${porcentaje(total.impresiones ? total.clics / total.impresiones : 0)}\n\n` +
      `#### Consultas\n\n${tabla(['consulta', 'impr', 'clics', 'ctr', 'pos'], filasConsultas)}\n\n` +
      `#### Paginas\n\n${tabla(['pagina', 'impr', 'clics', 'pos'], filasPaginas)}`
    );
  });

  return `## Datos en bruto\n\n${bloques.join('\n\n')}`;
};

const componerMarkdown = ({ ventana, indice, acciones, descartes, vigilancia, hallazgos, consultas, porDominio, llms, embudo, alarmas = [], sinRespuesta = null }) => {
  const partes = [
    `# Informe cartasmagic ${ventana.hasta}`,
    '',
    `Ventana de Search Console: ${ventana.desde} a ${ventana.hasta}.`,
    `Paginas con keywords declaradas: ${indice.paginas.length}.`,
    '',
    '> Este fichero esta pensado para pasarselo a un agente y que aplique los cambios.',
    '> Cada accion lleva el fichero y la linea exacta.',
    '',
    // Antes que las alarmas: un lead sin contestar es dinero que se enfria cada dia.
    ...(sinRespuesta ? [sinRespuesta, ''] : []),
    ...(alarmas.length ? [seccionAlarmas(alarmas), ''] : []),
    seccionAcciones(acciones),
    '',
    seccionDescartes(descartes),
    '',
    seccionVigilancia(vigilancia),
    '',
    seccionGeo(consultas, indice.paginas),
    '',
    seccionHuecos(hallazgos.sinDuenno),
    '',
    seccionLlm(llms, consultas.map((c) => ({ consulta: c.claves[0], impresiones: c.impresiones, dominio: c.dominio }))),
    '',
    seccionCanibalizacionInterna(indice.porKeyword),
    ''
  ];

  if (embudo) partes.push(embudo, '');
  partes.push(seccionDatos(porDominio));

  return partes.join('\n');
};

module.exports = { componerMarkdown };
