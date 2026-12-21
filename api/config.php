<?php
// Claves privadas: viven en config.local.php (NO se sube a GitHub)
require __DIR__ . '/config.local.php';
const ABONO = 5000;   // debe ser igual a NEGOCIO.abono en js/data.js

date_default_timezone_set('America/Santiago');

// Horas que se pueden reservar: la clienta NO escribe la hora, elige una de esta lista.
// Debe ser igual a NEGOCIO.horas en js/data.js. Cambia las horas según lo que diga Carol.
const HORAS = ['09:00', '11:30', '14:00', '16:30', '19:00'];

// Aviso automático al WhatsApp de Carol cada vez que entra una reserva (servicio gratis CallMeBot).
// Si quedan vacíos, no se envía nada (la reserva se guarda igual). Pasos en el README.
const CALLMEBOT_TELEFONO = '';   // ej: '56926032761'
const CALLMEBOT_APIKEY   = '';   // la clave que CallMeBot le responde a Carol por WhatsApp

header('Content-Type: application/json; charset=utf-8');

function pdo(): PDO {
  static $p;
  if (!$p) {
    $p = new PDO('pgsql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME, DB_USER, DB_PASS, [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
  }
  return $p;
}
function salir(int $codigo, $datos): void {
  http_response_code($codigo);
  echo json_encode($datos, JSON_UNESCAPED_UNICODE);
  exit;
}
function entrada(): array {
  if (!empty($_POST['datos'])) return json_decode($_POST['datos'], true) ?: [];   // envío con imágenes (multipart)
  return json_decode(file_get_contents('php://input'), true) ?: [];
}
function exigirAdmin(): void {
  $k = $_SERVER['HTTP_X_ADMIN_KEY'] ?? '';
  if (!hash_equals(ADMIN_KEY, $k)) salir(401, ['error' => 'No autorizado']);
}
set_exception_handler(function ($e) { salir(500, ['error' => 'Error del servidor']); });

// Manda un WhatsApp a Carol. Nunca rompe la reserva: si falla, se ignora.
function avisarCarol(string $texto): void {
  if (CALLMEBOT_TELEFONO === '' || CALLMEBOT_APIKEY === '') return;
  $url = 'https://api.callmebot.com/whatsapp.php?phone=' . urlencode(CALLMEBOT_TELEFONO)
       . '&text=' . urlencode($texto) . '&apikey=' . urlencode(CALLMEBOT_APIKEY);
  try {
    if (function_exists('curl_init')) {
      $c = curl_init($url);
      curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6]);
      curl_exec($c);
      curl_close($c);
    } else {
      @file_get_contents($url, false, stream_context_create(['http' => ['timeout' => 6]]));
    }
  } catch (Throwable $e) { /* se ignora */ }
}
