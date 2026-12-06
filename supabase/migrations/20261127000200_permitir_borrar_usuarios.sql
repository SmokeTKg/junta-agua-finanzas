-- =====================================================================
-- Permitir borrar un usuario sin perder sus movimientos
-- Al borrar un usuario, la base deja sus movimientos «sin autor»
-- (creado_por = null). La protección de movimientos no debe impedirlo,
-- pero nadie puede cambiar el autor a mano.
-- =====================================================================
create or replace function public.proteger_movimiento()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Cambio automático de la base al borrar un usuario (no viene de la app)
  if pg_trigger_depth() > 1 and new.creado_por is null then
    return new;
  end if;

  new.creado_por := old.creado_por;
  new.creado_en  := old.creado_en;
  return new;
end;
$$;

revoke execute on function public.proteger_movimiento() from public, anon;
