// Metadatos de cada pagina: lo que leen los buscadores y las redes, no lo que lee el
// visitante. Separado de textos.js a proposito, porque se edita por otros motivos y con
// otro criterio (longitud, keywords) que la copy de la interfaz.

const { PROCESO_FAQ, MADRID: { faq: MADRID_FAQ } } = require('./textos');
const { ACTUALIZADA, COTIZADAS } = require('./hotlist-cartas');

const DOMINIO = 'https://vendercartasmagic.es';

const NEGOCIO = {
  '@type': 'Organization',
  '@id': 'https://vendercartasmagic.es/#negocio',
  name: 'VenderCartasMagic',
  url: DOMINIO,
  email: 'contacto@vendercartasmagic.es',
  telephone: '+34644154365',
  founder: { '@type': 'Person', name: 'Iván Pérez' },
  foundingDate: '2011',
  areaServed: { '@type': 'Country', name: 'España' },
  description: 'Compramos colecciones de cartas Magic: The Gathering en toda España. Envío pagado, valoración en 24 horas y pago por transferencia.'
};

// Las preguntas salen de textos.js, que es donde se editan: aqui solo se les da la forma
// que espera schema.org.
const faqSchema = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a }
  }))
});

const grafo = (...nodos) =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': [NEGOCIO, ...nodos] });

const INDEX = {
  title: 'Vender cartas Magic: precio en 1 día laborable | VenderCartasMagic',
  description: 'Vende tu colección de cartas Magic sin listarla ni fotografiarla. Envío pagado, precio definitivo en un día laborable y pago por transferencia en 24 horas.',
  keywords: 'vender cartas magic, vender cartas, cartas magic vender, vender magic, compra venta cartas magic, vender coleccion cartas magic, vender cartas magic españa, comprar colecciones magic',
  canonical: DOMINIO,
  og_title: 'Vender cartas Magic: precio en 1 día laborable | VenderCartasMagic',
  og_description: 'Vende tu colección de cartas Magic sin listarla ni fotografiarla. Envío pagado, precio definitivo en un día laborable y pago por transferencia en 24 horas.',
  og_url: DOMINIO
};

const indexLdJson = () =>
  grafo(
    {
      '@type': 'Service',
      name: 'Compra de colecciones de cartas Magic',
      provider: { '@id': 'https://vendercartasmagic.es/#negocio' },
      areaServed: { '@type': 'Country', name: 'España' },
      serviceType: 'Compra de colecciones de cartas coleccionables'
    },
    faqSchema(PROCESO_FAQ)
  );

const COMPARATIVA = {
  title: 'Cómo vender cartas Magic en España: las 4 opciones reales | VenderCartasMagic.es',
  description: 'Tiendas, Cardmarket, Wallapop o venderla entera de una vez. Qué cuesta cada opción en tiempo y en dinero, y cuál conviene según lo que tengas.',
  keywords: 'como vender cartas magic, donde vender cartas magic, vender cartas magic online, vender coleccion magic',
  canonical: `${DOMINIO}/como-vender-cartas-magic`,
  og_title: 'Cómo vender cartas Magic en España: las 4 opciones reales',
  og_description: 'Tiendas, Cardmarket, Wallapop o venderla entera. Qué cuesta cada una en tiempo y en dinero.',
  og_url: `${DOMINIO}/como-vender-cartas-magic`
};

const comparativaLdJson = () =>
  grafo({
    '@type': 'HowTo',
    name: 'Cómo vender una colección de cartas Magic',
    description: 'Proceso para vender una colección de cartas Magic sin prepararla ni listarla.',
    totalTime: 'P3D',
    step: [
      { '@type': 'HowToStep', position: 1, name: 'Cuenta qué tienes', text: 'Rellenas el formulario: nombre, correo y cuántas cartas son. Si dejas también la dirección, la etiqueta llega en el primer correo.' },
      { '@type': 'HowToStep', position: 2, name: 'Recibe la etiqueta', text: 'Te mandamos una etiqueta de Correos prepagada. El envío lo pagamos nosotros.' },
      { '@type': 'HowToStep', position: 3, name: 'Envía la caja', text: 'Metes las cartas en una caja, pegas la etiqueta y la dejas en una oficina de Correos.' },
      { '@type': 'HowToStep', position: 4, name: 'Recibe el precio', text: 'En un día laborable desde que llega el paquete recibes un precio definitivo por correo.' },
      { '@type': 'HowToStep', position: 5, name: 'Cobra', text: 'Si aceptas, cobras por transferencia en 24 horas.' }
    ]
  });

const MADRID = {
  title: 'Vender cartas Magic en Madrid con envío pagado | VenderCartasMagic',
  description: 'Vende tu colección de cartas Magic desde Madrid sin listarla ni quedar con nadie. Etiqueta de Correos pagada, precio en un día laborable y transferencia en 24 horas.',
  keywords: 'vender cartas magic madrid, donde vender cartas magic madrid, vender coleccion magic madrid',
  canonical: `${DOMINIO}/vender-cartas-magic-madrid`,
  og_title: 'Vender cartas Magic en Madrid con envío pagado',
  og_description: 'Etiqueta de Correos pagada, precio definitivo en un día laborable y cobro por transferencia.',
  og_url: `${DOMINIO}/vender-cartas-magic-madrid`
};

// Service con zona y no LocalBusiness: no hay local en Madrid y declararlo seria mentir.
const madridLdJson = () =>
  grafo(
    {
      '@type': 'Service',
      name: 'Compra de colecciones de cartas Magic en Madrid',
      url: `${DOMINIO}/vender-cartas-magic-madrid`,
      provider: { '@id': 'https://vendercartasmagic.es/#negocio' },
      areaServed: { '@type': 'AdministrativeArea', name: 'Comunidad de Madrid' },
      serviceType: 'Compra de colecciones de cartas coleccionables'
    },
    faqSchema(MADRID_FAQ)
  );

const VALORACION = {
  title: 'Cuánto vale mi colección de cartas Magic | Valoración en 24 horas',
  description: 'Te decimos cuánto vale tu colección de cartas Magic un día laborable después de que llegue. Envío pagado, precio definitivo y pago por transferencia.',
  keywords: 'cuanto valen mis cartas magic, valorar coleccion cartas magic, valoracion cartas magic, tasacion cartas magic',
  canonical: `${DOMINIO}/valoracion-cartas-magic`,
  og_title: 'Cuánto vale mi colección de cartas Magic',
  og_description: 'Valoración en 24 horas desde que llega el paquete. Envío pagado y pago por transferencia.',
  og_url: `${DOMINIO}/valoracion-cartas-magic`
};

const valoracionLdJson = () =>
  grafo({
    '@type': 'ContactPage',
    name: 'Valorar una colección de cartas Magic',
    url: `${DOMINIO}/valoracion-cartas-magic`,
    mainEntity: { '@id': 'https://vendercartasmagic.es/#negocio' }
  });

const MANABOX = {
  title: 'Presupuesto con tu lista de ManaBox | VenderCartasMagic.es',
  description: 'Pega el enlace de tu mazo de ManaBox y recibe un presupuesto por correo en unos minutos. Sin fotos ni listados a mano.',
  keywords: 'vender coleccion manabox, presupuesto cartas magic manabox, vender mazo magic online',
  canonical: `${DOMINIO}/presupuesto-manabox`,
  og_title: 'Presupuesto con tu lista de ManaBox',
  og_description: 'Pega el enlace de tu mazo de ManaBox y recibe un presupuesto por correo en unos minutos.',
  og_url: `${DOMINIO}/presupuesto-manabox`
};

const manaboxLdJson = () =>
  grafo({
    '@type': 'ContactPage',
    name: 'Presupuesto a partir de una lista de ManaBox',
    url: `${DOMINIO}/presupuesto-manabox`,
    mainEntity: { '@id': 'https://vendercartasmagic.es/#negocio' }
  });

const HOTLIST = {
  title: 'Cartas Magic que compramos ahora y a qué precio | VenderCartasMagic.es',
  description: 'Lista de cartas Magic que buscamos ahora mismo con el precio exacto que pagamos por cada una. Cartas sueltas también, envío pagado y cobro por transferencia.',
  keywords: 'vender cartas magic sueltas, precio compra cartas magic, cuanto pagan por cartas magic, compramos cartas magic, vender dual lands, vender cartas magic caras',
  canonical: `${DOMINIO}/hotlist`,
  og_title: 'Cartas Magic que compramos ahora y a qué precio',
  og_description: 'Las cartas que más nos hacen falta, con la cifra que pagamos por cada una. Cartas sueltas también.',
  og_url: `${DOMINIO}/hotlist`
};

// Cada fila es una oferta de COMPRA, no de venta. Un Offer con price diria que aqui se
// vende esa carta a ese precio, y el buscador la indexaria como una tienda: un Tundra a la
// venta por 235 euros. Lo que corresponde es demandar la carta, que es lo que expresa
// BuyAction con su priceSpecification.
const hotlistLdJson = () => {
  const [dia, mes, anio] = ACTUALIZADA.split('/');
  return grafo({
    '@type': 'ItemList',
    name: 'Cartas Magic que compramos',
    url: `${DOMINIO}/hotlist`,
    dateModified: `${anio}-${mes}-${dia}`,
    numberOfItems: COTIZADAS.length,
    itemListElement: COTIZADAS.map(({ name, set_name, pagamos }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'BuyAction',
        name: `${name} (${set_name})`,
        agent: { '@id': 'https://vendercartasmagic.es/#negocio' },
        object: { '@type': 'Product', name: `${name} (${set_name})` },
        priceSpecification: {
          '@type': 'PriceSpecification',
          priceCurrency: 'EUR',
          price: pagamos,
          description: 'Precio de compra para una carta en inglés y en estado Near Mint'
        }
      }
    }))
  });
};

const AVISO_LEGAL = {
  title: 'Aviso legal y condiciones del servicio | VenderCartasMagic.es',
  description: 'Datos identificativos, condiciones de compra de colecciones, plazos, devoluciones y política de privacidad.',
  keywords: 'aviso legal vendercartasmagic, condiciones venta cartas magic',
  canonical: `${DOMINIO}/aviso-legal`,
  og_title: 'Aviso legal y condiciones del servicio',
  og_description: 'Datos identificativos, condiciones de compra, plazos y devoluciones.',
  og_url: `${DOMINIO}/aviso-legal`
};

const avisoLegalLdJson = () =>
  JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Aviso legal' });

const CONTACTO = {
  title: 'Contacto | VenderCartasMagic.es',
  description: 'Cómo ponerse en contacto para vender una colección de cartas Magic, resolver una duda del proceso o consultar si una carta es auténtica.',
  keywords: 'contacto vendercartasmagic, comprar colecciones cartas magic espana',
  canonical: `${DOMINIO}/contacto`,
  og_title: 'Contacto',
  og_description: 'Dudas sobre una colección, sobre el proceso de venta o sobre la autenticidad de una carta.',
  og_url: `${DOMINIO}/contacto`
};

// El correo y el telefono se repiten aqui a proposito: en el grafo son datos que leen los
// buscadores, y en textos.js son la copy que lee el visitante. Se editan por motivos
// distintos.
const contactoLdJson = () =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: 'Contacto',
    url: `${DOMINIO}/contacto`,
    mainEntity: {
      '@type': 'Organization',
      name: 'VenderCartasMagic',
      email: 'contacto@vendercartasmagic.es',
      telephone: '+34644154365'
    }
  });

// Se pinta con noindex y en cualquier URL, asi que como la privada solo lleva lo que el
// layout exige.
const ERROR_SERVIDOR = {
  title: 'Algo ha fallado | VenderCartasMagic.es',
  description: '',
  keywords: '',
  canonical: `${DOMINIO}/`,
  og_title: 'Algo ha fallado',
  og_description: '',
  og_url: `${DOMINIO}/`
};

// Pagina interna: no se indexa, no esta en el sitemap y nadie llega a ella desde fuera, asi
// que no lleva ni description trabajada ni og ni schema.org. Solo lo que el layout exige
// para pintarse sin romperse.
const PRIVADA = {
  title: 'Valoración instantánea',
  description: '',
  keywords: '',
  canonical: `${DOMINIO}/interno/valoracion`,
  og_title: 'Valoración instantánea',
  og_description: '',
  og_url: `${DOMINIO}/interno/valoracion`
};

module.exports = {
  INDEX, indexLdJson,
  COMPARATIVA, comparativaLdJson,
  MADRID, madridLdJson,
  VALORACION, valoracionLdJson,
  MANABOX, manaboxLdJson,
  HOTLIST, hotlistLdJson,
  AVISO_LEGAL, avisoLegalLdJson,
  CONTACTO, contactoLdJson,
  ERROR_SERVIDOR,
  PRIVADA
};
