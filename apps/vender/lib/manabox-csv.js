const { fallo } = require('./manabox');

// Cada carta distinta es un identificador en la consulta de precios a Scryfall, que admite
// 75 por peticion y dos peticiones por segundo. Una coleccion de 1.260 cartas distintas
// tardo 16 segundos en probarse, asi que 2.000 rondan los 25, que es lo mas que se puede
// tener al visitante mirando el boton. Por encima se confirma antes y se valora despues.
const MAXIMO_AL_MOMENTO = 2000;

// Unos dos minutos de consultas y cerca del tope de 3 MB del formulario (ver server.js).
const MAXIMO_CARTAS_DISTINTAS = 10000;

const COLUMNAS_OBLIGATORIAS = ['Scryfall ID', 'Quantity'];

// Un lector minimo de csv: comas, comillas dobles y comillas escapadas duplicandolas. Es lo
// unico que usa el export de ManaBox, y los nombres con coma ("Yomiji, Who Bars the Way")
// llegan entre comillas.
const partirFila = (linea) => {
  const celdas = [];
  let actual = '';
  let entreComillas = false;

  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i];
    if (entreComillas && c === '"' && linea[i + 1] === '"') {
      actual += '"';
      i += 1;
    } else if (c === '"') {
      entreComillas = !entreComillas;
    } else if (c === ',' && !entreComillas) {
      celdas.push(actual);
      actual = '';
    } else {
      actual += c;
    }
  }

  celdas.push(actual);
  return celdas;
};

const lineas = (texto) => String(texto ?? '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());

// Las siglas de Cardmarket, que son las que usa presupuesto.js y las que mtginvestor lee de
// vuelta en el desglose.
const ESTADOS = {
  mint: 'MT', near_mint: 'NM', excellent: 'EX', good: 'GD', light_played: 'LP', played: 'PL', poor: 'PO'
};

// El "Purchase price" no se lee: es lo que ManaBox apunto al escanear, que puede tener años,
// o lo que el vendedor dice que pago. El precio sale de Scryfall, del dia.
const aCarta = (celda) => {
  const acabado = celda('Foil') || 'normal';
  return {
    nombre: celda('Name'),
    cantidad: Number.parseInt(celda('Quantity'), 10) || 0,
    esFoil: acabado !== 'normal',
    set: celda('Set name'),
    rareza: celda('Rarity'),
    precio: 0,
    codigoSet: celda('Set code'),
    numero: celda('Collector number'),
    manaboxId: celda('ManaBox ID'),
    scryfallId: celda('Scryfall ID'),
    acabado,
    estado: ESTADOS[celda('Condition').toLowerCase()] ?? '',
    idioma: celda('Language').toLowerCase().replace('-', '_')
  };
};

const contarDistintas = (cartas) => new Set(cartas.map(({ scryfallId }) => scryfallId)).size;

const esListaGrande = (cartas) => contarDistintas(cartas) > MAXIMO_AL_MOMENTO;

const leerCsvManabox = (texto) => {
  const [cabecera, ...filas] = lineas(texto);
  if (!cabecera) throw fallo('CSV_NO_VALIDO');

  const columnas = partirFila(cabecera).map((c) => c.trim());
  if (!COLUMNAS_OBLIGATORIAS.every((c) => columnas.includes(c))) throw fallo('CSV_NO_VALIDO');

  const cartas = filas
    .map(partirFila)
    .map((celdas) => aCarta((nombre) => (celdas[columnas.indexOf(nombre)] ?? '').trim()))
    .filter(({ cantidad }) => cantidad > 0);

  if (!cartas.length) throw fallo('CSV_VACIO');
  if (contarDistintas(cartas) > MAXIMO_CARTAS_DISTINTAS) throw fallo('CSV_DEMASIADO_GRANDE');

  return cartas;
};

module.exports = { leerCsvManabox, esListaGrande, contarDistintas, lineas, partirFila, MAXIMO_AL_MOMENTO, MAXIMO_CARTAS_DISTINTAS };
