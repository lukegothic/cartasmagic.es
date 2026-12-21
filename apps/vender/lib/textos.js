// Copy de interfaz de vender. Las vistas no llevan texto suelto: lo piden aqui, asi que
// cambiar una frase no obliga a abrir la plantilla ni a recordar en que .ejs vivia.
//
// Que NO vive aqui:
//   - los metadatos de cada pagina (title, description, og, schema.org) -> metadatos.js
//   - la prosa de los correos que se mandan al cliente -> textos-correo.js
//   - el aviso legal, que es un documento continuo y se lee entero -> views/aviso-legal.ejs

const MARCA = {
  logoAlt: 'Magic: The Gathering Logo',
  correo: 'contacto@vendercartasmagic.es'
};

const PIE = {
  certificadoTitulo: 'Certificado Professional Seller de Cardmarket',
  certificadoAlt: 'Certified Professional Seller',
  perfil: 'Ver perfil en Cardmarket',
  hotlist: 'Ver qué cartas buscamos ahora y a cuánto las pagamos',
  guias: {
    antes: '¿Quieres saber cómo se calcula el precio de una carta? Lee las',
    enlace: 'guías sobre el valor de las cartas Magic',
    despues: 'en CartasMagic.es'
  },
  // Sin el NIF ni la calle: el articulo 10 de la LSSI los exige en el aviso legal, que
  // se enlaza justo debajo, no en el pie de cada pagina. El alias es con el que se le
  // conoce en Cardmarket, que es donde puede comprobarse quien hay detras.
  titular: 'Iván (ivan-the-seller) &middot; Navarra',
  avisoLegal: 'Aviso legal y condiciones',
  cookies: 'Configurar cookies'
};

// Aceptar y rechazar llevan el mismo peso a proposito: la AEPD no admite que rechazar
// cueste mas que aceptar.
const AVISO_COOKIES = {
  etiqueta: 'Aviso de cookies',
  texto: 'Esta web usa cookies para medir las visitas',
  masInfo: 'Más información',
  aceptar: 'Aceptar',
  rechazar: 'Rechazar'
};

// La fecha sale de contar hacia atras desde las promesas: valorada el lunes 21, aceptada el
// 22 y pagada el miercoles 23, con margen para que Correos vaya lento en plena campaña.
const NAVIDAD = {
  aviso: 'Envía tu colección antes del 12 de diciembre y cobra antes de Navidad'
};

// Las preguntas se pintan en la portada y ademas alimentan el FAQPage de schema.org, que
// las lee de aqui: una sola fuente para que la respuesta visible y la indexada no se
// separen al editar una.
const PROCESO_FAQ = [
  {
    q: '¿Cómo vendo mi colección de cartas Magic?',
    a: 'Rellenas el formulario en un minuto: nombre, correo y cuántas cartas son. Te mandamos una etiqueta de Correos que pagamos nosotros, envías el paquete y un día laborable después de que llegue recibes un precio por correo. Si lo aceptas, cobras por transferencia en 24 horas. No hay listados que preparar ni negociación.'
  },
  {
    q: '¿Tengo que hacer un listado de mis cartas?',
    a: 'No. No hace falta ordenar, clasificar ni contar nada. Metes los mazos y los álbumes en una caja de magics y los envías. De eso se trata: el trabajo lo hacemos nosotros.'
  },
  {
    q: '¿Cuánto tardáis en valorar la colección?',
    a: 'Un día laborable desde que el paquete llega. Recibes un precio definitivo por correo, sin condiciones ni letra pequeña.'
  },
  {
    q: '¿Quién paga el envío?',
    a: 'El envío de ida lo pagamos nosotros: te mandamos una etiqueta de Correos prepagada. No hace falta ni imprimirla, la enseñas en el móvil en cualquier oficina.'
  },
  {
    q: '¿Y si no me gusta el precio?',
    a: 'Se te devuelve la colección entera. La devolución cuesta 10 €, que cubren el envío de ida, el de vuelta y la preparación del paquete, y los paga quien rechaza la oferta. Si la colección no es lo que esperábamos por nuestra parte o decidimos no valorarla, la devolución la pagamos nosotros.'
  },
  {
    q: '¿Qué colecciones compráis?',
    a: 'Mazos montados, álbumes y colecciones completas de Magic: The Gathering, en cualquier idioma y en cualquier estado, enviadas desde España. El bulk que venga dentro de una colección se paga como parte del lote. Lo que no compramos es una caja que sea solo comunes sin nada más, un lote grande que sea casi todo bulk con muy pocas cartas de más de 5 €, producto sellado, cartas de otros juegos ni falsificaciones. Tampoco compramos colecciones enviadas desde fuera de España.'
  },
  {
    q: '¿Cuánto valen mis cartas Magic?',
    a: 'Depende del estado, del idioma, de la antigüedad de los sets y de si hay cartas de formatos que se juegan hoy. Una carta en otro idioma que no sea el inglés se paga menos, y en japonés, chino, coreano o ruso, bastante menos. Valoramos con los precios de Cardmarket del día que llega el paquete.'
  },
  {
    q: '¿Cuándo cobro?',
    a: 'Por transferencia bancaria, dentro de las 24 horas siguientes a que aceptes el precio.'
  }
];

// Se actualiza a mano con cada compra cerrada: sale del registro privado de leads
// (cartasmagic-negocio/lead-outcomes.md), que no se publica. Solo el numero, sin importes.
const COLECCIONES_COMPRADAS = 5;

const PORTADA = {
  h1: 'Vende tus cartas Magic sin listar, fotografiar ni negociar',
  reclamo: 'Nos dedicamos a la venta de cartas Magic por el otro lado: compramos la colección entera, en cualquier idioma y en cualquier estado. Metes los mazos y los álbumes en una caja de magics, la mandas con la etiqueta que pagamos nosotros y un día laborable después tienes un precio definitivo. Aceptas y cobras por transferencia.',
  llamadaPrincipal: 'Saber cuánto vale mi colección',
  notaMinuto: 'Se tarda un minuto &middot; sin compromiso &middot; el envío es gratis, lo pagamos nosotros',
  notaCardmarket: `Vendedor en Cardmarket desde 2011 &middot; más de 3.200 valoraciones positivas &middot; ${COLECCIONES_COMPRADAS} colecciones compradas desde septiembre de 2026`,
  comoFunciona: {
    titulo: 'Cómo funciona',
    pasos: [
      { titulo: 'Nos cuentas qué tienes', cuerpo: 'Son cuatro palabras y no te compromete a nada. Si nos mandas tu dirección, la etiqueta te llega en el primer correo.' },
      { titulo: 'Envías el paquete', cuerpo: 'Pegas la etiqueta y la dejas en cualquier oficina de Correos. No adelantas nada.' },
      { titulo: 'Cobras el dinero', cuerpo: 'Un precio definitivo en un día laborable y la transferencia dentro de las 24 horas siguientes.' }
    ]
  },
  llamadaEtiqueta: 'Pedir mi etiqueta de envío',
  // Solo testimonios reales, copiados tal cual, de vendedores que han dado permiso para
  // salir con estos datos. La seccion no se pinta mientras la lista este vacia.
  testimonios: {
    titulo: 'Quienes ya nos han vendido su colección',
    etiquetaCartas: 'Colección:',
    etiquetaPagado: 'Pagado:',
    etiquetaCartaTop: 'Carta más cara:',
    nota: 'Son vendedores reales que nos han dado permiso para publicar su opinión, sus datos y la foto de su carta. Las opiniones se copian tal cual las escribieron.',
    lista: [
      {
        nombre: 'Daniel',
        ciudad: 'Madrid',
        fecha: 'octubre de 2026',
        pagado: '600 €',
        cartas: 'unas 1.000 cartas',
        cartaTop: { nombre: 'Badlands (Revised)', foto: '/testimonios/badlands-revised.jpg', alt: 'Badlands, edición Revised' },
        cita: 'Rápido, cómodo y comunicación fluida. Unos buenos profesional en los que confiar y repetir.'
      }
    ]
  },
  sinTienda: {
    titulo: 'Vender cartas Magic sin montar una tienda',
    parrafos: [
      'Lo dejaste hace unos meses o hace unos años. La colección sigue ahí, ocupando sitio, y cada vez que piensas en venderla te acuerdas de lo que costaría hacerlo bien: abrir cuenta en Cardmarket, fotografiar, mirar carta por carta de qué set es y en qué estado está, listarlas una a una, esperar meses a que se vendan las buenas mientras la mayoría no se vende nunca, y bajar a Correos cada vez que alguien te compra una carta de dos euros.',
      'Eso son semanas de trabajo repartidas en meses. Si te apetece hacerlo, hazlo: sacarás más dinero y es la opción honesta para quien disfruta del proceso. Si lo que quieres es vender Magic sin dedicarle meses, que la caja de magics deje de estar ahí y cobrar por ella, nosotros somos esa opción.'
    ]
  },
  queCompramos: {
    titulo: 'Qué compramos y qué no',
    etiquetaSi: 'Sí:',
    etiquetaNo: 'No:',
    etiquetaSube: 'Sube el precio',
    si: 'mazos montados, álbumes, carpetas de clasificadores y colecciones completas de Magic: The Gathering, de cualquier época, en cualquier idioma y en cualquier estado, enviadas desde España. No hace falta ordenar nada.',
    no: 'cajas que sean solo comunes y nada más, lotes grandes que sean casi todo bulk con muy pocas cartas de más de 5 €, producto sellado (sobres, cajas y mazos sin abrir), cartas de otros juegos (Pokémon, Yu-Gi-Oh y demás), falsificaciones y colecciones enviadas desde fuera de España.',
    sube: 'el buen estado, los sets antiguos y las cartas de formatos que se juegan hoy. Lo baja el desgaste, las cartas dobladas, el volumen de comunes modernas y los idiomas que no son el inglés, sobre todo el japonés, el chino, el coreano y el ruso.',
    nota: 'La etiqueta cubre hasta 2 kg y 30x20x20 cm, que son unas 1.000 cartas. Si tienes más, dilo en el formulario y te preparamos otra: no mandes un paquete más grande sin avisar, porque se queda a medias en Correos.'
  },
  antesNoDespues: {
    titulo: 'Lo que hay que decir antes, no después',
    puntos: [
      { destacado: 'El precio se da después de ver las cartas.', resto: 'No damos cifras por teléfono ni por foto, porque el estado real y los sets solo se ven con la carta en la mano. Valoramos con los precios de Cardmarket del día que llega el paquete.' },
      { destacado: 'Es un precio, no una negociación.', resto: 'Se manda un número por el lote entero y se acepta o se rechaza. No hay contraoferta ni regateo: esa es justo la parte que te queremos ahorrar.' },
      { destacado: 'Si rechazas, la devolución cuesta 10 €.', resto: 'Cubre el envío de ida, el de vuelta y la preparación del paquete, y lo paga quien rechaza. Se abona por transferencia antes de devolver el paquete.' },
      { destacado: 'Salvo que el fallo sea nuestro.', resto: 'Si decidimos no valorar tu colección, o si no es lo que esperábamos por nuestra parte, la devolución la pagamos nosotros y no te cuesta nada.' }
    ]
  },
  faqTitulo: 'Preguntas frecuentes',
  notaSinCompromiso: 'Pedirla no te obliga a vender. Si el precio no te encaja, se te devuelve todo.',
  enlaceComparativa: 'Antes de decidir: las cuatro formas de vender cartas Magic en España',
  enlaceMadrid: 'Cómo vender tus cartas Magic desde Madrid'
};

// Etiquetas y textos de los dos formularios. Los campos comunes no se duplican: la vista
// de manabox usa los mismos que la de valoracion.
const FORMULARIO = {
  nombre: { label: 'Nombre', placeholder: 'ej. Juan García' },
  email: { label: 'Correo electrónico', placeholder: 'ej. nombre@correo.com' },
  mensaje: {
    label: '¿Algo más que debamos saber? (opcional)',
    placeholderValoracion: 'ej. lo dejé en 2018, tengo cuatro mazos de Commander y dos álbumes llenos',
    placeholderManabox: 'ej. tengo también dos mazos de Commander en Manabox, y algunas cartas están usadas'
  },
  // Ni idea va primera y viene marcada: el desplegable no obliga a pararse a elegir, y quien
  // sabe cuantas tiene la cambia. La que importa es mas de 1.000, que pasa de 2 kg.
  volumen: {
    label: '¿Cuántas cartas, más o menos?',
    porDefecto: 'ni-idea',
    opciones: [
      { valor: 'ni-idea', texto: 'Ni idea' },
      { valor: 'menos-500', texto: 'Menos de 500' },
      { valor: '500-1000', texto: 'Entre 500 y 1.000' },
      { valor: 'mas-1000', texto: 'Más de 1.000' }
    ]
  },
  codigoPostal: { label: 'Código postal', placeholder: 'ej. 28001 Madrid' },
  url: { label: 'Enlace del mazo en ManaBox', placeholder: 'ej. https://manabox.app/decks/AZ7lfIfhflqh2vgQaCEtkg' },
  direccion: {
    label: 'Dirección para mandarte la etiqueta',
    placeholder: 'ej. Calle Mayor 1, 3º B',
    nota: 'Si la dejas, te mando la etiqueta ya en el primer correo. Si prefieres no darla todavía, déjala en blanco y te contesto igual'
  },
  // Se pintan debajo del campo en vez del globo del navegador, que en el movil apenas se
  // ve: quien pulsaba enviar con un campo vacio creia que el boton no hacia nada.
  validacion: {
    obligatorio: 'Este campo es obligatorio',
    correo: 'El correo no es válido',
    enlace: 'El enlace no es válido'
  },
  legal: {
    antes: 'Al enviar aceptas que tratemos tus datos para responderte. No se ceden a nadie ni se usan para otra cosa. Puedes pedir que se borren escribiendo a contacto@vendercartasmagic.es. Más detalle en el',
    enlace: 'aviso legal'
  },
  recibido: 'Recibido'
};

// Lo que se lee mientras el envio esta en marcha, uno por formulario porque no tardan lo
// mismo: la valoracion solo manda un correo, mientras que ManaBox descarga antes la lista
// entera y puede tardar bastantes segundos. La clave es la misma etiquetaConversion que ya
// reciben las vistas, asi que la plantilla no necesita saber en cual de las dos esta.
const ENVIANDO = {
  valoracion: 'Enviando la solicitud',
  manabox: 'Leyendo la lista de ManaBox'
};

const VALORACION = {
  h1: '¿Cuánto vale tu colección de cartas Magic?',
  intro: 'Cuéntanos qué tienes en cuatro palabras. Te mandamos la etiqueta de envío, ya pagada, y un día laborable después de que llegue el paquete recibes un precio definitivo en el correo.',
  boton: 'Enviar y recibir la etiqueta',
  notaEnvio: 'Sin compromiso: recibir la etiqueta no te obliga a vender',
  // Lo pinta el partial de feedback cuando el envio sale bien.
  textoRecibido: 'Te escribimos a tu correo con la etiqueta de envío y la dirección. Si no lo ves en unas horas, mira la carpeta de spam.',
  despues: {
    titulo: 'Qué pasa después de darle a enviar',
    pasos: [
      'Te contestamos con la etiqueta de Correos, ya pagada',
      'Dejas el paquete en cualquier oficina y lo valoramos en un día laborable desde que llega',
      'Recibes un precio definitivo y, si lo aceptas, cobras por transferencia en 24 horas'
    ],
    nota: 'Todo por escrito y por correo, para que quede constancia de la oferta y de lo que enviaste.'
  },
  condiciones: {
    titulo: 'Las condiciones, sin letra pequeña',
    puntos: [
      'El envío de ida lo pagamos nosotros.',
      'El precio es una cifra definitiva por el lote entero. No hay negociación ni contraoferta.',
      'Si rechazas el precio, la devolución cuesta 10 € y la paga quien rechaza, por transferencia, antes de devolver el paquete.',
      'Si decidimos no valorar tu colección, la devolución la pagamos nosotros.',
      'Compramos mazos, álbumes y colecciones en cualquier idioma y estado, enviadas desde España. No compramos cajas que sean solo comunes, lotes que sean casi todo bulk, producto sellado, otros juegos ni falsificaciones.',
      'Hasta 2 kg por paquete. Si tienes más, avísanos antes de enviar.',
      'La etiqueta es para enviar la colección que quieres vender. Si el paquete llega sin cartas, no se valora y la vuelta la paga quien lo mandó.'
    ],
    enlace: 'Leer las condiciones completas'
  },
  escribir: {
    antes: '¿Prefieres escribir directamente?',
    asunto: 'Quiero%20vender%20mi%20coleccion%20de%20cartas%20Magic'
  }
};

const MANABOX = {
  h1: 'Presupuesto al momento con tu lista de ManaBox',
  intro: 'Si tienes la colección en ManaBox, pega el enlace del mazo y te mandamos un presupuesto por correo en unos minutos. Sin fotos, sin contar cartas y sin esperar a que llegue el paquete.',
  // Las mismas reglas que presupuesto.js y que mtginvestor, donde se confirma la cifra.
  notaPrecio: 'El presupuesto tiene en cuenta el idioma y el estado que marca cada carta en ManaBox. Las que están en Near Mint cuentan como EX, porque ManaBox lo marca a todo lo que escanea, y las que no indican idioma cuentan como inglesas. La cifra se confirma al recibir las cartas.',
  boton: 'Pedir presupuesto',
  notaEnvio: 'Sin compromiso: pedir el presupuesto no te obliga a vender',
  textoRecibido: 'Ya tenemos tu lista. Te llegará el presupuesto al correo en unos minutos. Si no lo ves, mira la carpeta de spam.',
  sinManabox: {
    antes: '¿No usas ManaBox?',
    enlace: 'Mándanos la colección sin tener que listar nada'
  },
  comoSacarEnlace: {
    titulo: 'Cómo sacar el enlace en ManaBox',
    pasos: [
      'Abre el mazo o la colección que quieras vender en la app de ManaBox',
      'Dale a compartir y copia el enlace que empieza por manabox.app/decks/',
      'Pégalo aquí arriba con tu correo y recibes el presupuesto en unos minutos'
    ],
    nota: 'El enlace tiene que ser público. Si está en privado no podemos leer la lista.'
  },
  // La otra forma de mandar la lista: la coleccion entera de una vez. Quien tenia la
  // coleccion repartida en mazos mandaba un formulario por mazo o se rendia y la mandaba por
  // correo, fuera del formulario.
  csv: {
    label: '¿Tienes la colección repartida en muchos mazos? Sube el CSV',
    nota: 'En ManaBox, exporta la colección en CSV y súbelo aquí en lugar del enlace. Valoramos todas las cartas de una vez',
    elegido: (fichero) => `${fichero} listo para enviar. El enlace ya no hace falta`,
    demasiadoGrande: 'El fichero pasa de 2 MB. Escribe a contacto@vendercartasmagic.es y lo valoramos a mano',
    nombreLista: 'Tu colección'
  }
};

// El atajo se pinta dentro de la vista de valoracion para desviar a quien ya tiene la
// coleccion en ManaBox y puede tener el presupuesto sin enviar nada.
const ATAJO_MANABOX = {
  titulo: '¿Tienes la colección en ManaBox?',
  nota: 'Pega el enlace de tu lista y recibes el presupuesto por correo en unos minutos, antes de enviar nada',
  boton: 'Usar mi lista'
};

const COMPARATIVA = {
  h1: 'Cómo vender cartas Magic en España',
  intro: 'Hay cuatro formas razonables de vender una colección de Magic en España. Ninguna es la mejor para todo el mundo: depende de cuánto tiempo estés dispuesto a meterle y de cuánto valga lo que tienes. Debajo están las cuatro con sus números reales, y la nuestra es solo una de ellas.',
  opciones: [
    {
      titulo: '1. Cardmarket, carta por carta',
      parrafos: [
        'Es donde más dinero se saca, sin discusión. También es donde más trabajo hay. Tienes que abrir cuenta, identificar cada carta con su set y su idioma, evaluar el estado de cada una, listarlas, y luego ir enviando pedidos a medida que se venden.',
        'La parte que casi nadie calcula: en una colección normal, la mayor parte del volumen son comunes y no comunes que no se venden nunca, o se venden a céntimos. Las veinte o treinta cartas que valen de verdad se venden pronto; el resto se queda listado durante años. Y cada pedido de dos euros implica sobre, sello y viaje a Correos.'
      ],
      conviene: 'tienes tiempo, la colección es grande y valiosa, y no te importa que esto dure meses.'
    },
    {
      titulo: '2. Tu tienda de siempre',
      parrafos: [
        'Muchas tiendas de juegos compran colecciones. Es rápido y es en persona, que a mucha gente le da tranquilidad. A cambio, la tienda tiene que revender con margen y en su zona, así que la oferta suele ser conservadora, sobre todo con el volumen que no tiene salida en su vitrina.'
      ],
      conviene: 'tienes una tienda de confianza cerca y prefieres cerrar el asunto cara a cara.'
    },
    {
      titulo: '3. Wallapop, eBay o grupos de compraventa',
      parrafos: [
        'Vender el lote entero de golpe a un particular. Se puede sacar un precio decente si aciertas con el comprador, pero hay que aguantar el proceso: fotos, mensajes, gente que pregunta y desaparece, ofertas de la mitad, y quedar con desconocidos o arriesgarse con el envío.'
      ],
      conviene: 'no tienes prisa y no te importa gestionar conversaciones.'
    },
    {
      titulo: '4. Vender la colección entera a un comprador especializado',
      parrafos: [
        'Es lo que hacemos nosotros. Mandas la colección, se valora y recibes un precio definitivo por el lote entero. Cobras en días, no en meses, y no tocas una sola carta más allá de meterlas en una caja de magics.',
        'La contrapartida es honesta: por el lote entero se paga menos que vendiendo carta por carta durante un año. Lo que compras es no tener que hacerlo.'
      ],
      conviene: 'quieres que la caja de magics deje de estar en el armario, cobrar de una vez, y el trabajo de las otras tres opciones te da pereza solo de leerlo.'
    }
  ],
  convieneEtiqueta: 'Te conviene si:',
  proceso: {
    titulo: 'Cómo funciona con nosotros, paso a paso',
    pasos: [
      { destacado: 'Rellenas el formulario contando qué tienes.', resto: 'Nombre, correo y cuántas cartas son, más o menos. Si dejas también la dirección, la etiqueta te llega en el primer correo.' },
      { destacado: 'Te mandamos una etiqueta de Correos, ya pagada.', resto: 'El envío de ida lo pagamos nosotros. No adelantas dinero.' },
      { destacado: 'Envías el paquete.', resto: 'Hasta 2 kg y 30x20x20 cm, que son unas 1.000 cartas. Si tienes más, avisa antes y lo organizamos.' },
      { destacado: 'Un día laborable después de que llegue, recibes el precio.', resto: 'Una cifra definitiva por el lote, por correo, sin condiciones añadidas.' },
      { destacado: 'Aceptas y cobras por transferencia en 24 horas.', resto: 'O rechazas y se te devuelve todo: la devolución cuesta 10 €, que cubren el envío de ida, el de vuelta y la preparación del paquete, y la paga quien rechaza.' }
    ]
  },
  antesDeVender: {
    titulo: 'Antes de vender, tres cosas que conviene saber',
    puntos: [
      { destacado: 'No hace falta que ordenes nada.', resto: 'Si vendes a un comprador especializado, clasificar las cartas antes no sube el precio: es trabajo que se iba a hacer igual. Guarda ese tiempo.' },
      { destacado: 'El estado importa más de lo que parece.', resto: 'Una carta antigua muy jugada puede valer una fracción de la misma carta bien conservada. Por eso nadie serio da un precio por fotos.' },
      { destacado: 'Las cartas antiguas no valen por antiguas.', resto: 'Valen por ser jugables hoy o por ser escasas. Hay cartas de 1995 que valen céntimos y cartas de hace tres años que valen cien euros.' }
    ]
  },
  llamada: 'Pedir la etiqueta de envío',
  notaLlamada: 'Se tarda un minuto y no te obliga a vender'
};

// La hotlist copia el formato de las tiendas americanas (Card Monster, Star City Games):
// una lista corta de cartas concretas con edicion, estado y la cifra exacta que se paga por
// cada una. Aqui no existe casi nadie que la publique, porque el mercado europeo negocia
// dentro de Cardmarket con listas de deseos privadas. Publicarla es la ventaja: es la unica
// pagina del sitio que da un numero antes de ver la carta, y por eso lleva fecha y estado.
//
// Al tocar la lista, revisar test/hotlist.test.js: comprueba que la carta sin cifra se
// anuncia sin prometer precio, que la que la lleva entra en el marcado, que no se repite
// una carta en el mismo estado y que la fecha sigue puesta.
// No hay tienda en Madrid y se dice arriba del todo: quien busca con el nombre de la ciudad
// espera una direccion a la que ir.
const MADRID = {
  h1: 'Vender cartas Magic en Madrid',
  intro: [
    'Compramos colecciones enteras de Magic a gente de Madrid, de la capital y del resto de la comunidad. No tenemos tienda en Madrid: estamos en Navarra y las cartas viajan por Correos con una etiqueta que pagamos nosotros.',
    'Para ti son dos gestiones: rellenar un formulario y dejar la caja en una oficina de Correos. Un día laborable después de que llegue tienes un precio definitivo por el lote entero y, si lo aceptas, cobras por transferencia en 24 horas.'
  ],
  llamada: 'Pedir la etiqueta de envío',
  notaLlamada: 'Se tarda un minuto y no te obliga a vender',
  opciones: {
    titulo: 'En persona o por Correos',
    puntos: [
      { destacado: 'En una tienda de Madrid.', resto: 'En Madrid hay tiendas que compran cartas Magic, y es la mejor opción si quieres tratar con alguien cara a cara. Antes de cargar con la caja, pregunta si compran colecciones enteras o solo algunas cartas, en qué estado las aceptan y si pagan en dinero o en vales.' },
      { destacado: 'A un particular.', resto: 'En una ciudad tan grande es más fácil encontrar comprador y quedar en mano. A cambio te tocan las fotos, los mensajes y quien regatea cuando ya habíais quedado.' },
      { destacado: 'A nosotros, por Correos.', resto: 'Compramos la colección tal como está, en cualquier idioma y en cualquier estado, sin que ordenes ni listes nada. Lo que no hay es trato en persona: todo se hace por correo electrónico.' }
    ],
    enlace: 'Las cuatro formas de vender cartas Magic en España, comparadas'
  },
  testimoniosTitulo: 'Una colección que nos llegó desde Madrid',
  proceso: {
    titulo: 'Cómo se envía la colección desde Madrid',
    pasos: [
      { destacado: 'Rellenas el formulario.', resto: 'Nombre, correo y cuántas cartas son, más o menos. Si dejas también la dirección, la etiqueta te llega en el primer correo.' },
      { destacado: 'Preparas la caja.', resto: 'Hasta 2 kg y 30x20x20 cm, que son unas 1.000 cartas. Si tienes más, avisa antes y te preparamos otra etiqueta.' },
      { destacado: 'La dejas en cualquier oficina de Correos.', resto: 'No hace falta imprimir la etiqueta, la enseñas en el móvil. Caduca a los 5 días.' },
      { destacado: 'Recibes el precio y decides.', resto: 'Si aceptas, cobras por transferencia en 24 horas. Si rechazas, se te devuelve todo y la devolución cuesta 10 €.' }
    ]
  },
  faqTitulo: 'Preguntas de quien vende desde Madrid',
  faq: [
    {
      q: '¿Puedo llevaros las cartas en mano?',
      a: 'No. No tenemos local en Madrid ni atendemos en persona. La colección se manda por Correos y el envío de ida lo pagamos nosotros.'
    },
    {
      q: '¿Pagáis menos por estar fuera de Madrid?',
      a: 'No. El precio sale de Cardmarket y del estado de las cartas, y es el mismo desde cualquier provincia.'
    },
    {
      q: '¿Puedo saber el precio antes de enviar nada?',
      a: 'Sí, si tienes la colección en ManaBox. Con el enlace de la lista o el CSV te mandamos un presupuesto por correo. Sin esa lista, el precio se da con las cartas delante.'
    }
  ]
};

const HOTLIST = {
  h1: 'Qué cartas Magic buscamos ahora y a cuánto las pagamos',
  intro: 'Estas son las cartas que más nos hacen falta ahora mismo, con la cifra que pagamos por cada una. No hace falta que tengas la colección entera: si tienes alguna de estas sueltas, también las compramos. El envío lo seguimos pagando nosotros.',
  actualizadaEtiqueta: 'Lista actualizada el',
  // El aviso va arriba y abajo. Es la condicion que decide si la cifra de al lado de la
  // carta vale para lo que tiene el visitante en la mano, y leerla despues de haber
  // enviado el paquete no sirve de nada.
  aviso: {
    antes: 'Los precios son para cartas en inglés y en estado Near Mint, es decir, impecables o casi. Una carta jugada, o en otro idioma, se paga menos. Si no sabes en qué estado están las tuyas, mándalas igual y lo miramos nosotros, o mira antes la',
    enlace: 'guía de estados de una carta',
    despues: 'para hacerte una idea'
  },
  pagamosEtiqueta: 'Pagamos',
  // Una carta entra en la lista en cuanto se ve que hace falta, y la cifra se decide
  // despues. Hasta entonces se anuncia que se busca: prometer un precio a medias, o
  // callarse la carta, son las dos formas de que quien la tenga no escriba.
  sinPrecioEtiqueta: 'Buscamos esta carta',
  condiciones: {
    titulo: 'Cómo funciona esta lista',
    puntos: [
      { destacado: 'La cifra es la que se paga si la carta llega como dice la lista.', resto: 'Es lo único que se cotiza sin verlo antes, y solo porque son cartas concretas en un estado concreto. Al abrirla se comprueba el estado, y si coincide no hay regateo a la baja. Una colección entera sigue sin tener precio hasta que llega, porque ahí no se sabe qué viene dentro.' },
      { destacado: 'El precio lo ponemos nosotros, carta por carta.', resto: 'No sale de aplicar un porcentaje fijo a una tabla: depende de la falta que nos haga esa carta y de lo que cueste revenderla. Por eso hay cartas que se pagan mejor de lo que esperarías y otras que no entran en la lista.' },
      { destacado: 'Los precios valen mientras la lista esté publicada.', resto: 'Se revisan cada pocas semanas siguiendo los precios de Cardmarket. La fecha de arriba dice de cuándo es la versión que estás leyendo.' },
      { destacado: 'Se compran cartas sueltas.', resto: 'No hace falta mínimo ni vender la colección entera. Si tienes una sola de estas, escríbenos y te mandamos la etiqueta igual.' },
      { destacado: 'Se cobra por transferencia.', resto: 'No damos vales ni crédito de tienda. Se paga en dinero, dentro de las 24 horas siguientes a que aceptes.' },
      { destacado: 'Si al final no aceptas, la devolución cuesta 10 €.', resto: 'Cubre el envío de ida, el de vuelta y la preparación del paquete, y la paga quien rechaza. En una carta de 20 € se lleva media carta, así que para cantidades pequeñas conviene preguntar antes por correo que enviar sin más.' }
    ]
  },
  faltaTuCarta: {
    titulo: '¿No está la tuya en la lista?',
    cuerpo: 'La lista son solo las que más falta hacen ahora. Compramos colecciones enteras en cualquier idioma y en cualquier estado, así que si lo que tienes no aparece aquí, sigue interesando.'
  },
  llamada: 'Vender estas cartas',
  notaLlamada: 'Cuenta cuáles tienes y te mandamos la etiqueta de envío, ya pagada'
};

const AVISO_LEGAL = {
  h1: 'Aviso legal y condiciones del servicio',
  llamada: 'Quiero vender mi colección'
};

const CONTACTO = {
  h1: 'Contacto',
  entradilla: 'Para cualquier duda sobre una colección, sobre el proceso de venta o sobre la autenticidad de una carta.',
  correoTitulo: 'Correo',
  correo: 'contacto@vendercartasmagic.es',
  correoNota: 'Se responde dentro del día laborable siguiente.',
  telefonoTitulo: 'Teléfono',
  telefono: '+34 644 154 365',
  telefonoLegible: '644 154 365',
  autenticidadTitulo: '¿Dudas de si una carta es auténtica?',
  autenticidad: 'Conviene adjuntar fotos del anverso, del reverso y del canto, a ser posible con algo de aumento. Con eso suele bastar para salir de dudas.',
  valoracionTitulo: '¿Quieres vender una colección?',
  valoracion: 'El formulario de valoración recoge lo necesario para dar un precio, así que es más rápido que escribir un correo.',
  llamada: 'Valorar mi colección'
};

const ERROR_SERVIDOR = {
  h1: 'Algo ha fallado',
  texto: 'El fallo es nuestro. Prueba otra vez dentro de un rato o escribe a',
  correo: 'contacto@vendercartasmagic.es',
  llamada: 'Valorar mi colección'
};

// El texto de cada error de validacion. La vista solo pide el mensaje por su codigo, asi
// que anadir una validacion nueva no obliga a tocar cada formulario. La funcion que los
// resuelve vive en mensajes-error.js.
// Pagina interna, detras de la clave. No lleva la copy de venta de las otras: aqui solo se
// mira un mazo y se leen las cifras, asi que el texto es el de una herramienta y no el de
// una pagina que tiene que convencer a nadie.
const PRIVADA = {
  h1: 'Valoración instantánea',
  intro: 'Pega el enlace de un mazo de ManaBox y se calcula la oferta con los tramos que haya configurados ahora mismo',
  boton: 'Calcular',
  botonCsv: 'Descargar el desglose en csv',
  botonManabox: 'Descargar',
  urlLabel: 'Enlace del mazo en ManaBox',
  resultado: {
    ofertaEtiqueta: 'Se paga',
    mercado: 'Valor de mercado',
    porcentaje: 'Porcentaje sobre mercado',
    cartas: 'Cartas',
    foils: 'Foils',
    envio: 'Envío descontado',
    bajoMinimo: 'Por debajo de la oferta mínima',
    tramosTitulo: 'Desglose por tramo',
    masCarasTitulo: 'Cartas más caras',
    columnas: {
      tramo: 'Tramo',
      cartas: 'Cartas',
      mercado: 'Mercado',
      oferta: 'Se paga',
      carta: 'Carta',
      edicion: 'Edición',
      precio: 'Precio'
    }
  }
};

const ERRORES = {
  CAMPOS_OBLIGATORIOS: 'Faltan campos por rellenar',
  EMAIL_NO_VALIDO: 'El correo no es válido',
  CODIGO_POSTAL_NO_VALIDO: 'El código postal no es válido. Tienen que ser los cinco números de un código de España',
  OPCION_NO_VALIDA: 'Elige una opción en las dos listas',
  ENLACE_NO_VALIDO: 'El enlace no es de un mazo de ManaBox. Tiene que empezar por manabox.app/decks/',
  MAZO_NO_ACCESIBLE: 'No se ha podido abrir el mazo. Comprueba que el enlace es público y vuelve a probar',
  MAZO_NO_LEIBLE: 'No se ha podido leer la lista de cartas. Comprueba que el enlace es público y vuelve a probar',
  MAZO_VACIO: 'Ese mazo no tiene cartas',
  CSV_NO_VALIDO: 'El fichero no es un CSV de ManaBox. Tiene que llevar las columnas Scryfall ID y Quantity',
  CSV_VACIO: 'El fichero no tiene cartas',
  CSV_DEMASIADO_GRANDE: 'La colección tiene demasiadas cartas distintas para valorarla al momento. Escribe a contacto@vendercartasmagic.es y la valoramos a mano',
  PRECIOS_NO_DISPONIBLES: 'No se han podido consultar los precios ahora mismo. Prueba otra vez en unos minutos',
  DEMASIADOS_INTENTOS: 'Se han recibido varios envíos seguidos. Conviene esperar un rato antes de volver a probar',
  ENVIO_FALLIDO: 'No se ha podido enviar. Prueba otra vez o escribe a contacto@vendercartasmagic.es'
};

// Un codigo sin mensaje pintaba un recuadro vacio, asi que el visitante no sabia ni que
// habia fallado ni por donde seguir. El generico al menos le da una salida.
const ERROR_GENERICO = 'No se ha podido completar la operación. Prueba otra vez o escribe a contacto@vendercartasmagic.es';

module.exports = {
  MARCA, PIE, AVISO_COOKIES, NAVIDAD, PROCESO_FAQ, PORTADA, FORMULARIO, ENVIANDO, VALORACION, MANABOX,
  ATAJO_MANABOX, COMPARATIVA, MADRID, HOTLIST, AVISO_LEGAL, CONTACTO, ERROR_SERVIDOR, PRIVADA, ERRORES, ERROR_GENERICO
};
