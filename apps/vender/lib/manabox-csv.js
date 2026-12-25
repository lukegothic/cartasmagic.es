const { fallo } = require('./manabox');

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

const contarDistintas = (cartas) => new Set(cartas.map(({ scryfallId }) => scryfallId)).size;

// La lista se valora a mano en mtginvestor con el fichero del cliente, asi que aqui solo se lee
// lo que hace falta para comprobar que es de ManaBox y contar las cartas.
const leerCsvManabox = (texto) => {
  const [cabecera, ...filas] = lineas(texto);
  if (!cabecera) throw fallo('CSV_NO_VALIDO');

  const columnas = partirFila(cabecera).map((c) => c.trim());
  if (!COLUMNAS_OBLIGATORIAS.every((c) => columnas.includes(c))) throw fallo('CSV_NO_VALIDO');

  const cartas = filas
    .map(partirFila)
    .map((celdas) => ({
      cantidad: Number.parseInt(celdas[columnas.indexOf('Quantity')], 10) || 0,
      scryfallId: (celdas[columnas.indexOf('Scryfall ID')] ?? '').trim()
    }))
    .filter(({ cantidad }) => cantidad > 0);

  if (!cartas.length) throw fallo('CSV_VACIO');

  return cartas;
};

module.exports = { leerCsvManabox, contarDistintas, lineas, partirFila };
