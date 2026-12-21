<?php
// Lista las fotos "estilo-*" de la carpeta img/: el lookbook se arma solo con los nombres de archivo.
// No necesita MySQL: basta copiar la foto nueva a img/ con el nombre estilo-...
header('Content-Type: application/json; charset=utf-8');
$archivos = [];
foreach (scandir(__DIR__ . '/../img') as $f) {
  if (preg_match('/^estilo-[a-z0-9-]+\.(jpe?g|png|webp)$/i', $f)) $archivos[] = $f;
}
echo json_encode($archivos, JSON_UNESCAPED_UNICODE);
