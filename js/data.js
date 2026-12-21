3/* ============================================================
   DATOS DEL NEGOCIO 
   Los precios 
   ============================================================ */
const NEGOCIO = {
  nombre: "Carol Nails",
  whatsapp: "56926032761",
  whatsappVisible: "+56 9 2603 2761",
  iva: 0.19,   // los precios YA incluyen IVA: la página muestra el desglose
  direccion: "Cristóbal Colón 01620, Avenida Pedro de Valdivia",
  // Mapa: se busca esta dirección en Google Maps. Verifica que el pin quede en el lugar correcto.
  mapaBusqueda: "Cristóbal Colón 01620, Temuco, Chile",
  horario: "9:00 a 21:00",
  horas: ["09:00", "11:30", "14:00", "16:30", "19:00"],   // horas reservables; igual a HORAS en api/config.php
  horaMin: "09:00",
  horaMax: "21:00",
  abono: 5000,
  frase: "Las uñas bien arregladas son tu mejor accesorio. Por eso trabajo con mis manos, mente y corazón para ustedes.",
  notaDomicilio: "A domicilio se cobra aparte el traslado, según lo que cueste el Uber (ejemplo: $6.000 ida y vuelta). Envíanos tu dirección y te cotizamos.",
  notaExtras: "Piedras, accesorios, lazos y flores en relieve se cobran aparte."
};

// Datos de transferencia: completar con datos VERIFICADOS por escrito por la tía
// Si "cuenta" queda vacío, la página le dice a la clienta que Carol le enviará los datos por WhatsApp.
// "linkPago" es opcional: un link de cobro (Mercado Pago, Flow, Khipu, etc.) para pagar el abono online.
const PAGOS = { banco: "", tipo: "", cuenta: "", titular: "", rut: "", correo: "", linkPago: "" };

/* ---------- PRECIO DE CADA ESTILO (uñas acrílicas, manos; IVA incluido) ----------
   El precio se calcula solo con las palabras del nombre de la foto: gana el MÁS ALTO que coincida.
   Los valores son REFERENCIALES: ajústalos con lo que diga Carol.
   Para fijar el precio exacto de UNA foto, agrégala en "especificos" (nombre del archivo SIN .jpeg). */
const PRECIO_ESTILO = {
  base: 20000, // diseño sencillo: un color, degradé, francés simple
  medio: { precio: 25000, palabras: ["cristales", "pedreria", "perla", "perlas", "glitter", "brillo", "brillos", "brillante", "lentejuelas", "cromo", "espejo", "plata", "plateadas", "lunares", "marcos", "dorada", "dorado", "dorados"] },
  alto: { precio: 30000, palabras: ["3d", "relieve", "flor", "flores", "mariposa", "mariposas", "lazo", "animal", "print", "leopardo", "abstracto", "abstractas", "botanicas", "serpiente", "cerezas"] },
  especificos: {
    // "estilo-almendra-burgundy-brillante": 22000,
  }
};
function precioDeEstilo(archivo) {
  const base = archivo.replace(/\.[a-z0-9]+$/i, "");
  if (PRECIO_ESTILO.especificos[base]) return PRECIO_ESTILO.especificos[base];
  const pals = base.replace(/^estilo-/, "").split("-");
  const hay = (g) => pals.some((w) => g.palabras.includes(w));
  if (hay(PRECIO_ESTILO.alto)) return PRECIO_ESTILO.alto.precio;
  if (hay(PRECIO_ESTILO.medio)) return PRECIO_ESTILO.medio.precio;
  return PRECIO_ESTILO.base;
}

const CURSOS = [
  { nombre: "Curso básico", detalle: "Aprende con pullet acrílico, desde cero.", precio: 70000 },
  { nombre: "Curso avanzado", detalle: "Según lo que quiera aprender cada alumna.", precio: 100000 }
];

// La foto de cada servicio está en /img (campo "imagen"). Para cambiarla, copia otra foto a /img y escribe su nombre.
const SERVICIOS = [
  { id: 1, nombre: "Uñas acrílicas (manos)", categoria: "manos", precio: 30000, desde: true, duracion: "1 h 30 a 2 h", color: "#8a6a1f", imagen: "servicio-acrilicas.jpg", descripcion: "Uñas nuevas en acrílico, con la forma y la decoración que elijas." },
  { id: 2, nombre: "Uñas en gel, polygel o softgel", categoria: "manos", precio: 28000, desde: true, duracion: "1 h 30 a 2 h", color: "#d9a79b", imagen: "servicio-gel.jpg", descripcion: "Uñas en gel con el diseño que te guste." },
  { id: 3, nombre: "Retoque o mantención", categoria: "manos", precio: 28000, desde: true, duracion: "hasta 2 h 30", color: "#3b6b8c", imagen: "servicio-retoque.jpg", descripcion: "Retiro, armado y montaje. Si llegas muy deteriorada se cobra como servicio nuevo." },
  { id: 4, nombre: "Pedi-spa", categoria: "pies", precio: 20000, desde: false, duracion: "1 h 30", color: "#7a8f6a", imagen: "diseno_pies.jpeg", descripcion: "Exfoliación, limpieza profunda y esmaltado permanente." },
  { id: 5, nombre: "Pack manos y pies, esmaltado permanente", categoria: "pack", precio: 35000, desde: false, duracion: " 1 h 30 a 2 h", color: "#a63d57", imagen: "diseno_manos_y_pies.jpeg", descripcion: "Promoción: manos y pies con esmaltado permanente." }
];

// Accesorios: se cobran aparte (precio a confirmar con Carol). Cuando haya fotos, agrega el campo imagen: "acc-flores.jpg".
const ACCESORIOS = [
  { id: "piedras", nombre: "Piedritas y cristales", icono: "💎" },
  { id: "flores", nombre: "Flores en relieve", icono: "🌸" },
  { id: "lazos", nombre: "Lazos", icono: "🎀" },
  { id: "perlas", nombre: "Perlas", icono: "🫧" },
  { id: "mariposas", nombre: "Mariposas 3D", icono: "🦋" },
  { id: "otros", nombre: "Otro accesorio (lo anoto en notas)", icono: "✨" }
];

const OFERTAS = [
  { id: 1, titulo: "Manos y pies $35.000", texto: "Promoción en esmaltado permanente de manos y pies.", etiqueta: "Promo" },
  { id: 2, titulo: "Pedi-spa $20.000", texto: "Exfoliación, limpieza profunda y esmaltado permanente.", etiqueta: "Pies" },
  { id: 3, titulo: "Reserva con $5.000", texto: "El abono asegura tu hora y se descuenta del total.", etiqueta: "Reserva" }
];

const ESMALTES = [
  { nombre: "Vino", hex: "#5b1a2b" },
  { nombre: "Nude rosado", hex: "#d9a79b" },
  { nombre: "Azul petróleo", hex: "#1f5f73" },
  { nombre: "Mostaza", hex: "#b8860b" },
  { nombre: "Verde oliva", hex: "#5f6f3f" },
  { nombre: "Negro", hex: "#1b1416" }
];

/* ---------- REVISTA / LOOKBOOK (editar con lo que responda la manicurista) ---------- */
const REVISTA = {
  titulo: "Lookbook",
  edicion: "Edición 2026",
  intro: "Una selección de los estilos que más se piden en Carol Nails. Elige el que te inspire, agrégalo a tu reserva y cuéntanos tus ideas en las notas."
};

// servicioId = id del servicio que se agrega a la reserva al tocar el botón
const ESTILOS = [
  { titulo: "Francés con flor dorada", bajada: "Puntas blancas sobre base rosada y una hoja con detalles dorados en la uña de acento. Forma cuadrada corta.", etiquetas: ["Cuadrada", "Francés", "Dorado"], color: "#e8c4b8", imagen: "frances-flor-dorada.jpg", servicioId: 1 },
  { titulo: "Rosado degradé y dorado", bajada: "Degradé rosa sobre base nude, líneas doradas finas y flores con lámina dorada. Forma almendra larga.", etiquetas: ["Almendra", "Degradé", "Dorado"], color: "#d98c96", imagen: "rosado-degrade-dorado.jpg", servicioId: 1 },
  { titulo: "Aurora rosada", bajada: "Reflejo tornasolado sobre base rosada con puntas lilas. Forma almendra.", etiquetas: ["Almendra", "Efecto aurora", "Pastel"], color: "#e5b8c9", imagen: "aurora-rosada.jpg", servicioId: 1 },
  { titulo: "Vino con acento nude", bajada: "Burdeos intenso con brillo y una uña nude con trazos y un corazón blanco.", etiquetas: ["Almendra", "Color", "Romántico"], color: "#5b1a2b", imagen: "vino-acento-nude.jpg", servicioId: 1 },
  { titulo: "Verde oliva y arte abstracto", bajada: "Verde oliva, chocolate y blanco con figuras abstractas y detalles en relieve.", etiquetas: ["Almendra corta", "Nail art", "Verde"], color: "#7a8a3a", imagen: "verde-oliva-arte.jpg", servicioId: 1 }
];

/* ---------- SOBRE CAROL: fotos de su trabajo, su master y su equipo ---------- */
const CAROL = {
  titulo: "Conoce a Carol",
  texto: "Manicurista profesional y Master Instructor. Trabajo con mis manos, mente y corazón para que salgas feliz con tus uñas.",
  fotos: [
    { imagen: "trabajando.jpeg", pie: "Carol trabajando en una de sus clientas" },
    { imagen: "caro.jpeg", pie: "Carol en su estación de trabajo" },
    { imagen: "dileidy.jpeg", pie: "Certificación Master Instructor" },
    { imagen: "master.jpeg", pie: "Master Instructor Chile, junto a sus compañeras" },
    { imagen: "manicuristas.jpeg", pie: "Encuentro de manicuristas" }
  ]
};
