const test = require('node:test');
const assert = require('node:assert/strict');
const { crearPreciosScryfall } = require('../lib/scryfall-precios');

const id = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;

const carta = (i, extra = {}) => ({ nombre: `Carta ${i}`, cantidad: 1, esFoil: false, acabado: 'normal', precio: 0, scryfallId: id(i), ...extra });

const respuesta = (cuerpo, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo });

// Un Scryfall de mentira que contesta con los precios que se le dan y apunta cada peticion.
const scryfallFalso = (precios = {}) => {
  const peticiones = [];
  const fetch = async (url, opciones) => {
    const { identifiers } = JSON.parse(opciones.body);
    peticiones.push({ url, opciones, ids: identifiers.map(({ id: i }) => i) });
    return respuesta({
      data: identifiers.filter(({ id: i }) => precios[i]).map(({ id: i }) => ({ id: i, prices: precios[i] })),
      not_found: identifiers.filter(({ id: i }) => !precios[i])
    });
  };
  return { fetch, peticiones };
};

const sinEspera = async () => {};

test('ponerPrecios pone el precio en euros de Cardmarket a cada carta', async () => {
  const { fetch } = scryfallFalso({ [id(1)]: { eur: '2.50', eur_foil: '9.00' } });
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const [conPrecio] = await ponerPrecios([carta(1)]);
  assert.equal(conPrecio.precio, 2.5);
  assert.equal(conPrecio.nombre, 'Carta 1');
});

test('ponerPrecios usa el precio foil para la foil y el etched para la etched', async () => {
  const { fetch } = scryfallFalso({ [id(1)]: { eur: '1.00', eur_foil: '4.00', eur_etched: '6.00' } });
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const [foil, etched] = await ponerPrecios([
    carta(1, { esFoil: true, acabado: 'foil' }),
    carta(1, { esFoil: true, acabado: 'etched' })
  ]);
  assert.equal(foil.precio, 4);
  assert.equal(etched.precio, 6);
});

test('ponerPrecios no inventa un precio foil a partir del normal', async () => {
  const { fetch } = scryfallFalso({ [id(1)]: { eur: '1.00', eur_foil: null } });
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const [foil] = await ponerPrecios([carta(1, { esFoil: true, acabado: 'foil' })]);
  assert.equal(foil.precio, 0);
});

test('ponerPrecios deja sin precio la carta que Scryfall no encuentra', async () => {
  const { fetch } = scryfallFalso({});
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const [sinPrecio] = await ponerPrecios([carta(1)]);
  assert.equal(sinPrecio.precio, 0);
});

test('ponerPrecios pide de 75 en 75, sin repetir ids, con las cabeceras que exige Scryfall', async () => {
  const { fetch, peticiones } = scryfallFalso({});
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const cartas = Array.from({ length: 160 }, (_, i) => carta(i));
  await ponerPrecios([...cartas, carta(0)]);

  assert.deepEqual(peticiones.map(({ ids }) => ids.length), [75, 75, 10]);
  const { url, opciones } = peticiones[0];
  assert.equal(url, 'https://api.scryfall.com/cards/collection');
  assert.equal(opciones.method, 'POST');
  assert.match(opciones.headers['user-agent'], /\S/);
  assert.match(opciones.headers.accept, /json/);
  assert.equal(opciones.headers['content-type'], 'application/json');
});

test('ponerPrecios deja medio segundo entre peticiones, como pide Scryfall', async () => {
  const { fetch } = scryfallFalso({});
  const esperas = [];
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: async (ms) => { esperas.push(ms); } });

  await ponerPrecios(Array.from({ length: 151 }, (_, i) => carta(i)));
  assert.equal(esperas.length, 2);
  assert.ok(esperas.every((ms) => ms >= 500));
});

test('ponerPrecios no pide otra vez en el mismo dia un precio que ya tiene', async () => {
  const { fetch, peticiones } = scryfallFalso({ [id(1)]: { eur: '2.00' } });
  let ahora = 0;
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera, reloj: () => ahora });

  await ponerPrecios([carta(1)]);
  ahora = 23 * 3600 * 1000;
  const [otraVez] = await ponerPrecios([carta(1)]);
  assert.equal(otraVez.precio, 2);
  assert.equal(peticiones.length, 1);

  ahora = 25 * 3600 * 1000;
  await ponerPrecios([carta(1)]);
  assert.equal(peticiones.length, 2);
});

test('ponerPrecios corta en cuanto Scryfall responde 429, sin insistir', async () => {
  let llamadas = 0;
  const fetch = async () => { llamadas += 1; return respuesta({}, 429); };
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  await assert.rejects(ponerPrecios(Array.from({ length: 151 }, (_, i) => carta(i))), { code: 'PRECIOS_NO_DISPONIBLES' });
  assert.equal(llamadas, 1);
});

test('ponerPrecios convierte un fallo de red en un codigo de error', async () => {
  const fetch = async () => { throw new Error('ECONNRESET'); };
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  await assert.rejects(ponerPrecios([carta(1)]), { code: 'PRECIOS_NO_DISPONIBLES' });
});

test('dos valoraciones a la vez no se saltan la espera entre peticiones', async () => {
  const orden = [];
  const fetch = async (url, opciones) => {
    orden.push('fetch');
    const { identifiers } = JSON.parse(opciones.body);
    return respuesta({ data: [], not_found: identifiers });
  };
  const esperar = async () => { orden.push('espera'); };
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar });

  await Promise.all([ponerPrecios([carta(1)]), ponerPrecios([carta(2)])]);
  assert.deepEqual(orden, ['fetch', 'espera', 'fetch']);
});

// Una lista de 10.000 cartas tarda minutos: quien valora un mazo no puede esperar a que acabe.
test('una lista corta se cuela entre los trozos de una larga', async () => {
  const { fetch, peticiones } = scryfallFalso({});
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const larga = ponerPrecios(Array.from({ length: 750 }, (_, i) => carta(i)));
  await ponerPrecios([carta(9999)]);
  const antesDeLaCorta = peticiones.findIndex(({ ids }) => ids.includes(id(9999)));
  await larga;

  assert.ok(antesDeLaCorta <= 2, `la corta salio en la peticion ${antesDeLaCorta + 1}`);
  assert.equal(peticiones.length, 11);
});

test('el fallo de una lista no corta las que esperan detras', async () => {
  let llamadas = 0;
  const fetch = async () => { llamadas += 1; return llamadas === 1 ? respuesta({}, 500) : respuesta({ data: [{ id: id(2), prices: { eur: '3.00' } }] }); };
  const { ponerPrecios } = crearPreciosScryfall({ fetch, esperar: sinEspera });

  const [primera, segunda] = await Promise.allSettled([ponerPrecios([carta(1)]), ponerPrecios([carta(2)])]);
  assert.equal(primera.status, 'rejected');
  assert.equal(segunda.value[0].precio, 3);
});
