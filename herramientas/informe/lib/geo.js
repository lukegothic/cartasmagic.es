const { normalizar } = require('./keywords');

// Las 52 provincias. La clave es lo que se busca en la consulta y el valor la zona con
// la que se agrupa, para que "capellades" y "barcelona" no cuenten como dos sitios.
const PROVINCIAS = [
  'alava', 'albacete', 'alicante', 'almeria', 'asturias', 'avila', 'badajoz', 'baleares',
  'barcelona', 'burgos', 'caceres', 'cadiz', 'cantabria', 'castellon', 'ceuta', 'ciudad real',
  'cordoba', 'cuenca', 'girona', 'granada', 'guadalajara', 'guipuzcoa', 'huelva', 'huesca',
  'jaen', 'la coruna', 'la rioja', 'las palmas', 'leon', 'lleida', 'lugo', 'madrid', 'malaga',
  'melilla', 'murcia', 'navarra', 'ourense', 'palencia', 'pontevedra', 'salamanca', 'segovia',
  'sevilla', 'soria', 'tarragona', 'tenerife', 'teruel', 'toledo', 'valencia', 'valladolid',
  'vizcaya', 'zamora', 'zaragoza'
];

// Ciudades que aparecen en las consultas reales y no son capital de provincia. Se anaden
// segun se vean en los datos, no de una lista de todos los municipios de Espana.
const CIUDADES = {
  capellades: 'barcelona',
  bilbao: 'vizcaya',
  gijon: 'asturias',
  vigo: 'pontevedra',
  hospitalet: 'barcelona',
  sabadell: 'barcelona',
  terrassa: 'barcelona',
  mostoles: 'madrid',
  alcala: 'madrid',
  pamplona: 'navarra',
  donostia: 'guipuzcoa',
  'san sebastian': 'guipuzcoa'
};

// Share of the head query's impressions a zone needs for its own page. Relative because in
// a niche any fixed count is either never reached or meaningless: on 2026-12-04 a 150
// floor dismissed Madrid at 6.5% of "vender cartas magic". One page for the one zone that
// passes is not the 52 near-identical pages Google penalises as doorway pages.
const PROPORCION_PARA_PAGINA = 0.05;

// The busiest query without a zone: the demand a zone page would be carved out of.
const impresionesCabecera = (filas) =>
  Math.max(0, ...filas.filter(({ claves }) => !detectarGeo(claves[0])).map(({ impresiones }) => impresiones));

// La comparacion es por palabra completa. Buscar la subcadena daria falsos positivos con
// nombres cortos dentro de otras palabras.
const contienePalabra = (consulta, termino) =>
  new RegExp(`(^|\\s)${termino.replace(/ /g, '\\s')}($|\\s)`).test(consulta);

const detectarGeo = (consulta) => {
  const texto = normalizar(consulta);

  for (const [ciudad, zona] of Object.entries(CIUDADES)) {
    if (contienePalabra(texto, ciudad)) return zona;
  }
  return PROVINCIAS.find((p) => contienePalabra(texto, p)) || null;
};

// paginas are the declared ones: a zone already in some page's keywords has its page.
const agruparGeo = (filas, paginas = []) => {
  const zonas = new Map();

  for (const { claves, impresiones, clics, posicion } of filas) {
    const consulta = claves[0];
    const zona = detectarGeo(consulta);
    if (!zona) continue;

    if (!zonas.has(zona)) zonas.set(zona, { zona, impresiones: 0, clics: 0, consultas: [] });
    const acumulado = zonas.get(zona);
    acumulado.impresiones += impresiones;
    acumulado.clics += clics;
    acumulado.consultas.push({ consulta, impresiones, clics, posicion });
  }

  const cabecera = impresionesCabecera(filas);
  const zonasConPagina = new Set(paginas.flatMap(({ keywords }) => keywords.map(detectarGeo)));
  return [...zonas.values()]
    .map((z) => {
      const tienePagina = zonasConPagina.has(z.zona);
      const llega = cabecera > 0 && z.impresiones >= cabecera * PROPORCION_PARA_PAGINA;
      return { ...z, tienePagina, merecePagina: llega && !tienePagina };
    })
    .sort((a, b) => b.impresiones - a.impresiones);
};

module.exports = { detectarGeo, agruparGeo, PROPORCION_PARA_PAGINA };
