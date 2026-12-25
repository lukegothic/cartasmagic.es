const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const textos = require('./lib/textos');
const meta = require('./lib/metadatos');
const app = express();
const port = process.env.PORT || process.argv[2] || 3000;

// Configurar motor de plantillas EJS
app.set('view engine', 'ejs');
app.set('views', 'views');
app.use(expressLayouts);

// Sin Content-Security-Policy todavia: los formularios y la medicion del embudo van en
// scripts en linea, y una CSP que los deje pasar con 'unsafe-inline' no protege de nada.
// Llegara cuando esos scripts se muevan a ficheros de public/. Va antes que static para
// que los ficheros servidos tambien lleven las cabeceras.
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY'
  });
  next();
});

// El csv de ManaBox viaja en el formulario y por defecto solo caben 100 kb: una coleccion de
// 10.000 cartas pasa de 2 MB ya codificada. Se amplia solo en esa ruta. Va antes que el
// general porque el primero que lee el cuerpo es el que manda.
app.use('/presupuesto-manabox', express.urlencoded({ extended: false, limit: '3mb' }));
app.use(express.urlencoded({ extended: false }));

// Serve static files
app.use(express.static('public'));

// Rutas principales
require('./routes/main')(app);

// Herramienta interna, detras de la clave de VALORACION_PRIVADA_PASSWORD. Fuera del
// sitemap y bloqueada en robots.txt, pero lo que la cierra de verdad es la clave.
require('./routes/valoracion-privada').montarValoracionPrivada(app);

// Health check (útil para monitorizar)
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', {
    ...meta.ERROR_SERVIDOR,
    noindex: true,
    ld_json: '{}',
    textos
  });
});

app.listen(port, () => {
  console.log(`✅ Serving on port ${port}`);
});

// Global error handlers to prevent crashes
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
