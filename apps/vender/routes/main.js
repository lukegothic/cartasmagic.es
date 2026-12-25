const { randomUUID } = require('node:crypto');
const { validarLead, componerCorreo, validarLeadMazo } = require('../lib/lead');
const { componerCorreoMazo, componerListaGrandeRecibida, componerListaGrandeSinValorar } = require('../lib/correo-manabox');
const { descargarMazo } = require('../lib/manabox-fetch');
const { leerCsvManabox, esListaGrande } = require('../lib/manabox-csv');
const { ponerPrecios } = require('../lib/scryfall-precios');
const { crearLimitador } = require('../lib/limite');
const { enviarAviso } = require('../lib/mailer');
const { mensajeDeError } = require('../lib/mensajes-error');
const { buscarCodigosPostales } = require('../lib/codigo-postal');
const { componerLeadConfirmado, rangoDeCartas } = require('../lib/lead-confirmado');
const { enviarEventoGa4 } = require('../lib/ga4-servidor');
const { componerConteo, esConteoConocido } = require('../lib/conteo-formulario');
const { avisoNavidad } = require('../lib/aviso-navidad');
const textos = require('../lib/textos');
const meta = require('../lib/metadatos');
const { ACTUALIZADA, CARTAS, formatoPrecio } = require('../lib/hotlist-cartas');

// El mensaje se deriva del codigo ya fusionado, asi que ninguna llamada puede pintar un
// aviso vacio por olvidarse de pasarlo.
const conMensaje = (datos) => ({ ...datos, mensajeError: datos.errorCode ? mensajeDeError(datos.errorCode) : null });

// Pintar la confirmacion desde el POST hacia que recargar o ir atras y adelante disparara
// otra vez generate_lead, y podia repetir el envio. El POST deja una marca de un solo uso
// y redirige; la confirmacion la gasta al pintarse, asi que volver a ella ya no la encuentra
// y pinta la confirmacion sin apuntar el lead. Sin marca no se manda al formulario: un
// navegador que bloquea la cookie veria el formulario vacio y volveria a enviarlo. La
// cookie va limitada a la ruta de confirmacion para que no viaje en ninguna otra peticion.
const RECEIVED_MARKER = 'lead_recibido';
const MARKER_LIFETIME_MS = 10 * 60 * 1000;

const hasMarker = (req) =>
  (req.headers.cookie ?? '').split(';').some((pair) => pair.trim().startsWith(`${RECEIVED_MARKER}=`));

const confirmationPath = (route) => `${route}/recibido`;

const markerOptions = (route) => ({ path: confirmationPath(route), httpOnly: true, sameSite: 'lax' });

// req.route.path es la ruta declarada del POST, asi que no hace falta repetirla al llamar.
const redirectToConfirmation = (req, res) => {
  const route = req.route.path;
  res.cookie(RECEIVED_MARKER, '1', { ...markerOptions(route), maxAge: MARKER_LIFETIME_MS });
  res.redirect(303, confirmationPath(route));
};

// Sin await: el lead ya esta aceptado y el correo enviado, y GA4 no puede hacer esperar al
// visitante. enviarEventoGa4 no lanza, asi que la promesa suelta no deja un rechazo sin
// atender. Un client_id nuevo por lead, porque el servidor no sabe nada del navegador.
const confirmarLead = ({ formulario, rangoCartas, codigoPostal }) => {
  enviarEventoGa4(componerLeadConfirmado({ formulario, rangoCartas, codigoPostal, clientId: randomUUID() }));
};

const mountConfirmation = (app, route, view) =>
  app.get(confirmationPath(route), (req, res) => {
    const shouldTrackLead = hasMarker(req);
    if (shouldTrackLead) res.clearCookie(RECEIVED_MARKER, markerOptions(route));
    view(res, { enviado: true, noindex: true, shouldTrackLead });
  });

module.exports = (app) => {
  // Lo pinta el layout en todas las paginas: como local de ruta habria que pasarlo en cada una.
  app.locals.clarityId = process.env.CLARITY_PROJECT_ID;

  app.get('/', (req, res) => {
    res.render('index', {
      ...meta.INDEX,
      ld_json: meta.indexLdJson(),
      textos,
      avisoNavidad: avisoNavidad(new Date()),
      faq: textos.PROCESO_FAQ
    });
  });

  app.get('/como-vender-cartas-magic', (req, res) => {
    res.render('como-vender-cartas-magic', {
      ...meta.COMPARATIVA,
      ld_json: meta.comparativaLdJson(),
      textos,
      faq: null
    });
  });

  app.get('/vender-cartas-magic-madrid', (req, res) => {
    res.render('vender-cartas-magic-madrid', {
      ...meta.MADRID,
      ld_json: meta.madridLdJson(),
      textos,
      testimonios: textos.PORTADA.testimonios.lista.filter(({ ciudad }) => ciudad === 'Madrid'),
      faq: textos.MADRID.faq
    });
  });

  const vistaValoracion = (res, extra = {}) =>
    res.render('valoracion-cartas-magic', conMensaje({
      ...meta.VALORACION,
      ld_json: meta.valoracionLdJson(),
      textos,
      avisoNavidad: avisoNavidad(new Date()),
      faq: null,
      enviado: false,
      errorCode: null,
      etiquetaConversion: 'valoracion',
      valores: {},
      textoRecibido: textos.VALORACION.textoRecibido,
      ...extra
    }));

  // Se limita por correo y no por ip por lo mismo que en manabox: detras de un proxy o de
  // un operador movil muchos visitantes distintos comparten ip, y el tope acabaria frenando
  // a quien no ha repetido nada. Repetir el mismo correo si es lo que delata el abuso.
  const permitirValoracion = crearLimitador();

  app.get('/valoracion-cartas-magic', (req, res) => vistaValoracion(res));

  app.post('/valoracion-cartas-magic', async (req, res) => {
    const { error, lead, valores } = validarLead(req.body);
    if (error) return vistaValoracion(res.status(400), { errorCode: error, valores });

    // El bloqueo del navegador no cubre a quien manda el POST con curl o con dos pestanas,
    // y cada repeticion es un correo mas.
    if (!permitirValoracion(`correo:${lead.email}`)) {
      return vistaValoracion(res.status(429), { errorCode: 'DEMASIADOS_INTENTOS', valores });
    }

    try {
      await enviarAviso(componerCorreo(lead));
    } catch (err) {
      console.error('Fallo al enviar el aviso de lead:', err);
      return vistaValoracion(res.status(500), { errorCode: 'ENVIO_FALLIDO', valores });
    }

    confirmarLead({ formulario: 'valoracion', rangoCartas: lead.volumen, codigoPostal: lead.codigoPostal });
    redirectToConfirmation(req, res);
  });

  mountConfirmation(app, '/valoracion-cartas-magic', vistaValoracion);

  const vistaManabox = (res, extra = {}) =>
    res.render('presupuesto-manabox', conMensaje({
      ...meta.MANABOX,
      ld_json: meta.manaboxLdJson(),
      textos,
      avisoNavidad: avisoNavidad(new Date()),
      faq: null,
      enviado: false,
      errorCode: null,
      etiquetaConversion: 'manabox',
      valores: {},
      textoRecibido: textos.MANABOX.textoRecibido,
      ...extra
    }));

  const permitirPresupuesto = crearLimitador();

  // El csv llega sin precios: se le ponen los del dia antes de valorar, y queda con la misma
  // forma que un mazo descargado, asi que el resto del camino no distingue el origen. Una
  // lista grande sale de aqui todavia sin ellos.
  const leerColeccionCsv = async (csv) => {
    const cartas = leerCsvManabox(csv);
    const estaPendiente = esListaGrande(cartas);
    return {
      nombre: textos.MANABOX.csv.nombreLista,
      formato: '',
      esCsv: true,
      estaPendiente,
      cartas: estaPendiente ? cartas : await ponerPrecios(cartas)
    };
  };

  // Corre con el visitante ya confirmado, sin nadie que la espere. No puede rechazar: un
  // rechazo sin atender cierra el proceso (ver server.js).
  const valorarListaGrande = async ({ lead, mazo }) => {
    try {
      const cartas = await ponerPrecios(mazo.cartas);
      await enviarAviso(componerCorreoMazo({ lead, mazo, cartas }));
    } catch (err) {
      console.error('Fallo al valorar una lista grande:', err);
      try {
        await enviarAviso(componerListaGrandeSinValorar({ lead, cartas: mazo.cartas }));
      } catch (errAviso) {
        console.error('Fallo al avisar de una lista grande sin valorar:', errAviso);
      }
    }
  };

  app.get('/presupuesto-manabox', (req, res) => vistaManabox(res));

  app.post('/presupuesto-manabox', async (req, res) => {
    const { error, lead, valores } = validarLeadMazo(req.body);
    if (error) return vistaManabox(res.status(400), { errorCode: error, valores });

    // Se limita por mazo y no por ip: detrás de un proxy, de un operador móvil o de una red
    // compartida, muchos visitantes distintos llegan con la misma ip, y un limite por ip
    // bloquearía a gente que no ha hecho nada. Repetir el mismo mazo si es abuso.
    // El csv no tiene id de mazo, asi que se limita por correo, como la valoracion.
    if (!permitirPresupuesto(lead.csv ? `csv:${lead.email}` : `mazo:${lead.idMazo}`)) {
      return vistaManabox(res.status(429), { errorCode: 'DEMASIADOS_INTENTOS', valores });
    }

    let mazo;
    try {
      mazo = lead.csv ? await leerColeccionCsv(lead.csv) : await descargarMazo(lead.idMazo);
    } catch (err) {
      // Un fallo aquí es casi siempre un mazo privado o borrado, o un fichero que no es de
      // ManaBox, así que es un 400. Si lo que falla es Scryfall, el visitante no ha hecho
      // nada mal y puede volver a probar: 503.
      const status = err.code === 'PRECIOS_NO_DISPONIBLES' ? 503 : 400;
      return vistaManabox(res.status(status), { errorCode: err.code ?? 'MAZO_NO_ACCESIBLE', valores });
    }

    try {
      await enviarAviso(mazo.estaPendiente
        ? componerListaGrandeRecibida({ lead, cartas: mazo.cartas })
        : componerCorreoMazo({ lead, mazo, cartas: mazo.cartas }));
    } catch (err) {
      console.error('Fallo al enviar el presupuesto de ManaBox:', err);
      return vistaManabox(res.status(500), { errorCode: 'ENVIO_FALLIDO', valores });
    }

    confirmarLead({
      formulario: 'manabox',
      rangoCartas: rangoDeCartas(mazo.cartas.reduce((total, { cantidad }) => total + cantidad, 0)),
      codigoPostal: lead.codigoPostal
    });
    if (mazo.estaPendiente) valorarListaGrande({ lead, mazo });
    redirectToConfirmation(req, res);
  });

  mountConfirmation(app, '/presupuesto-manabox', vistaManabox);

  // Los pasos de los formularios para quien no ha aceptado las cookies (#20). Un bot se
  // contesta igual que un paso valido para no darle pistas de que se le descarta. GA4 va
  // sin await por lo mismo que en confirmarLead.
  app.post('/conteo-formulario', (req, res) => {
    const datos = { ...req.body };
    if (!esConteoConocido(datos)) return res.sendStatus(400);
    const cuerpo = componerConteo({ datos, userAgent: req.get('user-agent'), clientId: randomUUID() });
    if (cuerpo) enviarEventoGa4(cuerpo);
    res.sendStatus(204);
  });

  // El listado solo cambia al regenerar data/codigos-postales.tsv, asi que el navegador puede
  // guardar cada respuesta un dia y no repetir la peticion al borrar y volver a teclear.
  app.get('/codigos-postales', (req, res) => {
    res.set('Cache-Control', 'public, max-age=86400');
    res.json(buscarCodigosPostales(req.query.q));
  });

  // El enlace a la guia de estados va al hub, que es donde vive el contenido. Con utm para
  // saber cuanta gente cruza de un dominio al otro, igual que el enlace del pie.
  const ENLACE_ESTADOS = 'https://cartasmagic.es/blog/estado-de-la-carta-nm-ex-gd-lp?utm_source=vendercartasmagic&utm_medium=hotlist&utm_campaign=estados';

  app.get('/hotlist', (req, res) => {
    res.render('hotlist', {
      ...meta.HOTLIST,
      ld_json: meta.hotlistLdJson(),
      textos,
      faq: null,
      cartas: CARTAS,
      actualizada: ACTUALIZADA,
      formatoPrecio,
      enlaceEstados: ENLACE_ESTADOS
    });
  });

  app.get('/contacto', (req, res) => {
    res.render('contacto', {
      ...meta.CONTACTO,
      ld_json: meta.contactoLdJson(),
      textos,
      faq: null
    });
  });

  app.get('/aviso-legal', (req, res) => {
    res.render('aviso-legal', {
      ...meta.AVISO_LEGAL,
      ld_json: meta.avisoLegalLdJson(),
      textos,
      faq: null,
      noindex: true
    });
  });
};
