<?php
// POST (multipart): id, token y el archivo "comprobante" (imagen o PDF, máx. 5 MB).
// El token lo recibe la clienta al reservar: así solo ella puede subir el comprobante de SU reserva.
require __DIR__ . '/config.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') salir(405, ['error' => 'Método no permitido']);

$id = (int)($_POST['id'] ?? 0);
$token = (string)($_POST['token'] ?? '');
$f = $_FILES['comprobante'] ?? null;
if ($id <= 0 || $token === '' || !$f || $f['error'] !== UPLOAD_ERR_OK || $f['size'] > 5 * 1024 * 1024) {
  salir(400, ['error' => 'Datos inválidos']);
}

$st = pdo()->prepare('SELECT token, pago FROM reservas WHERE id = ?');
$st->execute([$id]);
$r = $st->fetch();
if (!$r || $r['token'] === '' || !hash_equals($r['token'], $token)) salir(403, ['error' => 'No autorizado']);

$tipos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'application/pdf' => 'pdf'];
$mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
if (!isset($tipos[$mime])) salir(400, ['error' => 'Solo imágenes o PDF']);

$dir = __DIR__ . '/../uploads';
if (!is_dir($dir)) mkdir($dir, 0755, true);
$nombre = 'comp-' . bin2hex(random_bytes(8)) . '.' . $tipos[$mime];
if (!move_uploaded_file($f['tmp_name'], "$dir/$nombre")) salir(500, ['error' => 'No se pudo guardar']);

pdo()->prepare("UPDATE reservas SET comprobante = ?, abono_estado = 'por_verificar' WHERE id = ?")->execute([$nombre, $id]);
salir(200, ['ok' => true]);
