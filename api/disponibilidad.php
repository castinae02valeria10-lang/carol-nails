<?php
// GET ?fecha=AAAA-MM-DD  ->  las horas del día y cuáles ya están ocupadas (público, no muestra datos de clientas)
require __DIR__ . '/config.php';
$fecha = $_GET['fecha'] ?? '';
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) salir(400, ['error' => 'Fecha inválida']);

$st = pdo()->prepare("SELECT to_char(hora, 'HH24:MI') FROM reservas WHERE fecha = ? AND estado <> 'cancelada'");
$st->execute([$fecha]);
$ocupadas = $st->fetchAll(PDO::FETCH_COLUMN);

salir(200, ['horas' => array_map(fn($h) => ['hora' => $h, 'ocupada' => in_array($h, $ocupadas, true)], HORAS)]);
