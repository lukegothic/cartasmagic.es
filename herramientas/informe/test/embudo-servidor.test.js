const test = require('node:test');
const assert = require('node:assert/strict');
const { bloqueEmbudoServidor } = require('../lib/embudo-servidor');

// El embudo de vender contado en el servidor (#20): cuenta a todos los visitantes, no solo a
// quien acepta las cookies, y termina en lead_confirmado, que tambien manda el servidor.

const VENTANA = { ga4: { desde: '2026-09-20', hasta: '2026-12-19' } };

const fila = (claves, veces) => ({ claves, valores: [veces] });

const PASOS = [
  // lead_confirmado existe desde octubre, antes que los pasos: esos dias no cuentan.
  fila(['20261105', 'lead_confirmado', 'valoracion'], 3),
  fila(['20261220', 'ver_formulario_srv', 'valoracion'], 40),
  fila(['20261221', 'ver_formulario_srv', 'valoracion'], 20),
  fila(['20261221', 'empezar_formulario_srv', 'valoracion'], 15),
  fila(['20261221', 'intento_envio_srv', 'valoracion'], 6),
  fila(['20261222', 'lead_confirmado', 'valoracion'], 5),
  fila(['20261220', 'ver_formulario_srv', 'manabox'], 10),
  fila(['20261221', 'empezar_formulario_srv', 'manabox'], 5),
  fila(['20261222', 'lead_confirmado', 'manabox'], 2),
  // Eventos de cliente y del hub que tambien devuelve la consulta sin filtro de dominio.
  fila(['20261221', 'ver_formulario', 'valoracion'], 9),
  fila(['20261221', 'page_view', '(not set)'], 300)
];

const ABANDONOS = [
  fila(['valoracion', 'volumen'], 4),
  fila(['manabox', 'email'], 1),
  fila(['valoracion', 'codigoPostal'], 7)
];

const falsoGA4 = ({ pasos = PASOS, abandonos = ABANDONOS } = {}) => {
  const pedidos = [];
  const pedir = async (auth, ga4, opciones) => {
    pedidos.push(opciones);
    return opciones.evento === 'abandonar_formulario_srv' ? abandonos : pasos;
  };
  return { pedir, pedidos };
};

test('sin propiedad de GA4 no hay bloque', async () => {
  assert.equal(await bloqueEmbudoServidor(null, undefined, VENTANA, falsoGA4().pedir), null);
});

test('empieza el primer dia con pasos contados y deja fuera los leads de antes', async () => {
  const texto = await bloqueEmbudoServidor(null, '123', VENTANA, falsoGA4().pedir);

  assert.match(texto, /Desde 2026-12-20/);
  assert.match(texto, /Formulario visto\s+60\s+10/);
  assert.match(texto, /Formulario empezado\s+15\s+25,0 %\s+5\s+50,0 %/);
  assert.match(texto, /Intento de envio\s+6\s+40,0 %\s+0/);
  assert.match(texto, /Lead \(lead_confirmado\)\s+5\s+83,3 %\s+2/);
});

// El Measurement Protocol no lleva hostName: filtrar por dominio dejaria todo fuera.
test('pide los pasos sin filtro de dominio y los abandonos desde el primer dia', async () => {
  const { pedir, pedidos } = falsoGA4();
  await bloqueEmbudoServidor(null, '123', VENTANA, pedir);

  assert.ok(pedidos.every(({ dominio }) => !dominio));
  const abandonos = pedidos.find(({ evento }) => evento === 'abandonar_formulario_srv');
  assert.equal(abandonos.desde, '2026-12-20');
  assert.deepEqual(abandonos.dimensiones, ['customEvent:formulario', 'customEvent:ultimo_campo']);
});

test('los abandonos salen por formulario y ultimo campo, de mas a menos', async () => {
  const texto = await bloqueEmbudoServidor(null, '123', VENTANA, falsoGA4().pedir);

  const orden = ['codigoPostal', 'volumen', 'email'].map((campo) => texto.indexOf(`  ${campo}`));
  assert.ok(orden.every((posicion) => posicion > 0), texto);
  assert.deepEqual([...orden].sort((a, b) => a - b), orden);
});

test('antes del primer paso contado lo dice en vez de pintar ceros', async () => {
  const { pedir } = falsoGA4({ pasos: [fila(['20261105', 'lead_confirmado', 'valoracion'], 3)] });
  const texto = await bloqueEmbudoServidor(null, '123', VENTANA, pedir);

  assert.match(texto, /Todavia no hay pasos contados en el servidor/);
  assert.doesNotMatch(texto, /Formulario visto/);
});

test('un fallo de GA4 se dice en el bloque y no tumba el informe', async () => {
  const pedir = async () => { throw new Error('cuota agotada'); };
  const texto = await bloqueEmbudoServidor(null, '123', VENTANA, pedir);

  assert.match(texto, /No se pudo leer: cuota agotada/);
});
