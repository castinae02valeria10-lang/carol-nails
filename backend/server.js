require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { Pool, types } = require('pg');

types.setTypeParser(1082, (v) => v); // las fechas llegan como texto "2026-12-25"

const ABONO = 5000; // igual a NEGOCIO.abono en js/data.js
const HORAS = ['09:00', '11:30', '14:00', '16:30', '19:00']; // igual a NEGOCIO.horas

const app = express();
app.use(cors());
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL } // en la nube
    : {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASS,
      }
);

// ---------- Ayudas ----------
class Http extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}
const ah = (fn) => (req, res, next) => fn(req, res).catch(next);

function ahoraChile() {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  return { fecha: `${g('year')}-${g('month')}-${g('day')}`, hora: `${g('hour')}:${g('minute')}` };
}

function exigirAdmin(req, res, next) {
  const a = Buffer.from(req.get('X-Admin-Key') || '');
  const b = Buffer.from(process.env.ADMIN_KEY || '');
  if (!b.length || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return next(new Http(401, 'No autorizado'));
  next();
}

function datosPago() {
  try {
    if (process.env.PAGOS_JSON) return JSON.parse(process.env.PAGOS_JSON);
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'pagos.json'), 'utf8'));
  } catch { return null; }
}

// ---------- Rutas públicas ----------
app.get('/api/servicios', ah(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, nombre, categoria, precio, (desde = 1) AS desde, duracion, color, imagen, descripcion FROM servicios WHERE activo = 1 ORDER BY id');
  res.json(rows);
}));

app.get('/api/disponibilidad', ah(async (req, res) => {
  const fecha = req.query.fecha || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Http(400, 'Fecha inválida');
  const { rows } = await pool.query(
    "SELECT to_char(hora, 'HH24:MI') AS hora FROM reservas WHERE fecha = $1 AND estado <> 'cancelada'", [fecha]);
  const ocupadas = rows.map((r) => r.hora);
  res.json({ horas: HORAS.map((h) => ({ hora: h, ocupada: ocupadas.includes(h) })) });
}));

app.post('/api/reservas', upload.array('imagenes', 5), ah(async (req, res) => {
  let d;
  try { d = req.body.datos ? JSON.parse(req.body.datos) : req.body; } catch { throw new Http(400, 'Datos inválidos'); }
  const nombre = String(d.nombre || '').trim();
  const tel = String(d.telefono || '').trim();
  const fecha = String(d.fecha || '');
  const hora = String(d.hora || '');
  const lugar = d.lugar === 'domicilio' ? 'domicilio' : 'local';
  const direccion = lugar === 'domicilio' ? String(d.direccion || '').trim() : '';
  const pago = d.pago === 'efectivo' ? 'efectivo' : 'transferencia';
  const items = Array.isArray(d.servicios) ? d.servicios : [];

  if (nombre.length < 3 || !/^(\+?56)?\s?9\d{8}$/.test(tel) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
      || !/^\d{2}:\d{2}$/.test(hora) || !items.length) throw new Http(400, 'Datos inválidos');
  if (lugar === 'domicilio' && direccion.length < 6) throw new Http(400, 'Falta la dirección');
  if (!HORAS.includes(hora)) throw new Http(400, 'Elige una de las horas disponibles');
  const ahora = ahoraChile();
  if (fecha < ahora.fecha || (fecha === ahora.fecha && hora <= ahora.hora)) throw new Http(400, 'Esa hora ya pasó. Elige otra.');

  let rid, lineas = [], neto, iva, total, abono, token;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Candado: si dos clientas reservan a la vez, una espera a que la otra termine
    await client.query("SELECT pg_advisory_xact_lock(hashtext('carol_nails_reservas'))");
    const oc = await client.query(
      "SELECT COUNT(*)::int AS n FROM reservas WHERE fecha = $1 AND hora = $2 AND estado <> 'cancelada'", [fecha, hora + ':00']);
    if (oc.rows[0].n > 0) throw new Http(409, 'Esa hora ya fue reservada por otra clienta. Elige otra hora u otro día.');

    let cid = (await client.query('SELECT id FROM clientes WHERE telefono = $1', [tel])).rows[0]?.id;
    if (!cid) {
      cid = (await client.query('INSERT INTO clientes (nombre, telefono, email) VALUES ($1,$2,$3) RETURNING id',
        [nombre, tel, String(d.email || '').trim()])).rows[0].id;
    }

    // Los precios se leen de la BD: no se confía en los del navegador
    let sub = 0;
    for (const i of items) {
      const s = (await client.query('SELECT nombre, precio, desde FROM servicios WHERE id = $1 AND activo = 1', [parseInt(i.id) || 0])).rows[0];
      if (!s) throw new Http(400, 'Servicio inválido');
      const q = Math.max(1, Math.min(10, parseInt(i.cantidad) || 1));
      let precio = s.precio;
      const pe = parseInt(i.precio) || 0;
      if (s.desde === 1 && pe >= 15000 && pe <= 60000) precio = pe;
      const estilo = String(i.estilo || '').replace(/<[^>]*>/g, '').trim().slice(0, 60);
      sub += precio * q;
      lineas.push({ id: parseInt(i.id), nombre: s.nombre + (estilo ? ' · ' + estilo : ''), precio, cantidad: q });
    }
    total = sub; // los precios ya incluyen IVA
    iva = Math.round(total - total / 1.19);
    neto = total - iva;
    abono = Math.min(ABONO, total);
    token = crypto.randomBytes(16).toString('hex');

    rid = (await client.query(
      `INSERT INTO reservas (cliente_id, fecha, hora, lugar, direccion, pago, notas, referencias, subtotal, iva, total, abono, token)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [cid, fecha, hora, lugar, direccion, pago, String(d.notas || '').trim().slice(0, 400), '', neto, iva, total, abono, token])).rows[0].id;
    for (const l of lineas) {
      await client.query('INSERT INTO reserva_detalle (reserva_id, servicio_id, cantidad, precio_unitario) VALUES ($1,$2,$3,$4)',
        [rid, l.id, l.cantidad, l.precio]);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }

  res.status(201).json({
    id: rid, nombre, telefono: tel, fecha, hora, lugar, direccion, pago, servicios: lineas,
    subtotal: neto, iva, total, abono, token, estado: 'pendiente', abono_estado: 'sin_abono',
    datosPago: pago === 'transferencia' ? datosPago() : null, // solo se envían después de reservar
  });
}));

// ---------- Rutas del panel (necesitan la clave) ----------
app.get('/api/reservas', exigirAdmin, ah(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT r.*, c.nombre, c.telefono, c.email FROM reservas r JOIN clientes c ON c.id = r.cliente_id ORDER BY r.fecha, r.hora');
  const ids = rows.map((r) => r.id);
  const det = ids.length
    ? (await pool.query(
        `SELECT d.reserva_id, d.servicio_id AS id, s.nombre, d.precio_unitario AS precio, d.cantidad
         FROM reserva_detalle d JOIN servicios s ON s.id = d.servicio_id WHERE d.reserva_id = ANY($1)`, [ids])).rows
    : [];
  res.json(rows.map((r) => {
    const { token, ...resto } = r; // el token solo lo conoce la clienta
    return {
      ...resto,
      hora: String(r.hora).slice(0, 5),
      referencias: r.referencias ? r.referencias.split(',') : [],
      servicios: det.filter((x) => x.reserva_id === r.id).map(({ reserva_id, ...s }) => s),
    };
  }));
}));

app.patch('/api/reservas', exigirAdmin, ah(async (req, res) => {
  const id = parseInt(req.query.id) || 0;
  const { abono_estado, estado } = req.body || {};
  if (abono_estado !== undefined) {
    if (!['sin_abono', 'por_verificar', 'abonado'].includes(abono_estado)) throw new Http(400, 'Estado de abono inválido');
    await pool.query('UPDATE reservas SET abono_estado = $1 WHERE id = $2', [abono_estado, id]);
    return res.json({ ok: true });
  }
  if (!['pendiente', 'confirmada', 'realizada', 'cancelada'].includes(estado)) throw new Http(400, 'Estado inválido');
  await pool.query('UPDATE reservas SET estado = $1 WHERE id = $2', [estado, id]);
  res.json({ ok: true });
}));

app.delete('/api/reservas', exigirAdmin, ah(async (req, res) => {
  const r = await pool.query("DELETE FROM reservas WHERE id = $1 AND estado <> 'realizada'", [parseInt(req.query.id) || 0]);
  if (r.rowCount === 0) throw new Http(409, 'No se eliminó: las atenciones realizadas se conservan en el historial');
  res.json({ ok: true });
}));

// ---------- Errores ----------
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Error del servidor' });
});

app.listen(process.env.PORT || 3000, () => console.log('Servidor listo en http://localhost:' + (process.env.PORT || 3000)));