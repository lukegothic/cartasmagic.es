const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularPresupuesto } = require('../lib/presupuesto');
const mazoValorado = require('./fixtures/mazo-valorado-en-mtginvestor.json');

const carta = (precio, cantidad = 1, extra = {}) => ({
  nombre: 'Carta', cantidad, esFoil: false, set: 'Set', rareza: 'Rare', precio, ...extra
});

const tramoDe = (precio) => calcularPresupuesto([carta(precio)]).tramos.find((t) => t.cartas > 0).id;

// Una carta sin estado ni idioma se valora como inglesa en EX, que paga el 85 % de su precio de Cardmarket.
test('cada tramo aplica su porcentaje sobre el precio en EX', () => {
  assert.equal(calcularPresupuesto([carta(100)]).ofertaCartas, 59.5);
  assert.equal(calcularPresupuesto([carta(10)]).ofertaCartas, 5.1);
  assert.equal(calcularPresupuesto([carta(4)]).ofertaCartas, 0.85);
  assert.equal(calcularPresupuesto([carta(0.6)]).ofertaCartas, 0.05);
});

test('el bulk se paga a tanto alzado por carta, sin rebaja por estado', () => {
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: 'Common' })]).ofertaCartas, 0.3);
});

test('el bulk de rara o mitica se paga aparte del de comun', () => {
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: 'Rare' })]).ofertaCartas, 5);
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: 'Mythic' })]).ofertaCartas, 5);
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: 'Uncommon' })]).ofertaCartas, 0.3);
});

// ManaBox escribe la rareza en minuscula en algunos exports, y una carta sin rareza no
// puede cobrar la tarifa alta por accidente: ante la duda cae en la de comun.
test('la rareza se reconoce sin distinguir mayusculas y a falta de dato paga la baja', () => {
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: 'rare' })]).ofertaCartas, 5);
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: '' })]).ofertaCartas, 0.3);
});

// El tramo sale del precio de Cardmarket, no del rebajado por estado, como en mtginvestor.
test('los limites de tramo caen en el tramo alto', () => {
  assert.equal(tramoDe(20), 'premium');
  assert.equal(tramoDe(5), 'alta');
  assert.equal(tramoDe(1), 'media');
  assert.equal(tramoDe(0.5), 'baja');
});

test('la cantidad multiplica valor y oferta', () => {
  const r = calcularPresupuesto([carta(100, 3)]);
  assert.equal(r.valorMercado, 255);
  assert.equal(r.ofertaCartas, 178.5);
});

// Los factores son los de mtginvestor, que es donde se confirma la oferta al llegar el paquete.
// Si aqui fueran otros, el cliente leeria una cifra y cobraria otra.
test('una carta en otro idioma se rebaja con el factor de su idioma', () => {
  assert.equal(calcularPresupuesto([carta(100, 1, { idioma: 'es' })]).ofertaCartas, 47.6);
  assert.equal(calcularPresupuesto([carta(100, 1, { idioma: 'ja' })]).ofertaCartas, 35.7);
  assert.equal(calcularPresupuesto([carta(100, 1, { idioma: 'zh_cn' })]).ofertaCartas, 35.7);
  assert.equal(calcularPresupuesto([carta(100, 1, { idioma: 'en' })]).ofertaCartas, 59.5);
});

test('un idioma desconocido o sin indicar se valora como ingles', () => {
  assert.equal(calcularPresupuesto([carta(100, 1, { idioma: 'xx' })]).ofertaCartas, 59.5);
  assert.equal(calcularPresupuesto([carta(100, 1, { idioma: '' })]).ofertaCartas, 59.5);
});

// ManaBox apunta near_mint a todo lo que escanea sin que nadie lo haya mirado.
test('la carta mint o near mint se valora como EX', () => {
  assert.equal(calcularPresupuesto([carta(100, 1, { estado: 'NM' })]).ofertaCartas, 59.5);
  assert.equal(calcularPresupuesto([carta(100, 1, { estado: 'MT' })]).ofertaCartas, 59.5);
});

test('la carta peor que EX se rebaja con el factor de su estado', () => {
  assert.equal(calcularPresupuesto([carta(100, 1, { estado: 'GD' })]).ofertaCartas, 49);
  assert.equal(calcularPresupuesto([carta(100, 1, { estado: 'LP' })]).ofertaCartas, 38.5);
  assert.equal(calcularPresupuesto([carta(100, 1, { estado: 'PL' })]).ofertaCartas, 28);
  assert.equal(calcularPresupuesto([carta(100, 1, { estado: 'PO' })]).ofertaCartas, 17.5);
});

test('el valor de mercado ya lleva el estado y el idioma', () => {
  assert.equal(calcularPresupuesto([carta(100, 2, { idioma: 'de', estado: 'GD' })]).valorMercado, 112);
});

test('el tramo sale del precio sin rebajar por idioma', () => {
  const r = calcularPresupuesto([carta(21, 1, { idioma: 'ja' })]);
  assert.equal(r.tramos.find((t) => t.cartas > 0).id, 'premium');
});

test('el bulk se paga igual en cualquier idioma y estado', () => {
  assert.equal(calcularPresupuesto([carta(0.02, 100, { rareza: 'Common', idioma: 'ja', estado: 'PO' })]).ofertaCartas, 0.3);
});

test('el total suma todas las cartas y redondea a dos decimales', () => {
  const r = calcularPresupuesto([
    carta(100), carta(10), carta(2), carta(0.6), carta(0.02, 50, { rareza: 'Common' })
  ]);
  assert.equal(r.valorMercado, 96.56);
  assert.equal(r.ofertaCartas, 65.23);
  assert.equal(r.totalCartas, 54);
});

test('el envio se descuenta de la oferta', () => {
  const r = calcularPresupuesto([carta(100)]);
  assert.equal(r.costeEnvio, 5);
  assert.equal(r.oferta, 54.5);
});

// 168 € y 169 € en premium dan 99,96 € y 100,56 €, a cada lado de los 100 €
test('a partir de 100 € de oferta el envio corre de nuestra cuenta', () => {
  assert.equal(calcularPresupuesto([carta(169)]).costeEnvio, 0);
  assert.equal(calcularPresupuesto([carta(169)]).oferta, 100.56);
  assert.equal(calcularPresupuesto([carta(168)]).costeEnvio, 5);
  assert.equal(calcularPresupuesto([carta(168)]).oferta, 94.96);
});

test('la oferta no baja de cero por descontar el envio', () => {
  assert.equal(calcularPresupuesto([carta(1)]).oferta, 0);
});

test('informa del desglose por tramo', () => {
  const r = calcularPresupuesto([carta(100, 2), carta(0.02, 10, { rareza: 'Common' })]);
  const premium = r.tramos.find((t) => t.id === 'premium');
  assert.equal(premium.cartas, 2);
  assert.equal(premium.valorMercado, 170);
  assert.equal(premium.oferta, 119);
  assert.equal(r.tramos.find((t) => t.id === 'bulk').cartas, 10);
});

test('el bulk de rara y el de comun se desglosan por separado', () => {
  const r = calcularPresupuesto([
    carta(0.02, 10, { rareza: 'Rare' }), carta(0.02, 40, { rareza: 'Common' })
  ]);
  assert.equal(r.tramos.find((t) => t.id === 'bulkRara').cartas, 10);
  assert.equal(r.tramos.find((t) => t.id === 'bulkRara').oferta, 0.5);
  assert.equal(r.tramos.find((t) => t.id === 'bulk').cartas, 40);
  assert.equal(r.tramos.find((t) => t.id === 'bulk').oferta, 0.12);
});

// Una carta sin precio no es bulk: pagarla como bulk seria inventarse que no vale nada.
test('la carta sin precio de Cardmarket queda sin valorar, fuera de los tramos de pago', () => {
  const r = calcularPresupuesto([carta(100), carta(0, 3, { rareza: 'Common' })]);
  const sinPrecio = r.tramos.find((t) => t.id === 'sinPrecio');
  assert.equal(sinPrecio.cartas, 3);
  assert.equal(sinPrecio.oferta, 0);
  assert.equal(r.tramos.find((t) => t.id === 'bulk').cartas, 0);
  assert.equal(r.ofertaCartas, 59.5);
  assert.equal(r.totalCartas, 4);
});

test('marca si la oferta queda por debajo del minimo', () => {
  assert.equal(calcularPresupuesto([carta(100)]).bajoMinimo, false);
  assert.equal(calcularPresupuesto([carta(1)]).bajoMinimo, true);
});

test('el minimo se mira despues de descontar el envio', () => {
  const r = calcularPresupuesto([carta(90)]);
  assert.equal(r.ofertaCartas, 53.55);
  assert.equal(r.bajoMinimo, true);
});

test('una caja de bulk entera se queda muy por debajo del minimo', () => {
  assert.equal(calcularPresupuesto([carta(0.1, 500, { rareza: 'Common' })]).bajoMinimo, true);
});

test('separa el recuento de foils para poder revisarlas', () => {
  const r = calcularPresupuesto([carta(100, 2, { esFoil: true }), carta(10)]);
  assert.equal(r.totalFoils, 2);
});

test('lista las cartas mas caras ordenadas de mayor a menor', () => {
  const r = calcularPresupuesto([carta(5), carta(100), carta(30)]);
  assert.deepEqual(r.masCaras.slice(0, 3).map((c) => c.precio), [100, 30, 5]);
});

test('un mazo sin valor no revienta', () => {
  const r = calcularPresupuesto([]);
  assert.equal(r.oferta, 0);
  assert.equal(r.valorMercado, 0);
  assert.equal(r.bajoMinimo, true);
});

// Mazo real valorado en mtginvestor, en EX, en 418,59 € con las tarifas de octubre de 2026,
// sin envio porque pasa de 100 €. La web llego a dar 527,16 € por el mismo mazo. Si esto se
// mueve, la web vuelve a prometer otra cifra.
test('un mazo da la misma oferta que en mtginvestor', () => {
  const r = calcularPresupuesto(mazoValorado);
  assert.equal(r.valorMercado, 831.33);
  assert.equal(r.ofertaCartas, 418.59);
  assert.equal(r.costeEnvio, 0);
  assert.equal(r.oferta, 418.59);
});
