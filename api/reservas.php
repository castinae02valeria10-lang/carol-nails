<?php
// POST: público (la clienta reserva). GET / PATCH / DELETE: solo con la clave del panel.
require __DIR__ . '/config.php';
set_exception_handler(function ($e) { error_log($e->getMessage()); salir(500, ['error' => 'Error del servidor']); });
$metodo = $_SERVER['REQUEST_METHOD'];

if ($metodo === 'POST') crear();
exigirAdmin();
if ($metodo === 'GET') listar();
if ($metodo === 'PATCH') {
  $d = entrada();
  $id = (int)($_GET['id'] ?? 0);
  if (isset($d['abono_estado'])) {
    if (!in_array($d['abono_estado'], ['sin_abono', 'por_verificar', 'abonado'], true)) salir(400, ['error' => 'Estado de abono inválido']);
    pdo()->prepare('UPDATE reservas SET abono_estado = ? WHERE id = ?')->execute([$d['abono_estado'], $id]);
    salir(200, ['ok' => true]);
  }
  $estado = $d['estado'] ?? '';
  if (!in_array($estado, ['pendiente', 'confirmada', 'realizada', 'cancelada'], true)) salir(400, ['error' => 'Estado inválido']);
  pdo()->prepare('UPDATE reservas SET estado = ? WHERE id = ?')->execute([$estado, $id]);
  salir(200, ['ok' => true]);
}
if ($metodo === 'DELETE') {
  // Las atenciones realizadas son el historial de Carol: no se borran.
  $st = pdo()->prepare("DELETE FROM reservas WHERE id = ? AND estado <> 'realizada'");
  $st->execute([(int)($_GET['id'] ?? 0)]);
  if ($st->rowCount() === 0) salir(409, ['error' => 'No se eliminó: las atenciones realizadas se conservan en el historial']);
  salir(200, ['ok' => true]);
}
salir(405, ['error' => 'Método no permitido']);

function listar(): void {
  $pdo = pdo();
  $res = $pdo->query('SELECT r.*, c.nombre, c.telefono, c.email FROM reservas r JOIN clientes c ON c.id = r.cliente_id ORDER BY r.fecha, r.hora')->fetchAll();
  $det = $pdo->prepare('SELECT d.servicio_id AS id, s.nombre, d.precio_unitario AS precio, d.cantidad FROM reserva_detalle d JOIN servicios s ON s.id = d.servicio_id WHERE d.reserva_id = ?');
  foreach ($res as &$r) {
    $det->execute([$r['id']]);
    $r['servicios'] = array_map(fn($s) => [
      'id' => (int)$s['id'], 'nombre' => $s['nombre'], 'precio' => (int)$s['precio'], 'cantidad' => (int)$s['cantidad']
    ], $det->fetchAll());
    foreach (['id', 'subtotal', 'iva', 'total', 'abono'] as $k) $r[$k] = (int)$r[$k];
    unset($r['token']);   // el token solo lo conoce la clienta que reservó
    $r['hora'] = substr($r['hora'], 0, 5);
    $r['referencias'] = $r['referencias'] ? explode(',', $r['referencias']) : [];
  }
  salir(200, $res);
}

function crear(): void {
  $d = entrada();
  $pdo = pdo();
  $nombre = trim($d['nombre'] ?? '');
  $tel = trim($d['telefono'] ?? '');
  $fecha = $d['fecha'] ?? '';
  $hora = $d['hora'] ?? '';
  $lugar = ($d['lugar'] ?? '') === 'domicilio' ? 'domicilio' : 'local';
  $direccion = $lugar === 'domicilio' ? trim($d['direccion'] ?? '') : '';
  $pago = ($d['pago'] ?? '') === 'efectivo' ? 'efectivo' : 'transferencia';
  $items = $d['servicios'] ?? [];

  if (mb_strlen($nombre) < 3 || !preg_match('/^(\+?56)?\s?9\d{8}$/', $tel)
      || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha) || !preg_match('/^\d{2}:\d{2}$/', $hora)
      || !is_array($items) || !$items) salir(400, ['error' => 'Datos inválidos']);
  if ($lugar === 'domicilio' && mb_strlen($direccion) < 6) salir(400, ['error' => 'Falta la dirección']);
  if (!in_array($hora, HORAS, true)) salir(400, ['error' => 'Elige una de las horas disponibles']);
  if ($fecha < date('Y-m-d') || ($fecha === date('Y-m-d') && $hora <= date('H:i'))) salir(400, ['error' => 'Esa hora ya pasó. Elige otra.']);

  // Candado: si dos clientas reservan a la vez, una espera a que la otra termine y ve la hora ocupada.
  $pdo->beginTransaction();
  $pdo->query("SELECT pg_advisory_xact_lock(hashtext('carol_nails_reservas'))"); // se libera solo al terminar
  $oc = $pdo->prepare("SELECT COUNT(*) FROM reservas WHERE fecha = ? AND hora = ? AND estado <> 'cancelada'");
  $oc->execute([$fecha, $hora . ':00']);
  if ((int)$oc->fetchColumn() > 0) salir(409, ['error' => 'Esa hora ya fue reservada por otra clienta. Elige otra hora u otro día.']);

  $st = $pdo->prepare('SELECT id FROM clientes WHERE telefono = ?');
  $st->execute([$tel]);
  $cid = $st->fetchColumn();
  if (!$cid) {
    $pdo->prepare('INSERT INTO clientes (nombre, telefono, email) VALUES (?, ?, ?)')->execute([$nombre, $tel, trim($d['email'] ?? '')]);
    $cid = $pdo->lastInsertId();
  }

  // Los precios se leen de la BD: no se confía en los que manda el navegador.
  $ps = $pdo->prepare('SELECT nombre, precio, desde FROM servicios WHERE id = ? AND activo = 1');
  $sub = 0; $lineas = [];
  foreach ($items as $i) {
    $ps->execute([(int)($i['id'] ?? 0)]);
    $s = $ps->fetch();
    if (!$s) { $pdo->rollBack(); salir(400, ['error' => 'Servicio inválido']); }
    $q = max(1, min(10, (int)($i['cantidad'] ?? 1)));
    // Servicios con precio "desde" (acrílicas, gel, retoque): el estilo elegido puede costar más o menos.
    // Se acepta el precio del estilo solo dentro de un rango razonable; si no, vale el de la BD.
    $precio = (int)$s['precio'];
    $pe = (int)($i['precio'] ?? 0);
    if ((int)$s['desde'] === 1 && $pe >= 15000 && $pe <= 60000) $precio = $pe;
    $estilo = mb_substr(trim(strip_tags((string)($i['estilo'] ?? ''))), 0, 60);
    $sub += $precio * $q;
    $lineas[] = ['id' => (int)$i['id'], 'nombre' => $s['nombre'] . ($estilo !== '' ? ' · ' . $estilo : ''), 'precio' => $precio, 'cantidad' => $q];
  }
  // Los precios ya incluyen IVA: se desglosa el neto y el IVA
  $total = $sub;
  $iva = (int)round($total - $total / 1.19);
  $neto = $total - $iva;
  $refs = guardarImagenes();
  $token = bin2hex(random_bytes(16));   // permite a la clienta subir su comprobante sin iniciar sesión
  $abono = min(ABONO, $total);

  $pdo->prepare('INSERT INTO reservas (cliente_id, fecha, hora, lugar, direccion, pago, notas, referencias, subtotal, iva, total, abono, token) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      ->execute([$cid, $fecha, $hora, $lugar, $direccion, $pago, mb_substr(trim($d['notas'] ?? ''), 0, 400), implode(',', $refs), $neto, $iva, $total, $abono, $token]);
  $rid = (int)$pdo->lastInsertId();
  $di = $pdo->prepare('INSERT INTO reserva_detalle (reserva_id, servicio_id, cantidad, precio_unitario) VALUES (?,?,?,?)');
  foreach ($lineas as $l) $di->execute([$rid, $l['id'], $l['cantidad'], $l['precio']]);
  $pdo->commit();

  // Aviso a Carol por WhatsApp (si está configurado en config.php)
  avisarCarol("Nueva reserva #$rid\nClienta: $nombre ($tel)\nFecha: $fecha $hora\nServicios: "
    . implode(', ', array_map(fn($l) => $l['nombre'] . ' x' . $l['cantidad'], $lineas))
    . "\nLugar: " . ($lugar === 'domicilio' ? "Domicilio ($direccion)" : 'Local')
    . "\nTotal: $" . number_format($total, 0, ',', '.')
    . "\nRevísala y acéptala en el panel (admin.html).");

  salir(201, ['id' => $rid, 'nombre' => $nombre, 'telefono' => $tel, 'fecha' => $fecha, 'hora' => $hora,
    'lugar' => $lugar, 'direccion' => $direccion, 'pago' => $pago, 'servicios' => $lineas,
    'subtotal' => $neto, 'iva' => $iva, 'total' => $total, 'abono' => $abono, 'token' => $token,
    'estado' => 'pendiente', 'abono_estado' => 'sin_abono',
    // Datos bancarios: solo se envían después de reservar por transferencia (no están en el código público)
    'datosPago' => $pago === 'transferencia' ? (is_file(__DIR__ . '/pagos.php') ? (require __DIR__ . '/pagos.php') : null) : null]);
}

function guardarImagenes(): array {
  $out = [];
  $f = $_FILES['imagenes'] ?? null;
  if (!$f || !is_array($f['name'])) return $out;
  $dir = __DIR__ . '/../uploads';
  if (!is_dir($dir)) mkdir($dir, 0755, true);
  $tipos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
  $fi = new finfo(FILEINFO_MIME_TYPE);
  for ($i = 0; $i < min(5, count($f['name'])); $i++) {
    if ($f['error'][$i] !== UPLOAD_ERR_OK || $f['size'][$i] > 5 * 1024 * 1024) continue;
    $mime = $fi->file($f['tmp_name'][$i]);
    if (!isset($tipos[$mime])) continue;
    $n = bin2hex(random_bytes(8)) . '.' . $tipos[$mime];
    if (move_uploaded_file($f['tmp_name'][$i], "$dir/$n")) $out[] = $n;
  }
  return $out;
}
