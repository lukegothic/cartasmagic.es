const test = require('node:test');
const assert = require('node:assert');
const { intencion, dominioQueTocaria, agrupar, avisos, HUB, VENDER } = require('../lib/analisis');

// Las keywords de las dos listas de docs/reparto-keywords.md. Si el clasificador deja de
// coincidir con el documento, el aviso de canibalizacion empieza a mentir.
test('las keywords informacionales del reparto son del hub', () => {
  const informacionales = [
    'valor cartas magic',
    'cuanto vale una carta magic',
    'valorar cartas magic',
    'tasar cartas magic',
    'precio cartas magic antiguas',
    'estado cartas magic',
    'near mint magic',
    'cartas magic antiguas valor',
    'ediciones magic caras'
  ];
  for (const consulta of informacionales) {
    assert.equal(dominioQueTocaria(consulta), HUB, consulta);
  }
});

test('las keywords transaccionales del reparto son de vender', () => {
  const transaccionales = [
    'vender cartas magic',
    'vender coleccion cartas magic',
    'donde vender cartas magic',
    'como vender cartas magic',
    'vender cartas magic online',
    'vender cartas magic espana'
  ];
  for (const consulta of transaccionales) {
    assert.equal(dominioQueTocaria(consulta), VENDER, consulta);
  }
});

// "valoracion cartas magic" es de vender segun el reparto, pero no lo delata ninguna
// palabra: no lleva verbo de venta ni posesivo. Solo se sabe porque su pagina la
// reclama, asi que es el caso que justifica la precedencia de lo declarado.
test('lo declarado en la pagina manda sobre el patron de palabras', () => {
  const porKeyword = new Map([
    [
      'valoracion cartas magic',
      [{ dominio: VENDER, ruta: '/valoracion-cartas-magic', fichero: 'apps/vender/lib/metadatos.js' }]
    ]
  ]);
  assert.equal(dominioQueTocaria('valoracion cartas magic'), HUB);
  assert.equal(dominioQueTocaria('valoracion cartas magic', porKeyword), VENDER);
});

// El caso que separa las dos listas en el documento: el posesivo marca la frontera.
test('el posesivo lleva una consulta de valor a vender', () => {
  assert.equal(dominioQueTocaria('valor cartas magic'), HUB);
  assert.equal(dominioQueTocaria('cuanto valen mis cartas magic'), VENDER);
});

// Sin declarar, una consulta de precio caia en 'otra' y el informe la descartaba como si
// fuera de compra. El informe del 2026-11-07 lo hizo con "cartas magic precios".
test('las consultas de precio sin declarar son del hub', () => {
  for (const consulta of ['cartas magic precios', 'precio de cartas magic', 'precios magic']) {
    assert.equal(dominioQueTocaria(consulta, new Map()), HUB, consulta);
  }
  assert.equal(dominioQueTocaria('precio que pagan por cartas magic', new Map()), VENDER);
});

test('avisa cuando los dos dominios rankean la misma consulta', () => {
  const filas = [
    { dominio: VENDER, claves: ['donde vender cartas magic'], clics: 4, impresiones: 41, posicion: 6 },
    { dominio: HUB, claves: ['donde vender cartas magic'], clics: 0, impresiones: 12, posicion: 18 }
  ];
  const { canibalizacion } = avisos(agrupar(filas), new Map());
  assert.equal(canibalizacion.length, 1);
  assert.equal(canibalizacion[0].consulta, 'donde vender cartas magic');
  assert.equal(canibalizacion[0].impresiones, 41);
});

// Dos dominios en la misma pagina de resultados son una sola busqueda: 7 y 5 impresiones
// son una consulta buscada 7 veces, no 12. Con 12 pasaria el minimo de 10 y se avisaria.
test('la demanda es el maximo de los dominios, no su suma', () => {
  const filas = [
    { dominio: HUB, claves: ['donde vender cartas magic'], clics: 0, impresiones: 7, posicion: 12 },
    { dominio: VENDER, claves: ['donde vender cartas magic'], clics: 0, impresiones: 5, posicion: 16 }
  ];
  const avisados = avisos(agrupar(filas), new Map());

  assert.deepEqual(Object.values(avisados).flat(), []);
});

// Cada cifra de una accion tiene que decir de que dominio es, y para eso el aviso tiene
// que llevar las de todos, no solo las de quien rankea mejor.
test('cada aviso guarda las cifras de cada dominio', () => {
  const filas = [
    { dominio: HUB, claves: ['vender cartas magic'], clics: 0, impresiones: 30, posicion: 14 },
    { dominio: VENDER, claves: ['vender cartas magic'], clics: 1, impresiones: 8, posicion: 40 }
  ];
  const { malDominio } = avisos(agrupar(filas), new Map());

  assert.deepEqual(malDominio[0].apariciones, [
    { dominio: HUB, clics: 0, impresiones: 30, posicion: 14 },
    { dominio: VENDER, clics: 1, impresiones: 8, posicion: 40 }
  ]);
});

// El informe del 23 de septiembre de 2026 salio sin acciones: el hub aparecia con una
// impresion en posicion 56 para "venta cartas magic", y eso bastaba para contarlo como
// canibalizacion y tapar que vender, en posicion 8,5, no se llevaba ni un clic.
test('un dominio fuera de alcance no cuenta como competencia', () => {
  const porKeyword = new Map([
    ['venta cartas magic', [{ dominio: VENDER, ruta: '/', fichero: 'apps/vender/lib/metadatos.js' }]]
  ]);
  const filas = [
    { dominio: VENDER, claves: ['venta cartas magic'], clics: 0, impresiones: 34, posicion: 8.5 },
    { dominio: HUB, claves: ['venta cartas magic'], clics: 0, impresiones: 1, posicion: 56 }
  ];
  const { canibalizacion, ctrBajo } = avisos(agrupar(filas), porKeyword);
  assert.equal(canibalizacion.length, 0);
  assert.equal(ctrBajo.length, 1);
});

test('avisa cuando rankea el dominio que no toca', () => {
  const filas = [{ dominio: HUB, claves: ['vender cartas magic'], clics: 1, impresiones: 30, posicion: 14 }];
  const { malDominio } = avisos(agrupar(filas), new Map());
  assert.equal(malDominio.length, 1);
  assert.equal(malDominio[0].deberia, VENDER);
});

// Con 48 visitas al mes cualquier consulta de una o dos impresiones es ruido, y avisar
// sobre ella hace que el informe no se pueda leer.
test('ignora las consultas por debajo del minimo de impresiones', () => {
  const filas = [{ dominio: HUB, claves: ['vender cartas magic'], clics: 0, impresiones: 3, posicion: 40 }];
  const { malDominio, sinDuenno } = avisos(agrupar(filas), new Map());
  assert.equal(malDominio.length, 0);
  assert.equal(sinDuenno.length, 0);
});

test('detecta una consulta que rankea sin que ninguna pagina la reclame', () => {
  const filas = [{ dominio: HUB, claves: ['valorar cartas magic'], clics: 0, impresiones: 36, posicion: 12 }];
  const { sinDuenno } = avisos(agrupar(filas), new Map());
  assert.equal(sinDuenno.length, 1);
  assert.equal(sinDuenno[0].deberia, HUB);
});

test('no la da por huerfana si una pagina la lleva en su meta', () => {
  const porKeyword = new Map([
    ['valorar cartas magic', [{ dominio: HUB, ruta: '/blog', fichero: 'apps/hub/lib/metadatos.js' }]]
  ]);
  const filas = [{ dominio: HUB, claves: ['valorar cartas magic'], clics: 0, impresiones: 36, posicion: 12 }];
  const { sinDuenno } = avisos(agrupar(filas), porKeyword);
  assert.equal(sinDuenno.length, 0);
});

// El informe del 2026-11-27 mando reclamar "cartas magic precios" en la portada, con
// "precio cartas magic" ya declarada en un articulo. Para el buscador es la misma busqueda.
test('una variante en otro orden y en plural de una keyword declarada no es huerfana', () => {
  const articulo = { dominio: HUB, ruta: '/blog/como-saber-cuanto-vale-una-carta-magic' };
  const porKeyword = new Map([['precio cartas magic', [articulo]]]);
  const filas = [{ dominio: HUB, claves: ['cartas magic precios'], clics: 0, impresiones: 40, posicion: 9.4 }];
  const { sinDuenno } = avisos(agrupar(filas), porKeyword);
  assert.equal(sinDuenno.length, 0);
});

test('una variante con "de" la reclama la pagina que declara la keyword sin el', () => {
  const portada = { dominio: HUB, ruta: '/' };
  const porKeyword = new Map([['valor cartas magic', [portada]]]);
  const filas = [{ dominio: HUB, claves: ['valor de cartas magic'], clics: 0, impresiones: 200, posicion: 6 }];
  const { sinDuenno, ctrBajo } = avisos(agrupar(filas), porKeyword);
  assert.equal(sinDuenno.length, 0);
  assert.deepEqual(ctrBajo[0].reclaman, [portada]);
});

test('el dominio de una variante declarada es el de la pagina que la declara', () => {
  const porKeyword = new Map([['valoracion cartas magic', [{ dominio: VENDER, ruta: '/valoracion-cartas-magic' }]]]);
  assert.equal(dominioQueTocaria('cartas magic valoraciones', porKeyword), VENDER);
});

test('avisa de posicion buena con CTR pobre', () => {
  const porKeyword = new Map([
    ['vender cartas magic', [{ dominio: VENDER, ruta: '/', fichero: 'apps/vender/lib/metadatos.js' }]]
  ]);
  const filas = [{ dominio: VENDER, claves: ['vender cartas magic'], clics: 1, impresiones: 200, posicion: 7 }];
  const { ctrBajo } = avisos(agrupar(filas), porKeyword);
  assert.equal(ctrBajo.length, 1);
});

// El reparto deja fuera a proposito las consultas de compra: mientras no exista
// comprarcartasmagic.es, ninguna pagina puede responderlas y mandarlas al formulario de
// venta es una visita perdida. Ver docs/reparto-keywords.md.
test('la intencion de compra no es de nadie', () => {
  for (const consulta of [
    'compra cartas magic',
    'comprar cartas magic',
    'comprar cartas magic sueltas',
    'compro cartas magic',
    'comprar magic the gathering'
  ]) {
    assert.equal(intencion(consulta), 'compra', consulta);
    assert.equal(dominioQueTocaria(consulta, new Map()), null, consulta);
  }
});

test('compra venta sigue siendo de vender, porque quien la busca quiere vender', () => {
  assert.equal(dominioQueTocaria('compra venta cartas magic', new Map()), VENDER);
});

test('vender no se confunde con comprar', () => {
  assert.equal(intencion('vender cartas magic'), 'transaccional');
  assert.equal(intencion('donde vender cartas magic'), 'transaccional');
});

// "quien compra cartas magic" lo escribe quien quiere vender: pregunta por un comprador,
// no busca comprar. Es de vender pese a llevar el verbo comprar.
test('preguntar quien compra es intencion de venta', () => {
  assert.equal(intencion('quien compra cartas magic'), 'transaccional');
  assert.equal(dominioQueTocaria('quien compra cartas magic', new Map()), VENDER);
  assert.equal(intencion('quien compra colecciones magic'), 'transaccional');
});

// "venta cartas magic" es como se busca lo que esta a la venta, y "vendo cartas magic" es
// como se titulan los anuncios de Wallapop y Milanuncios: quien lo busca quiere comprar.
// En el trimestre hasta el 2026-09-25 sumaban unas 80 impresiones en posiciones 6 a 10 y
// un solo clic, mientras "vender cartas magic" en la misma pagina pasaba del 9 % de CTR.
test('venta y vendo sin el verbo vender son intencion de compra', () => {
  for (const consulta of ['venta cartas magic', 'venta de cartas magic', 'venta magic', 'vendo cartas magic']) {
    assert.equal(intencion(consulta), 'compra', consulta);
    assert.equal(dominioQueTocaria(consulta, new Map()), null, consulta);
  }
});

test('compra venta y el verbo vender siguen siendo de vender aunque lleven venta', () => {
  assert.equal(intencion('compra venta cartas magic'), 'transaccional');
  assert.equal(intencion('venta cartas magic donde vender'), 'transaccional');
});
