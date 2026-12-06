-- =====================================================================
-- Control financiero de una junta de agua comunitaria — Esquema inicial
-- Ejecutar completo en Supabase → SQL Editor (o con "supabase db push").
-- Zona horaria de referencia: America/Tegucigalpa (UTC-6, sin horario de verano)
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tipos
-- ---------------------------------------------------------------------
create type public.tipo_movimiento as enum ('ingreso', 'egreso');
create type public.metodo_pago     as enum ('efectivo', 'transferencia');
create type public.rol_usuario     as enum ('admin', 'tesorero', 'consulta');


-- ---------------------------------------------------------------------
-- 2. Perfiles (miembros de la junta que usan la app)
--    admin    = gestiona categorías y roles, registra y anula
--    tesorero = registra y anula movimientos
--    consulta = solo ve dashboard y reportes (presidente, fiscal, etc.)
-- ---------------------------------------------------------------------
create table public.perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null default '',
  rol        public.rol_usuario not null default 'consulta',
  creado_en  timestamptz not null default now()
);

-- Crea el perfil automáticamente cuando el admin invita/crea un usuario
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, nombre)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- Rol del usuario actual (security definer para evitar recursión de RLS)
create or replace function public.rol_actual()
returns public.rol_usuario
language sql
stable
security definer
set search_path = public
as $$
  select rol from public.perfiles where id = auth.uid();
$$;


-- ---------------------------------------------------------------------
-- 3. Categorías (filas del Estado de Resultados)
--    nombre  -> columna INGRESO / EGRESO del reporte
--    detalle -> columna DETALLE del reporte
--    monto_predeterminado: null = monto variable (el usuario lo escribe)
--    desglosar_metodo: true = en el PDF sale una fila por método
--                      ("... (efectivo)" y "... (transferencia)")
-- ---------------------------------------------------------------------
create table public.categorias (
  id                     integer generated always as identity primary key,
  tipo                   public.tipo_movimiento not null,
  nombre                 text not null,
  detalle                text not null,
  monto_predeterminado   numeric(12,2) check (monto_predeterminado > 0),
  metodo_predeterminado  public.metodo_pago not null default 'efectivo',
  desglosar_metodo       boolean not null default false,
  orden                  integer not null default 0,
  activa                 boolean not null default true,
  creado_en              timestamptz not null default now(),
  unique (tipo, nombre, detalle)
);


-- ---------------------------------------------------------------------
-- 4. Movimientos (cada registro de ingreso o egreso)
--    total = cantidad × monto_unitario (calculado por la BD, nunca a mano)
--    No se borran ni se editan montos: se ANULAN con motivo (auditoría).
--    El id lo puede generar el cliente (uuid) para permitir cola offline
--    sin duplicados.
-- ---------------------------------------------------------------------
create table public.movimientos (
  id              uuid primary key default gen_random_uuid(),
  categoria_id    integer not null references public.categorias(id),
  fecha           date not null default ((now() at time zone 'America/Tegucigalpa')::date),
  metodo          public.metodo_pago not null,
  cantidad        integer not null default 1 check (cantidad between 1 and 1000),
  monto_unitario  numeric(12,2) not null check (monto_unitario > 0),
  total           numeric(14,2) generated always as (cantidad * monto_unitario) stored,
  nota            text check (char_length(nota) <= 500),
  anulado         boolean not null default false,
  anulado_motivo  text,
  anulado_por     uuid references auth.users(id) on delete set null,
  anulado_en      timestamptz,
  creado_por      uuid default auth.uid() references auth.users(id) on delete set null,
  creado_en       timestamptz not null default now()
);

create index movimientos_fecha_idx           on public.movimientos (fecha) where not anulado;
create index movimientos_categoria_fecha_idx on public.movimientos (categoria_id, fecha);

-- Protección: solo se permite anular (con motivo) o cambiar la nota
create or replace function public.proteger_movimiento()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.anulado then
    raise exception 'Un movimiento anulado no se puede modificar';
  end if;

  if (new.categoria_id, new.fecha, new.metodo, new.cantidad, new.monto_unitario,
      new.creado_por, new.creado_en)
     is distinct from
     (old.categoria_id, old.fecha, old.metodo, old.cantidad, old.monto_unitario,
      old.creado_por, old.creado_en) then
    raise exception 'Los datos contables no se editan: anule el movimiento y regístrelo de nuevo';
  end if;

  if new.anulado and not old.anulado then
    if coalesce(trim(new.anulado_motivo), '') = '' then
      raise exception 'Indique el motivo de la anulación';
    end if;
    new.anulado_por := auth.uid();
    new.anulado_en  := now();
  end if;

  return new;
end;
$$;

create trigger movimientos_proteger
  before update on public.movimientos
  for each row execute function public.proteger_movimiento();


-- ---------------------------------------------------------------------
-- 4b. Permisos de la API (Data API) para usuarios con sesión iniciada.
--     Qué filas puede ver o cambiar cada rol lo decide RLS (sección 5).
--     Los visitantes sin sesión (anon) no reciben ningún permiso.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, update                 on public.perfiles    to authenticated;
grant select, insert, update, delete on public.categorias  to authenticated;
grant select, insert, update         on public.movimientos to authenticated;
grant usage on all sequences in schema public to authenticated;


-- ---------------------------------------------------------------------
-- 5. Seguridad (RLS)
--    IMPORTANTE: en Supabase → Authentication → Sign In / Providers,
--    desactivar "Allow new users to sign up". Los usuarios los invita el admin.
-- ---------------------------------------------------------------------
alter table public.perfiles    enable row level security;
alter table public.categorias  enable row level security;
alter table public.movimientos enable row level security;

-- perfiles
create policy "perfiles: ver el propio; admin ve todos"
  on public.perfiles for select to authenticated
  using (id = auth.uid() or public.rol_actual() = 'admin');

create policy "perfiles: admin edita"
  on public.perfiles for update to authenticated
  using (public.rol_actual() = 'admin')
  with check (public.rol_actual() = 'admin');

-- categorias
create policy "categorias: miembros leen"
  on public.categorias for select to authenticated
  using (public.rol_actual() is not null);

create policy "categorias: admin gestiona"
  on public.categorias for all to authenticated
  using (public.rol_actual() = 'admin')
  with check (public.rol_actual() = 'admin');

-- movimientos (sin política DELETE: nadie puede borrar)
create policy "movimientos: miembros leen"
  on public.movimientos for select to authenticated
  using (public.rol_actual() is not null);

create policy "movimientos: tesorero/admin registran"
  on public.movimientos for insert to authenticated
  with check (
    public.rol_actual() in ('admin', 'tesorero')
    and creado_por = auth.uid()
    and anulado = false
  );

create policy "movimientos: tesorero/admin anulan"
  on public.movimientos for update to authenticated
  using (public.rol_actual() in ('admin', 'tesorero'))
  with check (public.rol_actual() in ('admin', 'tesorero'));


-- ---------------------------------------------------------------------
-- 6. Funciones para el Dashboard y el PDF (respetan RLS: security invoker)
-- ---------------------------------------------------------------------

-- Totales de un período (dashboard del mes actual o cualquier rango)
create or replace function public.resumen_periodo(p_desde date, p_hasta date)
returns table (
  total_ingresos          numeric,
  total_egresos           numeric,
  balance_neto            numeric,
  ingresos_efectivo       numeric,
  ingresos_transferencia  numeric,
  egresos_efectivo        numeric,
  egresos_transferencia   numeric,
  num_movimientos         bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with t as (
    select
      coalesce(sum(m.total) filter (where c.tipo = 'ingreso'), 0)::numeric                              as ing,
      coalesce(sum(m.total) filter (where c.tipo = 'egreso'), 0)::numeric                               as egr,
      coalesce(sum(m.total) filter (where c.tipo = 'ingreso' and m.metodo = 'efectivo'), 0)::numeric      as ing_ef,
      coalesce(sum(m.total) filter (where c.tipo = 'ingreso' and m.metodo = 'transferencia'), 0)::numeric as ing_tr,
      coalesce(sum(m.total) filter (where c.tipo = 'egreso'  and m.metodo = 'efectivo'), 0)::numeric      as egr_ef,
      coalesce(sum(m.total) filter (where c.tipo = 'egreso'  and m.metodo = 'transferencia'), 0)::numeric as egr_tr,
      count(m.id)::bigint                                                                                as n
    from public.movimientos m
    join public.categorias c on c.id = m.categoria_id
    where m.fecha between p_desde and p_hasta
      and not m.anulado
  )
  select ing, egr, ing - egr, ing_ef, ing_tr, egr_ef, egr_tr, n from t;
$$;

-- Filas del Estado de Resultados, con el mismo formato de la imagen:
--   * todas las categorías activas aparecen aunque estén en cero ("—")
--   * VALOR solo se muestra si todos los registros tienen el mismo precio unitario
create or replace function public.reporte_estado_resultados(p_desde date, p_hasta date)
returns table (
  tipo      public.tipo_movimiento,
  orden     integer,
  concepto  text,
  detalle   text,
  cantidad  bigint,
  valor     numeric,
  total     numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with filas as (
    select c.id, c.tipo, c.orden, c.nombre, c.detalle, x.metodo
    from public.categorias c
    cross join lateral unnest(
      case when c.desglosar_metodo
           then array['efectivo', 'transferencia']::public.metodo_pago[]
           else array[null]::public.metodo_pago[]
      end
    ) as x(metodo)
    where c.activa
       or exists (
         select 1 from public.movimientos mm
         where mm.categoria_id = c.id
           and mm.fecha between p_desde and p_hasta
           and not mm.anulado
       )
  )
  select
    f.tipo,
    f.orden,
    f.nombre,
    f.detalle || coalesce(' (' || f.metodo::text || ')', ''),
    coalesce(sum(m.cantidad), 0)::bigint,
    case when count(distinct m.monto_unitario) = 1 then max(m.monto_unitario) end::numeric,
    coalesce(sum(m.total), 0)::numeric
  from filas f
  left join public.movimientos m
         on m.categoria_id = f.id
        and (f.metodo is null or m.metodo = f.metodo)
        and m.fecha between p_desde and p_hasta
        and not m.anulado
  group by f.id, f.tipo, f.orden, f.nombre, f.detalle, f.metodo
  order by f.tipo, f.orden, f.metodo nulls first;
$$;

-- Solo usuarios autenticados pueden llamar las funciones
revoke execute on function public.rol_actual()                             from public, anon;
revoke execute on function public.resumen_periodo(date, date)              from public, anon;
revoke execute on function public.reporte_estado_resultados(date, date)    from public, anon;
grant  execute on function public.rol_actual()                             to authenticated;
grant  execute on function public.resumen_periodo(date, date)              to authenticated;
grant  execute on function public.reporte_estado_resultados(date, date)    to authenticated;


-- ---------------------------------------------------------------------
-- 7. Acceso de usuarios: ver 20261126000000_sin_perfil_automatico.sql
--    (los perfiles no se crean solos; se asignan con un insert). Las categorías de ejemplo están en supabase/seed.sql.
-- ---------------------------------------------------------------------
