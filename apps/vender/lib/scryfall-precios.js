const { fallo } = require('./manabox');

// Reglas de https://scryfall.com/docs/api/cards/collection y /docs/api/rate-limits: como
// mucho 75 cartas por peticion, dos peticiones por segundo, User-Agent y Accept
// obligatorios, y un 429 no se ignora. Los precios cambian una vez al dia y Scryfall pide
// guardarlos al menos 24 horas.
const URL_COLECCION = 'https://api.scryfall.com/cards/collection';
const POR_PETICION = 75;
const ESPERA_MS = 550;
const VIGENCIA_MS = 24 * 3600 * 1000;
const CABECERAS = {
  'user-agent': 'vendercartasmagic/1.0',
  accept: 'application/json',
  'content-type': 'application/json'
};

// Cada acabado tiene su precio. Si falta el de la foil no se tira del normal: la carta se
// queda sin precio, que no se paga como bulk ni se inventa (ver SIN_PRECIO en presupuesto.js).
const CAMPO_PRECIO = { normal: 'eur', foil: 'eur_foil', etched: 'eur_etched' };

const precioDe = (precios, acabado) => Number(precios?.[CAMPO_PRECIO[acabado] ?? 'eur_foil']) || 0;

const trozos = (lista, tamano) =>
  Array.from({ length: Math.ceil(lista.length / tamano) }, (_, i) => lista.slice(i * tamano, (i + 1) * tamano));

const dormir = (ms) => new Promise((listo) => setTimeout(listo, ms));

const crearPreciosScryfall = ({ fetch = globalThis.fetch, esperar = dormir, reloj = Date.now } = {}) => {
  const cache = new Map();
  // Una sola cola para todo el proceso: dos visitantes valorando a la vez no pueden sumar
  // cuatro peticiones por segundo.
  let cola = Promise.resolve();
  let hayPeticionPrevia = false;

  const pedirTrozo = async (ids) => {
    if (hayPeticionPrevia) await esperar(ESPERA_MS);
    hayPeticionPrevia = true;

    const respuesta = await fetch(URL_COLECCION, {
      method: 'POST',
      headers: CABECERAS,
      body: JSON.stringify({ identifiers: ids.map((id) => ({ id })) })
    }).catch(() => {
      throw fallo('PRECIOS_NO_DISPONIBLES');
    });

    if (!respuesta.ok) throw fallo('PRECIOS_NO_DISPONIBLES');

    const { data = [] } = await respuesta.json();
    const ahora = reloj();
    ids.forEach((id) => cache.set(id, { precios: null, desde: ahora }));
    data.forEach(({ id, prices }) => cache.set(id, { precios: prices, desde: ahora }));
  };

  const vigente = (id) => {
    const guardado = cache.get(id);
    return guardado && reloj() - guardado.desde < VIGENCIA_MS;
  };

  const enCola = (tarea) => {
    const turno = cola.then(tarea);
    // La cola sigue aunque este turno falle, o un fallo dejaria muertas todas las siguientes.
    cola = turno.catch(() => {});
    return turno;
  };

  // Cada trozo pide su turno en vez de la lista entera: una de 10.000 cartas tarda minutos, y
  // asi las cortas se cuelan entre medias. El trozo que falla corta el resto de su lista: tras
  // un 429 seguir pidiendo es justo lo que Scryfall castiga con el bloqueo.
  const pedirPendientes = async (ids) => {
    for (const trozo of trozos(ids, POR_PETICION)) await enCola(() => pedirTrozo(trozo));
  };

  const ponerPrecios = async (cartas) => {
    const pendientes = [...new Set(cartas.map(({ scryfallId }) => scryfallId))].filter((id) => id && !vigente(id));

    await pedirPendientes(pendientes);

    return cartas.map((carta) => ({ ...carta, precio: precioDe(cache.get(carta.scryfallId)?.precios, carta.acabado) }));
  };

  return { ponerPrecios };
};

const { ponerPrecios } = crearPreciosScryfall();

module.exports = { crearPreciosScryfall, ponerPrecios };
