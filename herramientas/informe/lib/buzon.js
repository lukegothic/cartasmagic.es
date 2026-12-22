const { ImapFlow } = require('imapflow');
const { aMensaje } = require('./leads-sin-respuesta');

// El buzon de negocio se lee por IMAP con la misma clave de aplicacion de Gmail que usa la
// web para mandar los avisos. La API de Gmail pediria OAuth con verificacion de Google para
// una cuenta personal, y esto no.
const HOST_POR_DEFECTO = 'imap.gmail.com';
const DE_LA_WEB_POR_DEFECTO = 'valoracion@cartasmagic.es,contacto@cartasmagic.es,valoracion@vendercartasmagic.es,contacto@vendercartasmagic.es';

// Un lead que lleva mas de un mes sin respuesta ya no se va a recuperar con un aviso.
const DIAS = 30;

const lista = (texto) => String(texto ?? '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);

const configuracionBuzon = (entorno = process.env) => {
  if (!entorno.IMAP_USER || !entorno.IMAP_PASS) return null;
  return {
    host: entorno.IMAP_HOST || HOST_POR_DEFECTO,
    usuario: entorno.IMAP_USER,
    clave: entorno.IMAP_PASS,
    propias: lista(entorno.IMAP_USER),
    deLaWeb: lista(entorno.LEADS_DIRECCIONES_WEB || DE_LA_WEB_POR_DEFECTO)
  };
};

// Busqueda de Gmail (X-GM-RAW): lo que llega a la web o sale de ella, y lo que se manda
// desde el buzon personal, que tambien cuenta como respuesta.
const consultaGmail = ({ deLaWeb, propias }, dias = DIAS) => {
  const terminos = [...deLaWeb.flatMap((d) => [`from:${d}`, `to:${d}`]), ...propias.map((p) => `from:${p}`)];
  return `newer_than:${dias}d {${terminos.join(' ')}}`;
};

// En "Todos" estan a la vez lo recibido, lo enviado y lo archivado. Su nombre cambia con el
// idioma de la cuenta, asi que se busca por su marca de carpeta especial y no por nombre.
const leerMensajes = async (config) => {
  const cliente = new ImapFlow({
    host: config.host,
    port: 993,
    secure: true,
    auth: { user: config.usuario, pass: config.clave },
    logger: false
  });

  await cliente.connect();
  try {
    const todo = (await cliente.list()).find(({ specialUse }) => specialUse === '\\All');
    if (!todo) throw new Error('No se encuentra la carpeta Todos del buzon');

    const cerrojo = await cliente.getMailboxLock(todo.path);
    try {
      const uids = await cliente.search({ gmraw: consultaGmail(config) }, { uid: true });
      if (!uids || !uids.length) return [];
      const mensajes = await cliente.fetchAll(uids, { envelope: true, labels: true }, { uid: true });
      return mensajes.map(aMensaje);
    } finally {
      cerrojo.release();
    }
  } finally {
    await cliente.logout();
  }
};

module.exports = { configuracionBuzon, consultaGmail, leerMensajes };
