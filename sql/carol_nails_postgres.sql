-- PostgreSQL. 1) Crea la base carol_nails en pgAdmin  2) Ejecuta este archivo en su Query Tool.

CREATE TABLE IF NOT EXISTS clientes (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL,
  telefono VARCHAR(15) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS servicios (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  categoria VARCHAR(20) CHECK (categoria IN ('manos','pies','pack')) NOT NULL,
  precio INT NOT NULL,                       -- precio final en CLP (IVA incluido)
  desde SMALLINT NOT NULL DEFAULT 0,       -- 1 = precio "desde"
  duracion VARCHAR(20) NOT NULL,
  color CHAR(7) NOT NULL DEFAULT '#5b1a2b',
  imagen VARCHAR(120) NOT NULL DEFAULT '',
  descripcion VARCHAR(200) NOT NULL DEFAULT '',
  activo SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS reservas (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cliente_id INT NOT NULL,
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  lugar VARCHAR(20) CHECK (lugar IN ('local','domicilio')) NOT NULL,
  direccion VARCHAR(120) NOT NULL DEFAULT '',
  pago VARCHAR(20) CHECK (pago IN ('transferencia','efectivo')) NOT NULL,
  notas VARCHAR(400) NOT NULL DEFAULT '',
  referencias VARCHAR(600) NOT NULL DEFAULT '',   -- nombres de imágenes de referencia, separados por coma
  subtotal INT NOT NULL,
  iva INT NOT NULL,
  total INT NOT NULL,
  abono INT NOT NULL DEFAULT 0,                              -- monto del abono para dejar la hora
  abono_estado VARCHAR(20) CHECK (abono_estado IN ('sin_abono','por_verificar','abonado')) NOT NULL DEFAULT 'sin_abono',
  comprobante VARCHAR(120) NOT NULL DEFAULT '',              -- archivo del comprobante en uploads/
  token VARCHAR(32) NOT NULL DEFAULT '',                        -- permite a la clienta subir su comprobante
  estado VARCHAR(20) CHECK (estado IN ('pendiente','confirmada','realizada','cancelada')) NOT NULL DEFAULT 'pendiente',
  creada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cliente_id) REFERENCES clientes(id)
);

CREATE TABLE IF NOT EXISTS reserva_detalle (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reserva_id INT NOT NULL,
  servicio_id INT NOT NULL,
  cantidad INT NOT NULL DEFAULT 1,
  precio_unitario INT NOT NULL,              -- precio al momento de reservar
  FOREIGN KEY (reserva_id) REFERENCES reservas(id) ON DELETE CASCADE,
  FOREIGN KEY (servicio_id) REFERENCES servicios(id)
);

CREATE INDEX IF NOT EXISTS idx_fecha_hora ON reservas (fecha, hora);

INSERT INTO servicios (nombre, categoria, precio, desde, duracion, color, imagen, descripcion)
SELECT * FROM (VALUES
  ('Uñas acrílicas (manos)','manos',30000,1,'1 h 30 a 2 h','#8a6a1f','servicio-acrilicas.jpg','Uñas nuevas en acrílico, con la forma y la decoración que elijas.'),
  ('Uñas en gel, polygel o softgel','manos',28000,1,'1 h 30 a 2 h','#d9a79b','servicio-gel.jpg','Uñas en gel con el diseño que te guste.'),
  ('Retoque o mantención','manos',28000,1,'hasta 2 h 30','#3b6b8c','servicio-retoque.jpg','Retiro, armado y montaje. Si llegas muy deteriorada se cobra como servicio nuevo.'),
  ('Pedi-spa','pies',20000,0,'Consultar','#7a8f6a','servicio-pedi-spa.jpg','Exfoliación, limpieza profunda y esmaltado permanente.'),
  ('Pack manos y pies, esmaltado permanente','pack',35000,0,'Consultar','#a63d57','servicio-pack.jpg','Promoción: manos y pies con esmaltado permanente.')
) AS nuevos
WHERE NOT EXISTS (SELECT 1 FROM servicios);
