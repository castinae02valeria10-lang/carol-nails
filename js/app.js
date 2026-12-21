/* ============================================================
   Carol Nails - lógica de la página
   ============================================================ */
const $ = (sel) => document.querySelector(sel);
const peso = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

/* ---------- Esmaltes (cambia el color de acento) ---------- */
function esTexturaClara(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 150;
}

function elegirEsmalte(esmalte) {
  const raiz = document.documentElement.style;
  raiz.setProperty("--esmalte", esmalte.hex);
  raiz.setProperty("--esmalte-texto", esTexturaClara(esmalte.hex) ? "#1b1416" : "#ffffff");
  $("#esmalte-nombre").textContent = esmalte.nombre;
  document.querySelectorAll(".uña").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.hex === esmalte.hex));
  });
}

function pintarPaleta() {
  const cont = $("#paleta");
  ESMALTES.forEach((e) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "uña";
    b.dataset.hex = e.hex;
    b.style.setProperty("--c", e.hex);
    b.setAttribute("aria-label", e.nombre);
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => elegirEsmalte(e));
    cont.appendChild(b);
  });
  elegirEsmalte(ESMALTES[0]);
}

/* ---------- Catálogo ---------- */
let carrito = []; // [{ id, cantidad }]

function pintarCatalogo(filtro = "todos") {
  const grilla = $("#grilla");
  grilla.textContent = "";
  SERVICIOS.filter((s) => filtro === "todos" || s.categoria === filtro).forEach((s) => {
    const art = document.createElement("article");
    art.className = "tarjeta";

    const foto = document.createElement("div");
    foto.className = "tarjeta-foto";
    foto.style.setProperty("--c", s.color);
    if (s.imagen) {
      const img = document.createElement("img");
      img.src = "img/" + encodeURIComponent(s.imagen);
      img.alt = s.nombre;
      img.loading = "lazy";
      foto.appendChild(img);
    }

    const cuerpo = document.createElement("div");
    cuerpo.className = "tarjeta-cuerpo";
    const h3 = document.createElement("h3");
    h3.textContent = s.nombre;
    const p = document.createElement("p");
    p.textContent = s.descripcion;
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = (s.desde ? "Desde " : "") + peso.format(s.precio) + " · " + s.duracion;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-comprar";
    btn.textContent = "Agregar a mi reserva";
    btn.addEventListener("click", () => agregar(s.id));

    cuerpo.append(h3, p, meta, btn);
    art.append(foto, cuerpo);
    grilla.appendChild(art);
  });
}

function iniciarFiltros() {
  document.querySelectorAll(".filtro").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".filtro").forEach((x) => x.classList.remove("activo"));
      b.classList.add("activo");
      pintarCatalogo(b.dataset.filtro);
    });
  });
}

/* ---------- Carrusel de ofertas ---------- */
let slide = 0;
let timer = null;

function pintarCarrusel() {
  const vista = $("#car-vista");
  const puntos = $("#car-puntos");
  OFERTAS.forEach((o, i) => {
    const art = document.createElement("article");
    art.className = "slide";
    art.hidden = i !== 0;
    const et = document.createElement("span");
    et.className = "etiqueta";
    et.textContent = o.etiqueta;
    const h3 = document.createElement("h3");
    h3.textContent = o.titulo;
    const p = document.createElement("p");
    p.textContent = o.texto;
    art.append(et, h3, p);
    vista.appendChild(art);

    const pt = document.createElement("button");
    pt.type = "button";
    pt.className = "punto" + (i === 0 ? " activo" : "");
    pt.setAttribute("aria-label", "Ir a la oferta " + (i + 1));
    pt.addEventListener("click", () => { irASlide(i); reiniciarTimer(); });
    puntos.appendChild(pt);
  });
  $("#car-prev").addEventListener("click", () => { irASlide(slide - 1); reiniciarTimer(); });
  $("#car-next").addEventListener("click", () => { irASlide(slide + 1); reiniciarTimer(); });
  reiniciarTimer();
}

function irASlide(n) {
  const slides = document.querySelectorAll(".slide");
  const puntos = document.querySelectorAll(".punto");
  slide = (n + slides.length) % slides.length;
  slides.forEach((s, i) => (s.hidden = i !== slide));
  puntos.forEach((p, i) => p.classList.toggle("activo", i === slide));
}

function reiniciarTimer() {
  clearInterval(timer);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  timer = setInterval(() => irASlide(slide + 1), 5000);
}

/* ---------- Carrito ---------- */
// Cada línea es un servicio; si viene de un estilo del lookbook lleva su propio precio y nombre de estilo.
const claveItem = (c) => `${c.id}|${c.precio || ""}|${c.estilo || ""}`;
const precioItem = (c) => c.precio || SERVICIOS.find((x) => x.id === c.id).precio;
function agregar(id, extra = {}) {
  const nuevo = { id, cantidad: 1, precio: extra.precio || 0, estilo: extra.estilo || "" };
  const item = carrito.find((c) => claveItem(c) === claveItem(nuevo));
  if (item) item.cantidad++;
  else carrito.push(nuevo);
  pintarCarrito();
}

function quitar(c) {
  carrito = carrito.filter((x) => claveItem(x) !== claveItem(c));
  pintarCarrito();
}

function cambiarCantidad(c, delta) {
  const item = carrito.find((x) => claveItem(x) === claveItem(c));
  if (!item) return;
  item.cantidad += delta;
  if (item.cantidad <= 0) return quitar(item);
  pintarCarrito();
}

function calcularTotales() {
  // Los precios ya incluyen IVA: se desglosa neto e IVA
  const total = carrito.reduce((acc, c) => acc + precioItem(c) * c.cantidad, 0);
  const iva = Math.round(total - total / (1 + NEGOCIO.iva));
  return { subtotal: total - iva, iva, total };
}

// Sugerencias personalizadas según lo que la clienta ya eligió
function pintarSugerencia() {
  const box = $("#sugerencia");
  if (!box) return;
  box.textContent = "";
  const cat = (c) => (SERVICIOS.find((x) => x.id === c.id) || {}).categoria;
  const tiene = (k) => carrito.some((c) => cat(c) === k);
  let texto = "", servicio = null, enlace = null;
  if (!carrito.length) { box.hidden = true; return; }
  if (tiene("manos") && !tiene("pies") && !tiene("pack")) {
    servicio = SERVICIOS.find((x) => x.categoria === "pies");
    texto = "💅 ¿Completas tus manos con un pedi-spa para tus pies?";
  } else if (tiene("pies") && !tiene("manos") && !tiene("pack")) {
    servicio = SERVICIOS.find((x) => x.categoria === "manos");
    texto = "✨ ¿Y tus manos? Combínalas con el servicio de pies.";
  } else if (!carrito.some((c) => c.estilo)) {
    texto = "🌸 Elige un estilo del lookbook o agrega accesorios (piedritas, flores, lazos).";
    enlace = "#todos-los-estilos";
  } else {
    box.hidden = true;
    return;
  }
  box.appendChild(el("p", "", texto));
  if (servicio) {
    const b = el("button", "btn-sec", "Agregar " + servicio.nombre);
    b.type = "button";
    b.addEventListener("click", () => agregar(servicio.id));
    box.appendChild(b);
  } else if (enlace) {
    const l = el("a", "btn-sec", "Ver estilos");
    l.href = enlace;
    box.appendChild(l);
  }
  box.hidden = false;
}

function pintarCarrito() {
  const lista = $("#carrito-lista");
  lista.textContent = "";
  carrito.forEach((c) => {
    const s = SERVICIOS.find((x) => x.id === c.id);
    const li = document.createElement("li");
    li.className = "carrito-item";

    const nombre = document.createElement("span");
    nombre.className = "ci-nombre";
    nombre.textContent = s.nombre + (c.estilo ? " · " + c.estilo : "");

    const ctrl = document.createElement("span");
    ctrl.className = "ci-ctrl";
    const menos = document.createElement("button");
    menos.type = "button";
    menos.textContent = "−";
    menos.setAttribute("aria-label", "Quitar uno de " + s.nombre);
    menos.addEventListener("click", () => cambiarCantidad(c, -1));
    const cant = document.createElement("span");
    cant.textContent = c.cantidad;
    const mas = document.createElement("button");
    mas.type = "button";
    mas.textContent = "+";
    mas.setAttribute("aria-label", "Agregar uno de " + s.nombre);
    mas.addEventListener("click", () => cambiarCantidad(c, 1));
    ctrl.append(menos, cant, mas);

    const precio = document.createElement("span");
    precio.className = "ci-precio";
    precio.textContent = peso.format(precioItem(c) * c.cantidad);

    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "ci-eliminar";
    eliminar.textContent = "Eliminar";
    eliminar.setAttribute("aria-label", "Eliminar " + s.nombre + " de la reserva");
    eliminar.addEventListener("click", () => quitar(c));

    li.append(nombre, ctrl, precio, eliminar);
    lista.appendChild(li);
  });

  const t = calcularTotales();
  $("#t-subtotal").textContent = peso.format(t.subtotal);
  $("#t-iva").textContent = peso.format(t.iva);
  $("#t-total").textContent = peso.format(t.total);
  $("#carrito-vacio").hidden = carrito.length > 0;
  $("#contador").textContent = carrito.reduce((a, c) => a + c.cantidad, 0);
  pintarSugerencia();
}

/* ---------- Formulario de reserva ---------- */
function mostrarMensaje(texto) {
  const m = $("#mensaje-form");
  m.textContent = texto;
  m.hidden = !texto;
}

function iniciarFormulario() {
  const form = $("#form-reserva");
  const fecha = $("#fecha");
  const hoy = new Date();
  hoy.setMinutes(hoy.getMinutes() - hoy.getTimezoneOffset());
  fecha.min = hoy.toISOString().slice(0, 10);

  // Dirección solo si es a domicilio
  form.querySelectorAll("input[name='lugar']").forEach((r) => {
    r.addEventListener("change", () => {
      const dom = form.lugar.value === "domicilio";
      $("#bloque-direccion").hidden = !dom;
      $("#direccion").required = dom;
    });
  });

  // Hora: la clienta elige entre las horas de Carol; las ocupadas aparecen bloqueadas
  const selHora = $("#hora");
  async function cargarHoras() {
    const ayuda = $("#ayuda-hora");
    selHora.textContent = "";
    ayuda.textContent = "";
    if (!fecha.value) {
      selHora.disabled = true;
      selHora.append(new Option("Primero elige la fecha", ""));
      return;
    }
    let info;
    try { info = await DB.disponibilidad(fecha.value); }
    catch (e) { info = { horas: NEGOCIO.horas.map((h) => ({ hora: h, ocupada: false })) }; }
    const ahora = new Date();
    const hhmm = String(ahora.getHours()).padStart(2, "0") + ":" + String(ahora.getMinutes()).padStart(2, "0");
    selHora.append(new Option("Elige una hora", ""));
    let libres = 0;
    info.horas.forEach((h) => {
      const pasada = fecha.value === fecha.min && h.hora <= hhmm;
      const op = new Option(h.hora + (h.ocupada ? " (ocupada)" : pasada ? " (ya pasó)" : ""), h.hora);
      op.disabled = h.ocupada || pasada;
      if (!op.disabled) libres++;
      selHora.append(op);
    });
    selHora.disabled = false;
    if (!libres) ayuda.textContent = "Ese día ya no tiene horas libres. Prueba con otra fecha.";
  }
  fecha.addEventListener("change", cargarHoras);
  cargarHoras();

  $("#btn-vaciar").addEventListener("click", () => { carrito = []; pintarCarrito(); });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    mostrarMensaje("");
    if (carrito.length === 0) {
      mostrarMensaje("Agrega al menos un servicio desde el catálogo.");
      return;
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const t = calcularTotales();
    const datos = {
      nombre: form.nombre.value.trim(),
      telefono: form.telefono.value.trim(),
      email: form.email.value.trim(),
      fecha: form.fecha.value,
      hora: form.hora.value,
      lugar: form.lugar.value,
      direccion: form.lugar.value === "domicilio" ? form.direccion.value.trim() : "",
      pago: form.pago.value,
      notas: [form.notas.value.trim(), textoAccesorios()].filter(Boolean).join(" ").slice(0, 400),
      servicios: carrito.map((c) => {
        const s = SERVICIOS.find((x) => x.id === c.id);
        return { id: s.id, nombre: s.nombre + (c.estilo ? " · " + c.estilo : ""), estilo: c.estilo, precio: precioItem(c), cantidad: c.cantidad };
      }),
      subtotal: t.subtotal,
      iva: t.iva,
      total: t.total
    };
    try {
      const err = validarArchivos();
      if (err) { mostrarMensaje(err); return; }
      const archivos = await Promise.all([...$("#referencias").files].map(comprimir));
      const guardada = await DB.guardarReserva(datos, archivos);
      mostrarConfirmacion(guardada);
      carrito = [];
      pintarCarrito();
      form.reset(); $("#prev-ref").textContent = "";
      limpiarAccesorios();
      $("#bloque-direccion").hidden = true;
      cargarHoras();
    } catch (e) {
      mostrarMensaje(e.mensaje || "No pudimos guardar la reserva. Inténtalo de nuevo.");
      if (e.status === 409) cargarHoras();   // otra clienta tomó la hora: se actualiza la lista
    }
  });
}

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function copiar(texto, boton) {
  const ok = () => { boton.textContent = "Copiado"; setTimeout(() => (boton.textContent = "Copiar"), 1800); };
  if (navigator.clipboard) navigator.clipboard.writeText(texto).then(ok).catch(() => prompt("Copia este dato:", texto));
  else prompt("Copia este dato:", texto);
}

// Fila "Dato: valor [Copiar]" para los datos de transferencia
function filaDato(dl, etiqueta, valor, copiable) {
  const fila = el("div", "dato");
  const dt = el("dt", "", etiqueta);
  const dd = el("dd", "", valor);
  if (copiable) {
    const b = el("button", "btn-copiar", "Copiar");
    b.type = "button";
    b.setAttribute("aria-label", "Copiar " + etiqueta.toLowerCase());
    b.addEventListener("click", () => copiar(String(valor).replace(/[^\d\wkK]/g, ""), b));
    dd.append(" ", b);
  }
  fila.append(dt, dd);
  dl.appendChild(fila);
}

/* ---------- Pago del abono por transferencia ---------- */
// Resumen visible antes de reservar: cuánto se abona y a dónde (datos de PAGOS en data.js)
function pintarInfoPago() {
  const box = $("#info-pago");
  if (!box) return;
  const h = el("h3", "", "Cómo se paga el abono");
  h.id = "info-pago-titulo";
  box.append(h, el("p", "", `Para asegurar tu hora se abona ${peso.format(NEGOCIO.abono)}, que se descuenta del total. Si eliges pagar por transferencia, al terminar tu reserva verás aquí mismo los datos de la cuenta y podrás subir tu comprobante.`));
}

function panelPago(r) {
  const P = r.datosPago || PAGOS; // con servidor, los datos llegan solo después de reservar
  const abono = Math.min(NEGOCIO.abono, r.total);
  const caja = el("section", "pago");
  caja.setAttribute("aria-labelledby", "pago-titulo");
  const h4 = el("h4", "", "Paga tu abono de " + peso.format(abono));
  h4.id = "pago-titulo";
  caja.appendChild(h4);
  caja.appendChild(el("p", "", "Tu hora queda confirmada cuando Carol verifique el abono. Se descuenta del total."));

  if (P.cuenta) {
    const dl = el("dl", "datos-pago");
    filaDato(dl, "Banco", P.banco);
    filaDato(dl, "Tipo de cuenta", P.tipo);
    filaDato(dl, "N° de cuenta", P.cuenta, true);
    filaDato(dl, "Titular", P.titular);
    if (P.rut) filaDato(dl, "RUT", P.rut, true);
    if (P.correo) filaDato(dl, "Correo", P.correo);
    filaDato(dl, "Monto a transferir", peso.format(abono), true);
    caja.appendChild(dl);
  } else {
    const msg = `Hola, soy ${r.nombre}. Reservé para el ${r.fecha} a las ${r.hora} y quiero los datos para transferir el abono de ${peso.format(abono)}.`;
    const a = el("a", "btn", "Pedir datos de transferencia por WhatsApp");
    a.href = `https://wa.me/${NEGOCIO.whatsapp}?text=` + encodeURIComponent(msg);
    a.target = "_blank";
    a.rel = "noopener";
    caja.append(el("p", "", "Carol te enviará por WhatsApp los datos para transferir."), a);
  }

  if (P.linkPago) {
    const l = el("a", "btn", "Pagar abono online");
    l.href = P.linkPago;
    l.target = "_blank";
    l.rel = "noopener";
    caja.appendChild(l);
  }

  // Comprobante: la clienta sube la captura de su transferencia
  const lbl = el("label", "", "Cuando transfieras, sube tu comprobante");
  lbl.htmlFor = "comprobante";
  const inp = el("input");
  inp.type = "file";
  inp.id = "comprobante";
  inp.accept = "image/*,application/pdf";
  const enviar = el("button", "btn", "Enviar comprobante");
  enviar.type = "button";
  const estado = el("p", "ayuda-pago");
  estado.setAttribute("role", "status");
  enviar.addEventListener("click", async () => {
    const f = inp.files[0];
    if (!f) { estado.textContent = "Elige primero la foto o el PDF del comprobante."; return; }
    if (!(f.type.startsWith("image/") || f.type === "application/pdf")) { estado.textContent = "Solo imágenes o PDF."; return; }
    enviar.disabled = true;
    estado.textContent = "Enviando…";
    try {
      const archivo = f.type.startsWith("image/") ? await comprimir(f) : f;
      const res = await DB.subirComprobante(r, archivo);
      estado.textContent = res && res.local
        ? "Comprobante guardado en esta demo. Envíaselo también a Carol por WhatsApp."
        : "¡Comprobante recibido! Carol verificará tu abono y confirmará tu hora.";
      inp.value = "";
    } catch (e) {
      estado.textContent = "No pudimos enviarlo. Inténtalo de nuevo o mándalo por WhatsApp.";
      enviar.disabled = false;
    }
  });
  caja.append(lbl, inp, enviar, estado);
  return caja;
}

function mostrarConfirmacion(r) {
  const box = $("#confirmacion");
  box.textContent = "";
  const h = el("h3", "", "Reserva guardada");
  const p = el("p", "", `${r.nombre}, tu reserva para el ${r.fecha} a las ${r.hora} quedó registrada. Carol la revisará y te confirmará. Total: ${peso.format(r.total)}.`);

  const lineas = r.servicios.map((s) => `- ${s.nombre} x${s.cantidad}`).join("\n");
  const msg =
    `Hola, soy ${r.nombre}. Quiero confirmar mi reserva:\n${lineas}\n` +
    `Fecha: ${r.fecha} ${r.hora}\nLugar: ${r.lugar === "domicilio" ? "A domicilio (" + r.direccion + ")" : "En el local"}\n` +
    `Pago: ${r.pago}\nTotal: ${peso.format(r.total)}`;
  const a = el("a", "btn", "Enviar mi reserva a Carol por WhatsApp");
  a.href = `https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(msg)}`;
  a.target = "_blank";
  a.rel = "noopener";

  const info = el("p", "", `Para dejar la hora reservada se abona ${peso.format(Math.min(NEGOCIO.abono, r.total))}, que se descuenta del total. Si cancelas, el abono se pierde.` +
    (r.lugar === "domicilio" ? " El traslado se cotiza aparte según el Uber." : ""));
  box.append(h, p, info);
  if (r.pago === "transferencia") box.appendChild(panelPago(r));
  box.appendChild(a);
  box.hidden = false;
  box.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* ---------- Sobre Carol (fotos de su trabajo y su master) ---------- */
function pintarCarol() {
  const sec = $("#carol");
  if (!sec) return;
  $("#titulo-carol").textContent = CAROL.titulo;
  $("#carol-texto").textContent = CAROL.texto;
  const cont = $("#carol-fotos");
  CAROL.fotos.forEach((f) => {
    const fig = el("figure", "carol-foto");
    const img = el("img");
    img.src = "img/" + encodeURIComponent(f.imagen);
    img.alt = f.pie;
    img.loading = "lazy";
    fig.append(img, el("figcaption", "", f.pie));
    cont.appendChild(fig);
  });
}

/* ---------- Ubicación: el mapa se abre en Google Maps (no se incrusta) ---------- */
function pintarUbicacion() {
  const q = encodeURIComponent(NEGOCIO.mapaBusqueda || NEGOCIO.direccion);
  $("#pie-mapa").href = `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/* ---------- Accesorios (se anotan en las notas de la reserva) ---------- */
const accesoriosElegidos = new Set();
function pintarAccesorios() {
  const cont = $("#accesorios-lista");
  if (!cont) return;
  ACCESORIOS.forEach((x) => {
    const b = el("button", "acc-card");
    b.type = "button";
    b.setAttribute("aria-pressed", "false");
    if (x.imagen) { const i = el("img"); i.src = "img/" + x.imagen; i.alt = ""; i.loading = "lazy"; b.appendChild(i); }
    else b.appendChild(el("span", "acc-icono", x.icono || "✨"));
    b.append(el("span", "acc-nombre", x.nombre), el("span", "acc-precio", "Valor a confirmar"));
    b.addEventListener("click", () => {
      const on = !accesoriosElegidos.has(x.id);
      on ? accesoriosElegidos.add(x.id) : accesoriosElegidos.delete(x.id);
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("activo", on);
    });
    cont.appendChild(b);
  });
}
function textoAccesorios() {
  const n = ACCESORIOS.filter((x) => accesoriosElegidos.has(x.id)).map((x) => x.nombre);
  return n.length ? "Accesorios: " + n.join(", ") + "." : "";
}
function limpiarAccesorios() {
  accesoriosElegidos.clear();
  document.querySelectorAll(".acc-card").forEach((b) => { b.classList.remove("activo"); b.setAttribute("aria-pressed", "false"); });
}

/* ---------- Inicio ---------- */
document.addEventListener("DOMContentLoaded", async () => {
  await DB.sincronizarServicios(); // precios desde MySQL (o data.js si no hay servidor)
  $("#pie-fono").textContent = NEGOCIO.whatsappVisible;
  $("#pie-fono").href = `https://wa.me/${NEGOCIO.whatsapp}`;
  $("#pie-direccion").textContent = NEGOCIO.direccion;
  $("#pie-direccion").href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(NEGOCIO.mapaBusqueda || NEGOCIO.direccion)}`;
  $("#pie-horario").textContent = NEGOCIO.horario;
  $("#frase").textContent = "“" + NEGOCIO.frase + "”";
  $("#nota-domicilio").textContent = NEGOCIO.notaDomicilio + " " + NEGOCIO.notaExtras;
  $("#wa-directo").href = `https://wa.me/${NEGOCIO.whatsapp}?text=` + encodeURIComponent("Hola, quiero consultar por un diseño o un retiro de uñas.");
  $("#referencias").addEventListener("change", () => {
    const err = validarArchivos();
    $("#ayuda-ref").textContent = err || $("#referencias").files.length + " imagen(es) seleccionada(s).";
    const prev = $("#prev-ref");
    prev.textContent = "";
    if (err) return;
    [...$("#referencias").files].forEach((f) => {
      const i = el("img");
      i.src = URL.createObjectURL(f);
      i.alt = "Imagen que elegiste: " + f.name;
      i.onload = () => URL.revokeObjectURL(i.src);
      prev.appendChild(i);
    });
  });
  pintarCursos();
  pintarCarol();
  pintarUbicacion();
  pintarInfoPago();
  pintarAccesorios();
  pintarPaleta();
  pintarCatalogo();
  iniciarFiltros();
  pintarCarrusel();
  pintarCarrito();
  iniciarFormulario();
});

/* ---------- Cursos ---------- */
function pintarCursos() {
  const cont = $("#cursos-lista");
  CURSOS.forEach((c) => {
    const art = document.createElement("article");
    art.className = "tarjeta";
    const cuerpo = document.createElement("div");
    cuerpo.className = "tarjeta-cuerpo";
    const h3 = document.createElement("h3");
    h3.textContent = c.nombre;
    const pr = document.createElement("p");
    pr.textContent = c.detalle;
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = c.precio ? peso.format(c.precio) : "Valor a consultar";
    const a = document.createElement("a");
    a.className = "btn";
    a.target = "_blank";
    a.rel = "noopener";
    a.href = `https://wa.me/${NEGOCIO.whatsapp}?text=` + encodeURIComponent("Hola, me interesa el " + c.nombre.toLowerCase() + ".");
    a.textContent = "Consultar por WhatsApp";
    cuerpo.append(h3, pr, meta, a);
    art.appendChild(cuerpo);
    cont.appendChild(art);
  });
}

/* ---------- Imágenes de referencia (máx. 5) ---------- */
function validarArchivos() {
  const f = [...$("#referencias").files];
  if (f.length > 5) return "Puedes adjuntar hasta 5 imágenes.";
  if (f.some((x) => !x.type.startsWith("image/"))) return "Solo se aceptan imágenes.";
  return "";
}

// Reduce la foto antes de subirla (los celulares sacan fotos muy pesadas)
async function comprimir(file) {
  try {
    const bmp = await createImageBitmap(file);
    const esc = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * esc);
    c.height = Math.round(bmp.height * esc);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((b) => ok(b || file), "image/jpeg", 0.8));
  } catch (e) { return file; }
}
