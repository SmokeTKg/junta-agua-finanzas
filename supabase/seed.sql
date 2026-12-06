-- =====================================================================
-- DATOS DE EJEMPLO (100 % ficticios)
-- Se ejecuta después de las migraciones: `supabase db reset` lo aplica solo,
-- o péguelo en Supabase → SQL Editor de SU propio proyecto de pruebas.
-- No contiene personas, correos ni cifras reales.
-- =====================================================================

-- Conceptos (filas del Estado de Resultados)
insert into public.categorias
  (tipo, nombre, detalle, monto_predeterminado, metodo_predeterminado, desglosar_metodo, orden, orden_efectivo, orden_transferencia)
values
  ('ingreso', 'Cuota de agua',   'Recibo de pago mensual',                          150.00, 'efectivo',      true,  10, 10, 40),
  ('ingreso', 'Cuota de agua',   'Recibo de pago mensual (comercio)',               250.00, 'efectivo',      true,  20, 20, 30),
  ('ingreso', 'Conexión nueva',  'Recibo por derecho de conexión',                  null,   'efectivo',      true,  30, 60, 50),
  ('ingreso', 'Multa',           'Multa por incumplimiento de turno',               100.00, 'efectivo',      true,  40, 80, 70),
  ('ingreso', 'Reconexión',      'Reconexión del servicio',                         120.00, 'efectivo',      false, 90, null, null),
  ('ingreso', 'Proyecto',        'Aporte para proyecto comunitario',                null,   'efectivo',      false, 100, null, null),
  ('ingreso', 'Otros ingresos',  'Otros ingresos',                                  null,   'efectivo',      false, 110, null, null),
  ('egreso',  'Fontanero',       'Pago mensual del fontanero',                      8000.00, 'efectivo',     false, 10, null, null),
  ('egreso',  'Mantenimiento',   'Gastos administrativos, reparación y mantenimiento', null, 'efectivo',     false, 20, null, null),
  ('egreso',  'Energía eléctrica', 'Pago de energía eléctrica (transferencia)',     null,   'transferencia', false, 30, null, null);

-- Movimientos de ejemplo del mes actual y del anterior (sin autor: creado_por queda en null)
insert into public.movimientos (categoria_id, fecha, metodo, cantidad, monto_unitario, nota)
select c.id, (date_trunc('month', current_date) - interval '1 month' + (d.dia - 1) * interval '1 day')::date,
       d.metodo::public.metodo_pago, d.cantidad, coalesce(c.monto_predeterminado, d.monto), d.nota
from (values
  ('Recibo de pago mensual',                                   4,  'efectivo',      28, 150.00, null),
  ('Recibo de pago mensual',                                   11, 'transferencia',  9, 150.00, null),
  ('Recibo de pago mensual (comercio)',                        12, 'efectivo',       5, 250.00, null),
  ('Recibo por derecho de conexión',                           15, 'efectivo',       1, 1800.00, 'Vivienda nueva, sector norte'),
  ('Pago mensual del fontanero',                               20, 'efectivo',       1, 8000.00, null),
  ('Gastos administrativos, reparación y mantenimiento',       22, 'efectivo',       1, 2450.00, 'Reparación de válvula principal'),
  ('Pago de energía eléctrica (transferencia)',                25, 'transferencia',  1, 1350.00, null)
) as d(detalle, dia, metodo, cantidad, monto, nota)
join public.categorias c on c.detalle = d.detalle;

insert into public.movimientos (categoria_id, fecha, metodo, cantidad, monto_unitario, nota)
select c.id, (date_trunc('month', current_date) + (d.dia - 1) * interval '1 day')::date,
       d.metodo::public.metodo_pago, d.cantidad, coalesce(c.monto_predeterminado, d.monto), d.nota
from (values
  ('Recibo de pago mensual',                                   3,  'efectivo',      31, 150.00, null),
  ('Recibo de pago mensual (comercio)',                        5,  'efectivo',       6, 250.00, null),
  ('Multa por incumplimiento de turno',                        6,  'efectivo',       2, 100.00, null),
  ('Reconexión del servicio',                                  8,  'efectivo',       1, 120.00, null),
  ('Aporte para proyecto comunitario',                         9,  'transferencia',  1, 5000.00, 'Cercado del tanque')
) as d(detalle, dia, metodo, cantidad, monto, nota)
join public.categorias c on c.detalle = d.detalle
where (date_trunc('month', current_date) + (d.dia - 1) * interval '1 day')::date <= current_date;

-- ---------------------------------------------------------------------
-- Para entrar a la app necesita un usuario con perfil (cree el usuario en
-- Authentication → Users → Add user y luego ejecute, cambiando el correo):
--
--   insert into public.perfiles (id, nombre, rol)
--   select id, 'Usuario Demo', 'admin'
--   from auth.users where email = 'demo@ejemplo.com'
--   on conflict (id) do update set nombre = excluded.nombre, rol = excluded.rol;
-- ---------------------------------------------------------------------