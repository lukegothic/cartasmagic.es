const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn } = require('node:child_process');

// El manejador de errores y las cabeceras viven en server.js, asi que hay que levantarlo
// entero. Va en un puerto fijo porque el servidor no dice en cual acaba escuchando.
const PUERTO = Number(process.env.PUERTO_TEST_ERROR) || 3989;
const BASE = `http://127.0.0.1:${PUERTO}`;

// Un formulario que pasa del limite del cuerpo hace que el parser lance, y ese error llega
// al manejador sin tener que montar una ruta solo para tests.
const provocarError = () =>
  fetch(`${BASE}/valoracion-cartas-magic`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `notas=${'a'.repeat(200_000)}`
  });

let servidor;

before(async () => {
  // server.js busca views y public relativos al directorio de trabajo.
  servidor = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PUERTO) },
    stdio: 'ignore'
  });

  for (let intento = 0; intento < 50; intento += 1) {
    try {
      await fetch(`${BASE}/health`);
      return;
    } catch {
      await new Promise((cumplir) => setTimeout(cumplir, 100));
    }
  }

  servidor.kill();
  throw new Error('el servidor no llego a levantarse');
});

after(() => servidor?.kill());

test('un error del servidor responde con una pagina dentro del layout', async () => {
  const respuesta = await provocarError();
  const html = await respuesta.text();

  assert.equal(respuesta.status, 500);
  assert.match(respuesta.headers.get('content-type'), /^text\/html/);
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<h1>Algo ha fallado<\/h1>/);
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.match(html, /contacto@vendercartasmagic\.es/);
  assert.doesNotMatch(html, /Something broke!/);
});

for (const [nombre, pedir] of [
  ['una pagina', () => fetch(`${BASE}/`)],
  ['un fichero estatico', () => fetch(`${BASE}/consentimiento.js`)],
  ['la pagina de error', provocarError]
]) {
  test(`${nombre} lleva las cabeceras de seguridad`, async () => {
    const { headers } = await pedir();

    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(headers.get('x-frame-options'), 'DENY');
  });
}
