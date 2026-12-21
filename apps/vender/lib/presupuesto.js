// Cortes de tramo por precio de carta. No se configuran: mueven la forma del calculo,
// no su agresividad, y esa es la parte que casi nunca cambia.
// Las cartas de bulk se pagan a tanto alzado por unidad y no por porcentaje, porque el
// porcentaje sobre céntimos no compensa el trabajo de clasificarlas.
//
// La etiqueta llega al cliente, en el csv del presupuesto, pero no se lleva a
// textos-correo.js: describe el corte de su propia fila y se lee al lado de el. Separarlas
// deja cambiar un corte sin tocar su etiqueta, y el csv pasaria a mentir sin que falle nada.
// El bulk se parte en dos porque una rara de bulk se revende y una comun no. Es lo que
// hacen las tiendas europeas que publican sus tarifas, con un factor de diez entre una y
// otra. La rareza la trae ManaBox en cada carta, asi que el corte no cuesta nada.
const TRAMOS = [
  { id: 'premium', desde: 20, variable: 'TRAMO_PREMIUM_PCT', porDefecto: 70, etiqueta: 'Cartas de 20 € o más' },
  { id: 'alta', desde: 5, variable: 'TRAMO_ALTA_PCT', porDefecto: 60, etiqueta: 'Cartas de 5 a 20 €' },
  { id: 'media', desde: 1, variable: 'TRAMO_MEDIA_PCT', porDefecto: 25, etiqueta: 'Cartas de 1 a 5 €' },
  { id: 'baja', desde: 0.5, variable: 'TRAMO_BAJA_PCT', porDefecto: 10, etiqueta: 'Cartas de 0,50 a 1 €' },
  { id: 'bulkRara', desde: 0, soloRaras: true, variable: 'TRAMO_BULK_RARA_EUR', porDefecto: 0.05, porUnidad: true, etiqueta: 'Bulk de rara o mítica (menos de 0,50 €)' },
  { id: 'bulk', desde: 0, variable: 'TRAMO_BULK_EUR', porDefecto: 0.003, porUnidad: true, etiqueta: 'Bulk de común o infrecuente (menos de 0,50 €)' }
];

// Las que ManaBox marca como rara o mitica. Una carta sin rareza cae en la tarifa de
// comun: el dato que falta nunca debe cobrar de mas.
const RAREZAS_ALTAS = ['rare', 'mythic'];

const esRara = (rareza) => RAREZAS_ALTAS.includes(String(rareza ?? '').trim().toLowerCase());

// Los factores por defecto de mtginvestor (services/collection_valuation.py), que es donde se
// confirma la oferta al llegar el paquete: con otros, el cliente leeria una cifra y cobraria
// otra. Faltan mint y near mint, que alli valen 1 pero cuentan como EX en los dos sitios porque
// ManaBox apunta near_mint a todo lo que escanea. La carta sin estado (la de un mazo enlazado)
// tambien es EX. El bulk no se toca: se paga por carta, no por su precio.
const FACTORES_ESTADO = { EX: 0.85, GD: 0.7, LP: 0.55, PL: 0.4, PO: 0.25 };

// El estado con que se valora la carta, que es el que lee mtginvestor en el desglose.
const estadoValorado = (estado) => (Object.hasOwn(FACTORES_ESTADO, estado) ? estado : 'EX');

// El idioma que no se conoce o no se indica se valora como ingles, igual que en mtginvestor.
// ManaBox escribe el chino como zh_cn y zh_tw, y Scryfall como zhs y zht.
const FACTORES_IDIOMA = {
  fr: 0.8, de: 0.8, es: 0.8, it: 0.8, pt: 0.8,
  ja: 0.6, ko: 0.6, ru: 0.6, zh_cn: 0.6, zh_tw: 0.6, zhs: 0.6, zht: 0.6
};

const factorEstado = (estado) => FACTORES_ESTADO[estadoValorado(estado)];

const factorIdioma = (idioma) => FACTORES_IDIOMA[idioma] ?? 1;

// Una carta sin precio no es bulk: pagarla como bulk seria dar por hecho que no vale nada.
const SIN_PRECIO = { id: 'sinPrecio', etiqueta: 'Sin precio en Cardmarket' };

const OFERTA_MINIMA_POR_DEFECTO = 50;
const COSTE_ENVIO_POR_DEFECTO = 5;
// Desde esta oferta el envio corre de nuestra cuenta: en un lote de ese tamaño, descontarlo
// cuesta mas en ventas perdidas de lo que ahorra. Igual que en mtginvestor.
const ENVIO_GRATIS_DESDE_POR_DEFECTO = 100;
const PORCENTAJE_MAXIMO = 100;

// Una variable mal escrita no debe cambiar la oferta sin avisar: se ignora y se avisa por el log.
const numeroValido = (bruto, porDefecto, maximo) => {
  if (bruto === undefined || String(bruto).trim() === '') return porDefecto;

  const valor = Number(bruto);
  if (!Number.isFinite(valor) || valor < 0 || valor > maximo) {
    console.warn(`Valor no válido para la configuración del presupuesto: ${bruto}. Se usa ${porDefecto}`);
    return porDefecto;
  }

  return valor;
};

const leerTramos = (entorno = process.env) =>
  TRAMOS.map(({ id, desde, soloRaras, variable, porDefecto, porUnidad, etiqueta }) => {
    const valor = numeroValido(entorno[variable], porDefecto, porUnidad ? Infinity : PORCENTAJE_MAXIMO);
    return porUnidad
      ? { id, desde, soloRaras, etiqueta, porUnidad: valor }
      : { id, desde, soloRaras, etiqueta, porcentaje: valor / 100 };
  });

const leerOfertaMinima = (entorno = process.env) =>
  numeroValido(entorno.OFERTA_MINIMA, OFERTA_MINIMA_POR_DEFECTO, Infinity);

const leerCosteEnvio = (entorno = process.env) =>
  numeroValido(entorno.COSTE_ENVIO, COSTE_ENVIO_POR_DEFECTO, Infinity);

const leerEnvioGratisDesde = (entorno = process.env) =>
  numeroValido(entorno.ENVIO_GRATIS_DESDE, ENVIO_GRATIS_DESDE_POR_DEFECTO, Infinity);

// Recibe la oferta de las cartas ya redondeada, la misma que se compara en el correo y en el csv.
const costeEnvioPara = (ofertaCartas, entorno = process.env) =>
  ofertaCartas >= leerEnvioGratisDesde(entorno) ? 0 : leerCosteEnvio(entorno);

const redondear = (valor) => Math.round(valor * 100) / 100;

// El tramo sale del precio de Cardmarket y la rebaja por estado e idioma se aplica despues,
// como en mtginvestor: si la rebaja decidiera el tramo, las dos cifras no cuadrarian.
const valorarCarta = (tramos, { precio, cantidad, rareza, estado, idioma }) => {
  if (!(precio > 0)) return { tramo: SIN_PRECIO, valorMercado: 0, oferta: 0 };

  const tramo = tramos.find(({ desde, soloRaras }) => precio >= desde && (!soloRaras || esRara(rareza)));
  const valorMercado = precio * factorEstado(estado) * factorIdioma(idioma) * cantidad;
  const oferta = tramo.porUnidad !== undefined ? tramo.porUnidad * cantidad : valorMercado * tramo.porcentaje;
  return { tramo, valorMercado, oferta };
};

const calcularPresupuesto = (cartas, entorno = process.env) => {
  const tramos = [...leerTramos(entorno), SIN_PRECIO];
  const acumulado = new Map(tramos.map(({ id }) => [id, { cartas: 0, valorMercado: 0, oferta: 0 }]));

  cartas.forEach((carta) => {
    const { tramo, valorMercado, oferta } = valorarCarta(tramos, carta);
    const fila = acumulado.get(tramo.id);
    fila.cartas += carta.cantidad;
    fila.valorMercado += valorMercado;
    fila.oferta += oferta;
  });

  const valorMercado = redondear([...acumulado.values()].reduce((s, f) => s + f.valorMercado, 0));
  const ofertaCartas = redondear([...acumulado.values()].reduce((s, f) => s + f.oferta, 0));
  const costeEnvio = costeEnvioPara(ofertaCartas, entorno);
  const oferta = Math.max(0, redondear(ofertaCartas - costeEnvio));

  return {
    valorMercado,
    ofertaCartas,
    costeEnvio,
    oferta,
    bajoMinimo: oferta < leerOfertaMinima(entorno),
    totalCartas: cartas.reduce((s, c) => s + c.cantidad, 0),
    totalFoils: cartas.filter((c) => c.esFoil).reduce((s, c) => s + c.cantidad, 0),
    masCaras: [...cartas].sort((a, b) => b.precio - a.precio),
    tramos: tramos.map(({ id, etiqueta }) => {
      const fila = acumulado.get(id);
      return {
        id,
        etiqueta,
        cartas: fila.cartas,
        valorMercado: redondear(fila.valorMercado),
        oferta: redondear(fila.oferta)
      };
    })
  };
};

module.exports = { calcularPresupuesto, valorarCarta, estadoValorado, leerTramos, leerOfertaMinima, leerEnvioGratisDesde, costeEnvioPara, SIN_PRECIO };
