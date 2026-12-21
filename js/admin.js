/* Panel de reservas: lee y actualiza el registro a través de DB.
   - "Reservas": las que faltan por atender (pendientes y confirmadas).
   - "Historial": las ya atendidas. Quedan guardadas siempre (no se pueden eliminar)
     y se pueden descargar como respaldo en CSV (se abre en Excel). */
const peso = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const ESTADOS = ["pendiente", "confirmada", "realizada", "cancelada"];

let todas = [];
let vista = "activas";
let timer = null;

const esAtendida = (r) => r.estado === "realizada";

function celda(texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  return td;
}

function boton(texto, onclick) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn-sec"; b.textContent = texto;
  b.addEventListener("click", onclick);
  return b;
}

// Teléfono chileno -> formato de wa.me (56912345678)
function telWA(t) {
  const d = String(t).replace(/\D/g, "");
  return d.length === 9 && d[0] === "9" ? "56" + d : d;
}

function fechaLarga(f) {
  return new Date(f + "T12:00:00").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
}

// Enlace de WhatsApp a la clienta con la confirmación de su hora
function linkConfirmacion(r) {
  const lugar = r.lugar === "domicilio" ? `Voy a ${r.direccion}.` : `Te espero en ${NEGOCIO.direccion}.`;
  const msg = `Hola ${r.nombre}, soy Carol de Carol Nails. Tu hora está confirmada para el ${fechaLarga(r.fecha)} a las ${r.hora}. ${lugar}`;
  const a = document.createElement("a");
  a.href = `https://wa.me/${telWA(r.telefono)}?text=${encodeURIComponent(msg)}`;
  a.target = "_blank"; a.rel = "noopener";
  a.textContent = "Avisar a la clienta por WhatsApp";
  return a;
}

async function cargar() {
  try { todas = await DB.listarReservas(); }
  catch (e) {
    document.getElementById("resumen").textContent = "No se pudo cargar el registro (clave incorrecta o servidor apagado).";
    clearInterval(timer); timer = null;
    return;
  }
  if (!timer) timer = setInterval(cargar, 60000);   // se actualiza solo cada minuto: así ves las reservas nuevas
  pintar();
}

function pintar() {
  const filas = document.getElementById("filas");
  filas.textContent = "";

  const pendientes = todas.filter((r) => r.estado === "pendiente").length;
  document.title = (pendientes ? `(${pendientes}) ` : "") + "Panel de reservas | Carol Nails";

  const atendidas = todas.filter(esAtendida);
  const visitas = {};   // cuántas veces se ha atendido a cada clienta (por teléfono)
  atendidas.forEach((r) => { const k = telWA(r.telefono); visitas[k] = (visitas[k] || 0) + 1; });

  let lista;
  if (vista === "historial") {
    lista = atendidas.slice().reverse();   // la más reciente primero
    const ingresos = atendidas.reduce((a, r) => a + r.total, 0);
    document.getElementById("resumen").textContent = lista.length === 0
      ? "Todavía no hay atenciones realizadas. Cuando marques una reserva como atendida, se guarda aquí."
      : `${lista.length} atenciones realizadas a ${Object.keys(visitas).length} clientas. Total atendido: ${peso.format(ingresos)}.`;
  } else {
    lista = todas.filter((r) => !esAtendida(r));
    document.getElementById("resumen").textContent = lista.length === 0
      ? "No hay reservas por atender. Cuando una clienta reserve desde la página, aparecerá aquí."
      : `${lista.length} reservas por atender. Por aceptar: ${pendientes}.`;
  }

  lista.forEach((r) => {
    const tr = document.createElement("tr");
    tr.appendChild(celda(`${r.fecha} ${r.hora}`));
    const n = visitas[telWA(r.telefono)] || 0;
    tr.appendChild(celda(`${r.nombre}\n${r.telefono}` + (vista === "historial" && n > 1 ? `\n${n} visitas` : "")));
    tr.appendChild(celda(r.servicios.map((s) => `${s.nombre} x${s.cantidad}`).join(", ")));
    tr.appendChild(celda(r.lugar === "domicilio" ? "Domicilio: " + r.direccion : "Local"));
    tr.appendChild(celda(peso.format(r.total)));

    // Abono: estado + comprobante que subió la clienta + botón para marcarlo como abonado
    const tdAbono = document.createElement("td");
    const etiquetas = { sin_abono: "Sin abono", por_verificar: "Por verificar", abonado: "Abonado" };
    const est = r.abono_estado || "sin_abono";
    tdAbono.append(`${etiquetas[est] || est}\n${r.pago === "efectivo" ? "(efectivo)" : ""}`);
    if (r.comprobante) {
      const lk = document.createElement("a");
      lk.href = "uploads/" + r.comprobante; lk.target = "_blank"; lk.rel = "noopener";
      lk.textContent = "Ver comprobante";
      tdAbono.append(lk);
    }
    if (est !== "abonado" && !esAtendida(r)) {
      tdAbono.append(document.createElement("br"), boton("Marcar abonado", async () => { await DB.cambiarAbono(r.id, "abonado"); cargar(); }));
    }
    tr.appendChild(tdAbono);

    const tdNotas = celda(r.notas || "");
    (r.referencias || []).forEach((nom, i) => {
      const lk = document.createElement("a");
      lk.href = "uploads/" + nom; lk.target = "_blank"; lk.rel = "noopener";
      lk.textContent = " Imagen " + (i + 1);
      tdNotas.appendChild(lk);
    });
    tr.appendChild(tdNotas);

    const tdEstado = document.createElement("td");
    const sel = document.createElement("select");
    sel.setAttribute("aria-label", "Estado de la reserva de " + r.nombre);
    ESTADOS.forEach((e) => {
      const op = document.createElement("option");
      op.value = e;
      op.textContent = e;
      op.selected = e === r.estado;
      sel.appendChild(op);
    });
    sel.addEventListener("change", async () => { await DB.cambiarEstado(r.id, sel.value); cargar(); });
    tdEstado.appendChild(sel);
    tr.appendChild(tdEstado);

    // Acciones: aceptar / rechazar, avisar por WhatsApp, marcar atendida o eliminar
    const tdAccion = document.createElement("td");
    const caja = document.createElement("div");
    caja.className = "acciones";
    if (r.estado === "pendiente") {
      caja.append(
        boton("Aceptar", async () => { await DB.cambiarEstado(r.id, "confirmada"); cargar(); }),
        boton("Rechazar (libera la hora)", async () => {
          if (confirm("¿Rechazar la reserva de " + r.nombre + "? La hora quedará libre.")) { await DB.cambiarEstado(r.id, "cancelada"); cargar(); }
        })
      );
    }
    if (r.estado === "confirmada") {
      caja.append(linkConfirmacion(r), boton("Marcar atendida", async () => { await DB.cambiarEstado(r.id, "realizada"); cargar(); }));
    }
    if (esAtendida(r)) {
      caja.append("Guardada en el historial");
    } else {
      caja.append(boton("Eliminar", async () => {
        if (confirm("¿Eliminar la reserva de " + r.nombre + "? No se puede deshacer.")) {
          try { await DB.eliminarReserva(r.id); } catch (e) { alert(e.mensaje || "No se pudo eliminar."); }
          cargar();
        }
      }));
    }
    tdAccion.appendChild(caja);
    tr.appendChild(tdAccion);

    filas.appendChild(tr);
  });
}

// Respaldo: descarga el historial de atendidas como CSV (separador ";" y UTF-8 para que Excel en español lo abra bien)
function descargarCSV() {
  const atendidas = todas.filter(esAtendida);
  if (!atendidas.length) { alert("Todavía no hay atenciones realizadas para respaldar."); return; }
  const q = (v) => '"' + String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ") + '"';
  const filas = [["Fecha", "Hora", "Clienta", "Teléfono", "Servicios", "Lugar", "Pago", "Total", "Notas"]];
  atendidas.forEach((r) => filas.push([
    r.fecha, r.hora, r.nombre, r.telefono,
    r.servicios.map((s) => `${s.nombre} x${s.cantidad}`).join(" + "),
    r.lugar === "domicilio" ? "Domicilio: " + r.direccion : "Local",
    r.pago, r.total, r.notas
  ]));
  const csv = "\uFEFF" + filas.map((f) => f.map(q).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "historial-carol-nails-" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function cambiarVista(v) {
  vista = v;
  document.getElementById("tab-activas").setAttribute("aria-pressed", String(v === "activas"));
  document.getElementById("tab-historial").setAttribute("aria-pressed", String(v === "historial"));
  pintar();
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("tab-activas").addEventListener("click", () => cambiarVista("activas"));
  document.getElementById("tab-historial").addEventListener("click", () => cambiarVista("historial"));
  document.getElementById("btn-csv").addEventListener("click", descargarCSV);
  cargar();
});
