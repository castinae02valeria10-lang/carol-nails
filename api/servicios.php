<?php
require __DIR__ . '/config.php';
$filas = pdo()->query('SELECT id, nombre, categoria, precio, desde, duracion, color, imagen, descripcion FROM servicios WHERE activo = 1 ORDER BY id')->fetchAll();
foreach ($filas as &$s) { $s['id'] = (int)$s['id']; $s['precio'] = (int)$s['precio']; $s['desde'] = (bool)$s['desde']; }
salir(200, $filas);
