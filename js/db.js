/* ============================================================
   CAPA DE DATOS
   Modo "api": habla con PHP + MySQL (XAMPP / hosting con PHP).
   Modo "local": si no hay servidor (ej. GitHub Pages), guarda en
   el navegador para que la página igual funcione como demo.
   app.js y admin.js no saben cuál se usa.
   ============================================================ */
const DB = (() => {
  const RUTA = location.hostname === "localhost"
  ? "http://localhost:3000/api/"
  : "https://carol-nails.onrender.com/api/";

  const CLAVE = "carol_nails_reservas";
  // Solo la demo de GitHub Pages guarda en el navegador; publicada, siempre usa el servidor
  const DEMO = location.hostname.endsWith("github.io");
  let modo = "api";

  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch (e) { return []; } };
  const escribir = (l) => localStorage.setItem(CLAVE, JSON.stringify(l));
  const sinServidor = (e) => e instanceof TypeError || /HTTP (404|405|501)/.test(e.message);

  async function api(ruta, opc = {}, admin = false) {
    const headers = opc.body instanceof FormData ? {} : { "Content-Type": "application/json" };
    if (admin) headers["X-Admin-Key"] = sessionStorage.getItem("admin_key") || "";
    const r = await fetch(RUTA + ruta, { ...opc, headers });
    if (r.status === 401 && admin) {
      const k = prompt("Clave del panel:");
      if (!k) throw new Error("Sin clave");
      sessionStorage.setItem("admin_key", k);
      return api(ruta, opc, admin);
    }
    if (!r.ok) {
      let mensaje = "";
      try { mensaje = (await r.json()).error || ""; } catch (e) { /* sin cuerpo */ }
      const err = new Error("HTTP " + r.status);
      err.status = r.status; err.mensaje = mensaje;   // app.js muestra el mensaje (ej. "hora ocupada")
      throw err;
    }
    return r.json();
  }

  // Intenta la API; si no hay servidor cambia a modo local
  async function conFallback(viaApi, viaLocal) {
    if (!DEMO) return viaApi();
    if (modo === "api") {
      try { return await viaApi(); } catch (e) { if (!sinServidor(e)) throw e; modo = "local"; }
    }
    return viaLocal();
  }

  return {
    sincronizarServicios() {
      return api("servicios").then((s) => {
        if (Array.isArray(s) && s.length) SERVICIOS.splice(0, SERVICIOS.length, ...s);
      }).catch(() => { modo = "local"; });
    },
    guardarReserva(d, archivos = []) {
      let body = JSON.stringify(d);
      if (archivos.length) { body = new FormData(); body.append("datos", JSON.stringify(d)); archivos.forEach((a, i) => body.append("imagenes[]", a, "ref" + (i + 1) + ".jpg")); }
      return conFallback(
        () => api("reservas", { method: "POST", body }),
        () => {
          if (leer().some((x) => x.fecha === d.fecha && x.hora === d.hora && x.estado !== "cancelada")) {
            const e = new Error("HTTP 409"); e.status = 409; e.mensaje = "Esa hora ya fue reservada por otra clienta. Elige otra hora u otro día."; throw e;
          }
          const n = { ...d, id: Date.now(), estado: "pendiente", abono_estado: "sin_abono" }; escribir([...leer(), n]); return n;
        }
      );
    },
    // Horas del día y cuáles están ocupadas
    disponibilidad(fecha) {
      return conFallback(
        () => api("disponibilidad?fecha=" + fecha),
        () => {
          const ocup = leer().filter((r) => r.fecha === fecha && r.estado !== "cancelada").map((r) => r.hora);
          return { horas: NEGOCIO.horas.map((h) => ({ hora: h, ocupada: ocup.includes(h) })) };
        }
      );
    },
    // La clienta sube el comprobante de su transferencia (usa el token que devolvió la reserva)
    subirComprobante(reserva, archivo) {
      const fd = new FormData();
      fd.append("id", reserva.id);
      fd.append("token", reserva.token || "");
      fd.append("comprobante", archivo, "comprobante");
      return conFallback(
        () => api("comprobante", { method: "POST", body: fd }),
        () => { const l = leer(); const r = l.find((x) => x.id === reserva.id); if (r) r.abono_estado = "por_verificar"; escribir(l); return { ok: true, local: true }; }
      );
    },
    listarReservas() {
      return conFallback(
        () => api("reservas", {}, true),
        () => leer().sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))
      );
    },
    cambiarEstado(id, estado) {
      return conFallback(
        () => api("reservas?id=" + id, { method: "PATCH", body: JSON.stringify({ estado }) }, true),
        () => { const l = leer(); const r = l.find((x) => x.id === id); if (r) r.estado = estado; escribir(l); return r; }
      );
    },
    cambiarAbono(id, abono_estado) {
      return conFallback(
        () => api("reservas?id=" + id, { method: "PATCH", body: JSON.stringify({ abono_estado }) }, true),
        () => { const l = leer(); const r = l.find((x) => x.id === id); if (r) r.abono_estado = abono_estado; escribir(l); return r; }
      );
    },
    eliminarReserva(id) {
      return conFallback(
        () => api("reservas?id=" + id, { method: "DELETE" }, true),
        () => { escribir(leer().filter((x) => x.id !== id)); return true; }
      );
    }
  };
})();
