// Los pasos de los formularios contados desde el servidor (#20). Los eventos de gtag solo
// cuentan a quien acepta las cookies, que es menos de la mitad, y con eso no se puede
// leer donde se va la gente. Estos cuentan a todos porque no guardan nada en el navegador,
// y por eso mismo no llevan nada que identifique a la persona: ni ip ni user agent.

const CAMPOS_COMUNES = ['codigoPostal', 'nombre', 'email', 'direccion', 'mensaje'];
const CAMPOS = {
  valoracion: ['volumen', ...CAMPOS_COMUNES],
  manabox: ['url', 'csv', ...CAMPOS_COMUNES]
};

// Que parametro lleva el campo en cada paso. Los nombres son los de los eventos de gtag,
// que ya estan dados de alta como dimensiones en GA4.
const PARAMETRO_CAMPO = {
  ver_formulario: null,
  empezar_formulario: 'primer_campo',
  abandonar_formulario: 'ultimo_campo',
  intento_envio: null
};

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python|node-fetch/i;
const MOVIL = /mobi|android|iphone|ipad/i;

const esConteoConocido = ({ evento, formulario, campo, valido }) => {
  if (!Object.hasOwn(PARAMETRO_CAMPO, evento) || !Object.hasOwn(CAMPOS, formulario)) return false;
  if (PARAMETRO_CAMPO[evento] && !CAMPOS[formulario].includes(campo)) return false;
  if (evento === 'intento_envio' && !['true', 'false'].includes(valido)) return false;
  return true;
};

const parametros = ({ evento, formulario, campo, valido }, userAgent) => ({
  formulario,
  dispositivo: MOVIL.test(userAgent) ? 'mobile' : 'desktop',
  ...(PARAMETRO_CAMPO[evento] ? { [PARAMETRO_CAMPO[evento]]: campo } : {}),
  ...(evento === 'intento_envio' ? { valido } : {})
});

// null cuando no hay nada que contar: un valor desconocido o un bot.
const componerConteo = ({ datos, userAgent, clientId }) => {
  if (!userAgent || BOT.test(userAgent) || !esConteoConocido(datos)) return null;
  return {
    client_id: clientId,
    events: [{ name: `${datos.evento}_srv`, params: parametros(datos, userAgent) }]
  };
};

module.exports = { componerConteo, esConteoConocido };
