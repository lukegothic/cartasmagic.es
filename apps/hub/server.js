const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const path = require('node:path');
const { enlaceVender, VALORACION } = require('./lib/enlaces');
const textos = require('./lib/textos');
const { grafo, ERROR } = require('./lib/metadatos');
const app = express();

// gtag.js lo inyecta consentimiento.js solo tras aceptar, y sus medidas salen hacia
// *.google-analytics.com y *.google.com, que es lo minimo que pide la guia de CSP de
// Google para GA4 sin publicidad. Fuentes y mana.css vienen de los CDN del layout. El
// JSON-LD en linea no es un script ejecutable, asi que script-src no lo bloquea.
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://www.googletagmanager.com",
  "connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com",
  "img-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com",
  "style-src 'self' https://fonts.googleapis.com https://cdn.jsdelivr.net",
  "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');
const port = process.env.PORT || process.argv[2] || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);

// Va antes que static para que los ficheros servidos tambien las lleven.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': CSP
  });
  next();
});

// redirect: false porque las fotos de los articulos viven en public/blog/<slug>/. Con el
// valor por defecto, static ve que ese directorio existe y manda un 301 a la URL con
// barra final, quedandose con /blog y con la del articulo antes de que las vean las rutas.
app.use(express.static(path.join(__dirname, 'public'), { redirect: false }));

require('./routes/main')(app);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', {
    ...ERROR,
    conNav: true,
    noindex: true,
    ld_json: grafo(),
    textos,
    cta: enlaceVender(VALORACION, '500')
  });
});

app.listen(port, () => {
  console.log(`✅ Serving on port ${port}`);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
