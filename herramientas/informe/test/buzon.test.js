const test = require('node:test');
const assert = require('node:assert/strict');
const { configuracionBuzon, consultaGmail } = require('../lib/buzon');

test('sin usuario o clave de IMAP no hay buzon que leer', () => {
  assert.equal(configuracionBuzon({}), null);
  assert.equal(configuracionBuzon({ IMAP_USER: 'yo@gmail.com' }), null);
});

test('la configuracion toma las direcciones de la web por defecto y el usuario como propia', () => {
  const config = configuracionBuzon({ IMAP_USER: 'Yo@Gmail.com', IMAP_PASS: 'clave' });
  assert.equal(config.host, 'imap.gmail.com');
  assert.deepEqual(config.propias, ['yo@gmail.com']);
  assert.deepEqual(config.deLaWeb, [
    'valoracion@cartasmagic.es', 'contacto@cartasmagic.es',
    'valoracion@vendercartasmagic.es', 'contacto@vendercartasmagic.es'
  ]);
});

test('las direcciones de la web se pueden cambiar por entorno', () => {
  const config = configuracionBuzon({ IMAP_USER: 'yo@gmail.com', IMAP_PASS: 'clave', LEADS_DIRECCIONES_WEB: ' A@web.es , b@web.es ' });
  assert.deepEqual(config.deLaWeb, ['a@web.es', 'b@web.es']);
});

test('la busqueda de Gmail trae lo que entra y sale por la web y lo que se manda desde el buzon', () => {
  const consulta = consultaGmail({ deLaWeb: ['a@web.es'], propias: ['yo@gmail.com'] }, 30);
  assert.equal(consulta, 'newer_than:30d {from:a@web.es to:a@web.es from:yo@gmail.com}');
});
