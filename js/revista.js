/* ============================================================
   Lookbook estilo revista
   - Selección de la edición: se arma con REVISTA y ESTILOS (data.js)
   - Galería completa: se arma SOLA con los nombres de archivo "estilo-*" de /img
     (api/estilos.php lee la carpeta img/). Con filtros.
   ============================================================ */
const PASO_GALERIA = 12;
const PALABRAS = { // para escribir bien los títulos a partir del nombre del archivo
  degrade: "degradé", pedreria: "pedrería", botanicas: "botánicas", botanica: "botánica",
  metalico: "metálico", metalicas: "metálicas", marmol: "mármol", neon: "neón", trebol: "trébol",
  treboles: "tréboles", corazon: "corazón", lineas: "líneas", clasica: "clásica", frances: "francés",
  francesa: "francesa", babyboomer: "baby boomer", marron: "marrón", petroleo: "petróleo",
  mariposa: "mariposa", cristales: "cristales", cuticula: "cutícula", "3d": "3D", ojo: "ojo",
  patrio: "patrio", azucaradas: "azucaradas"
};
const GRUPOS = { // palabra del nombre de archivo -> filtro
  frances: ["francesa", "frances"],
  brillos: ["glitter", "brillo", "brillos", "brillante", "perla", "perlas", "pedreria", "cromo", "plata",
    "plateadas", "plateado", "espejo", "metalico", "metalicas", "lentejuelas", "cristales", "destellos", "ojo"],
  nailart: ["3d", "flor", "flores", "lunares", "animal", "print", "leopardo", "mariposa", "mariposas",
    "estrellas", "corazon", "corazones", "lazo", "margaritas", "abstracto", "abstractas", "botanicas",
    "hoja", "hojas", "rama", "ramas", "ondas", "lineas", "geometrico", "trebol", "treboles", "mariquitas",
    "bandera", "serpiente", "marcos", "aros", "cerezas", "lunas", "sol", "relieve", "marmol", "carey"]
};
const COLORES = [ // familias de color para el filtro "Color"
  { id: "rojo", nombre: "Rojo", hex: "#b3202f", palabras: ["rojo", "rojas", "rojos"] },
  { id: "vino", nombre: "Vino", hex: "#5b1a2b", palabras: ["vino", "burgundy"] },
  { id: "rosa", nombre: "Rosa y fucsia", hex: "#e08aa5", palabras: ["rosa", "rosado", "rosada", "fucsia"] },
  { id: "nude", nombre: "Nude", hex: "#e3bfa8", palabras: ["nude", "natural", "baby", "babyboomer", "perla"] },
  { id: "azul", nombre: "Azul y celeste", hex: "#2f5fa8", palabras: ["azul", "celeste", "turquesa"] },
  { id: "verde", nombre: "Verde", hex: "#5f7f4a", palabras: ["verde", "salvia", "oliva", "esmeralda", "neon"] },
  { id: "marron", nombre: "Marrón y carey", hex: "#7a4a2e", palabras: ["marron", "chocolate", "carey", "cobre"] },
  { id: "amarillo", nombre: "Amarillo", hex: "#e3c34a", palabras: ["amarillo", "amarilla"] },
  { id: "morado", nombre: "Morado y lila", hex: "#8a5ab0", palabras: ["morado", "lila"] },
  { id: "bn", nombre: "Blanco, negro y gris", hex: "#1b1416", palabras: ["blanco", "blanca", "negro", "negra", "gris"] }
];

function leerEstilo(archivo) {
  let base = archivo.replace(/\.[a-z0-9]+$/i, "").replace(/^estilo-/, "").replace(/-\d+$/, "");
  const pals = base.split("-");
  const titulo = pals.map((w) => PALABRAS[w] || w).join(" ");
  const tiene = (lista) => pals.some((w) => lista.includes(w));
  return {
    archivo,
    precio: precioDeEstilo(archivo),
    titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
    frances: tiene(GRUPOS.frances),
    brillos: tiene(GRUPOS.brillos),
    nailart: tiene(GRUPOS.nailart),
    colores: COLORES.filter((c) => tiene(c.palabras)).map((c) => c.id)
  };
}

async function listarArchivosEstilo() {
  try {
    const r = await fetch("api/estilos.php");
    if (!r.ok) throw new Error("sin php");
    const l = await r.json();
    if (Array.isArray(l) && l.length) return l;
  } catch (e) { /* sin PHP: se prueba con el listado de carpeta del servidor */ }
  try {
    // Apache (XAMPP) y Live Server muestran el contenido de img/ como lista de enlaces
    const t = await (await fetch("img/")).text();
    const l = [...t.matchAll(/href="([^"]*?(estilo-[a-z0-9-]+\.(?:jpe?g|png|webp)))"/gi)].map((m) => decodeURIComponent(m[2]));
    return [...new Set(l)];
  } catch (e) { return []; }
}

/* ---------- Selección de la edición (portada) ---------- */
function pintarRevista() {
  const lista = document.getElementById("revista-lista");
  if (!lista) return;
  document.getElementById("rev-titulo").textContent = REVISTA.titulo;
  document.getElementById("rev-edicion").textContent = REVISTA.edicion;
  document.getElementById("rev-intro").textContent = REVISTA.intro;

  ESTILOS.forEach((e, i) => {
    const art = document.createElement("article");
    art.className = "articulo-rev" + (i === 0 ? " destacado" : "");

    const foto = document.createElement("div");
    foto.className = "rev-foto";
    foto.style.setProperty("--c", e.color);
    if (e.imagen) {
      const img = document.createElement("img");
      img.src = "img/" + e.imagen;
      img.alt = e.titulo;
      img.loading = "lazy";
      foto.appendChild(img);
    }

    const num = document.createElement("span");
    num.className = "rev-num";
    num.textContent = "Nº " + String(i + 1).padStart(2, "0");

    const tags = document.createElement("p");
    tags.className = "rev-etiquetas";
    tags.textContent = e.etiquetas.join(" · ");

    const h3 = document.createElement("h3");
    h3.textContent = e.titulo;
    const p = document.createElement("p");
    p.textContent = e.bajada;

    art.append(foto, num, tags, h3, p, etiquetaPrecio(e.precio || precioDeEstilo(e.imagen)), botonQuiero(e.titulo, e.servicioId, e.precio || precioDeEstilo(e.imagen)));
    lista.appendChild(art);
  });
}

function etiquetaPrecio(precio) {
  const p = document.createElement("p");
  p.className = "estilo-precio";
  p.textContent = "Desde " + peso.format(precio);
  return p;
}

function botonQuiero(titulo, servicioId, precio) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn";
  btn.textContent = "Quiero este estilo";
  btn.addEventListener("click", () => {
    agregar(servicioId || 1, { precio, estilo: titulo });
    // Anota el estilo elegido en las notas de la reserva (sin pasar el máximo de 300 letras)
    const notas = document.getElementById("notas");
    const linea = "Estilo: " + titulo + (precio ? " (" + peso.format(precio) + ")" : "") + ".";
    if (notas && !notas.value.includes(linea)) {
      const nuevo = (notas.value ? notas.value + " " : "") + linea;
      if (nuevo.length <= notas.maxLength) notas.value = nuevo;
    }
    document.getElementById("reserva").scrollIntoView({ behavior: "smooth" });
  });
  return btn;
}

/* ---------- Galería completa con filtros ---------- */
const galeria = { todos: [], filtro: "todos", color: "", visibles: PASO_GALERIA };

function estilosFiltrados() {
  if (galeria.filtro === "accesorios") return [];
  return galeria.todos.filter((e) => {
    if (galeria.filtro === "todos") return true;
    if (galeria.filtro === "color") return !galeria.color || e.colores.includes(galeria.color);
    return e[galeria.filtro];
  });
}

function pintarGaleria() {
  const cont = document.getElementById("galeria-estilos");
  const lista = estilosFiltrados();
  const verAcc = galeria.filtro === "accesorios";
  document.getElementById("galeria-accesorios").hidden = !verAcc;
  cont.hidden = verAcc;
  cont.textContent = "";
  if (verAcc) {
    document.getElementById("galeria-cuenta").textContent = "";
    document.getElementById("galeria-mas").hidden = true;
    document.getElementById("galeria-colores").hidden = true;
    return;
  }
  lista.slice(0, galeria.visibles).forEach((e) => cont.appendChild(tarjetaEstilo(e)));

  if (galeria.todos.length) document.getElementById("galeria-cuenta").textContent =
    lista.length === 0 ? "No hay estilos con ese filtro todavía." : `Mostrando ${Math.min(galeria.visibles, lista.length)} de ${lista.length} estilos.`;
  document.getElementById("galeria-mas").hidden = galeria.visibles >= lista.length;
  document.getElementById("galeria-colores").hidden = galeria.filtro !== "color";
}

function tarjetaEstilo(e) {
  const art = document.createElement("article");
  art.className = "estilo-card";

  const abrir = document.createElement("button");
  abrir.type = "button";
  abrir.className = "estilo-foto";
  abrir.setAttribute("aria-label", "Ver en grande: " + e.titulo);
  const img = document.createElement("img");
  img.src = "img/" + encodeURIComponent(e.archivo);
  img.alt = e.titulo;
  img.loading = "lazy";
  img.decoding = "async";
  abrir.appendChild(img);
  abrir.addEventListener("click", () => abrirLightbox(e));

  const h4 = document.createElement("h4");
  h4.textContent = e.titulo;
  art.append(abrir, h4, etiquetaPrecio(e.precio), botonQuiero(e.titulo, 1, e.precio));
  return art;
}

/* ---------- Foto en grande ---------- */
function abrirLightbox(e) {
  const dlg = document.getElementById("lightbox");
  dlg.querySelector("img").src = "img/" + encodeURIComponent(e.archivo);
  dlg.querySelector("img").alt = e.titulo;
  dlg.querySelector("figcaption").textContent = e.titulo + " · desde " + peso.format(e.precio);
  const quiero = dlg.querySelector(".lb-quiero");
  quiero.replaceWith(Object.assign(botonQuiero(e.titulo, 1, e.precio), { className: "btn lb-quiero" }));
  dlg.querySelector(".lb-quiero").addEventListener("click", () => dlg.close());
  dlg.showModal();
}

function iniciarLightbox() {
  const dlg = document.getElementById("lightbox");
  dlg.querySelector(".lb-cerrar").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); }); // clic fuera
}

function iniciarFiltrosGaleria() {
  document.querySelectorAll(".gfiltro").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".gfiltro").forEach((x) => { x.classList.remove("activo"); x.setAttribute("aria-pressed", "false"); });
      b.classList.add("activo");
      b.setAttribute("aria-pressed", "true");
      galeria.filtro = b.dataset.filtro;
      galeria.color = "";
      galeria.visibles = PASO_GALERIA;
      document.querySelectorAll(".muestra").forEach((m) => m.setAttribute("aria-pressed", "false"));
      pintarGaleria();
    });
  });
  const cont = document.getElementById("galeria-colores");
  COLORES.forEach((c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "muestra";
    b.style.setProperty("--c", c.hex);
    b.setAttribute("aria-label", c.nombre);
    b.setAttribute("aria-pressed", "false");
    b.title = c.nombre;
    b.addEventListener("click", () => {
      const ya = galeria.color === c.id;
      galeria.color = ya ? "" : c.id;
      galeria.visibles = PASO_GALERIA;
      cont.querySelectorAll(".muestra").forEach((m) => m.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", String(!ya));
      pintarGaleria();
    });
    cont.appendChild(b);
  });
  document.getElementById("galeria-mas").addEventListener("click", () => { galeria.visibles += PASO_GALERIA; pintarGaleria(); });
}

async function iniciarGaleria() {
  if (!document.getElementById("galeria-estilos")) return;
  galeria.todos = (await listarArchivosEstilo()).map(leerEstilo);
  if (!galeria.todos.length) {
    document.getElementById("galeria-cuenta").textContent =
      "Para ver todos los estilos abre la página desde el servidor (http://localhost/carol-nails/), no haciendo doble clic en index.html.";
  }
  iniciarFiltrosGaleria();
  iniciarLightbox();
  pintarGaleria();
}

document.addEventListener("DOMContentLoaded", () => { pintarRevista(); iniciarGaleria(); });
