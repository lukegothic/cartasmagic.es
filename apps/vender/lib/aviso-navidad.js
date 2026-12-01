const { NAVIDAD } = require('./textos');

const ULTIMO_DIA = '2026-12-12';

// El servidor corre en UTC y la fecha que lee el vendedor es la de Madrid.
const diaEnMadrid = (ahora) => ahora.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });

// Se apaga solo: pasado el ultimo dia el aviso prometeria un plazo que ya no se cumple.
const avisoNavidad = (ahora) => (diaEnMadrid(ahora) <= ULTIMO_DIA ? NAVIDAD.aviso : null);

module.exports = { avisoNavidad };
