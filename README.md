# Carol Nails - catálogo, lookbook y reservas con abono
1. Base de datos PostgreSQL: ejecutar `sql/carol_nails_postgres.sql`, copiar `api/config.local.ejemplo.php` como `config.local.php` y activar `pdo_pgsql` en php.ini. Iniciar solo Apache en XAMPP. Copiar esta carpeta a `htdocs/carol-nails`.
3. Abrir http://localhost/carol-nails/  (panel: /admin.html, clave en api/config.php).

## Qué se edita y dónde
- Precios, servicios, datos de transferencia, mapa y fotos de Carol: `js/data.js` (y la tabla `servicios` en MySQL).
- Datos de transferencia: completar `PAGOS` en `js/data.js` (banco, tipo, cuenta, titular, RUT). Opcional: `linkPago` para cobrar online.
- Lookbook: copiar una foto a `img/` con nombre `estilo-<palabras-separadas-por-guiones>.jpeg`; aparece sola con sus filtros.
  El lookbook lo lee `api/estilos.php` directamente desde la carpeta `img/` (requiere PHP, no Python).
- Mapa: no se incrusta; los botones "Ver mapa" y "Cómo llegar" abren Google Maps con `NEGOCIO.mapaBusqueda`.

Sin servidor (GitHub Pages) la página funciona en modo demo guardando en el navegador.

## Horas, doble reserva, historial y avisos
- **Horas:** la clienta elige una hora de la lista (`HORAS` en `api/config.php` y `NEGOCIO.horas` en `js/data.js`; deben ser iguales). Las horas ocupadas salen bloqueadas y el servidor lo vuelve a comprobar, así que dos clientas no pueden tomar la misma hora. Una reserva **cancelada** libera la hora.
- **Panel (`/admin.html`):** pestaña *Reservas* (pendientes y confirmadas) con botones Aceptar / Rechazar, "Avisar a la clienta por WhatsApp" y "Marcar atendida". Al marcarla atendida pasa a la pestaña *Historial de atendidas*, que no se puede borrar. El botón "Descargar respaldo" baja el historial en CSV (se abre en Excel).
- **Aviso automático a Carol por WhatsApp (opcional, gratis con CallMeBot):** Carol agrega el contacto de CallMeBot y le escribe el mensaje de activación que indica https://www.callmebot.com/blog/free-api-whatsapp-messages/ (verifica allí el número y el texto actuales). Le responderán con una clave: se escriben `CALLMEBOT_TELEFONO` y `CALLMEBOT_APIKEY` en `api/config.php`.
- **Base de datos existente:** vuelve a importar `sql/carol_nails.sql` (no borra datos; solo agrega un índice).
