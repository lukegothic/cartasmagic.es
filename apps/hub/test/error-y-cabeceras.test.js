const { test, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawn } = require('node:child_process');

// Puerto distinto del de rutas-blog.test.js: node --test corre cada fichero en su propio
// proceso y a la vez, y dos servidores no pueden escuchar en el mismo.
const PUERTO = Number(process.env.PUERTO_TEST_ERROR) || 3988;
const BASE = `http://127.0.0.1:${PUERTO}`;

// Un slug con el escape %-codificado roto hace que el router lance al decodificarlo, y
// ese error llega al manejador de errores sin tener que montar una ruta solo para tests.
const URL_QUE_FALLA = `${BASE}/blog/%E0%A4%A`;

let servidor;

before(async () => {
  servidor = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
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
  const respuesta = await fetch(URL_QUE_FALLA);
  const html = await respuesta.text();

  assert.equal(respuesta.status, 500);
  assert.match(respuesta.headers.get('content-type'), /^text\/html/);
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<h1 class="logo-text">500<\/h1>/);
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.doesNotMatch(html, /Something broke!/);
});

const cabecerasDe = async (url) => (await fetch(url)).headers;

for (const [nombre, url] of [
  ['una pagina', `${BASE}/`],
  ['un fichero estatico', `${BASE}/consentimiento.js`],
  ['la pagina de error', URL_QUE_FALLA]
]) {
  test(`${nombre} lleva las cabeceras de seguridad`, async () => {
    const cabeceras = await cabecerasDe(url);

    assert.equal(cabeceras.get('x-content-type-options'), 'nosniff');
    assert.equal(cabeceras.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(cabeceras.get('x-frame-options'), 'DENY');
    assert.ok(cabeceras.get('content-security-policy'));
  });
}

const directivas = async () => {
  const csp = (await cabecerasDe(`${BASE}/`)).get('content-security-policy') ?? '';
  return Object.fromEntries(
    csp
      .split(';')
      .map((directiva) => directiva.trim().split(/\s+/))
      .filter(([nombre]) => nombre)
      .map(([nombre, ...fuentes]) => [nombre, fuentes])
  );
};

test('la CSP deja cargar gtag.js y enviar las medidas a Google Analytics', async () => {
  const csp = await directivas();

  assert.ok(csp['script-src'].includes("'self'"));
  assert.ok(csp['script-src'].includes('https://www.googletagmanager.com'));
  assert.ok(csp['connect-src'].includes('https://*.google-analytics.com'));
  assert.ok(csp['img-src'].includes('https://*.google-analytics.com'));
});

test('la CSP deja cargar las fuentes y la hoja de mana del layout', async () => {
  const csp = await directivas();

  assert.ok(csp['style-src'].includes('https://fonts.googleapis.com'));
  assert.ok(csp['style-src'].includes('https://cdn.jsdelivr.net'));
  assert.ok(csp['font-src'].includes('https://fonts.gstatic.com'));
  assert.ok(csp['font-src'].includes('https://cdn.jsdelivr.net'));
});

test('la CSP no deja ejecutar scripts en linea ni meter la pagina en un marco', async () => {
  const csp = await directivas();

  assert.ok(!csp['script-src'].includes("'unsafe-inline'"));
  assert.deepEqual(csp['frame-ancestors'], ["'none'"]);
});
