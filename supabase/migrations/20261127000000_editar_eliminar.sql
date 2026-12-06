-- =====================================================================
-- Editar y eliminar movimientos (reemplaza «Anular»)
-- Tesorero y admin pueden corregir un registro o borrarlo.
-- Los de solo consulta siguen sin poder cambiar nada.
-- =====================================================================

-- 1. Editar: ya no se bloquean los datos contables.
--    Solo se protege quién lo creó y cuándo (no se pueden cambiar).
create or replace function public.proteger_movimiento()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.creado_por := old.creado_por;
  new.creado_en  := old.creado_en;
  return new;
end;
$$;

-- 2. Eliminar: permiso y política solo para tesorero/admin.
grant delete on public.movimientos to authenticated;

drop policy if exists "movimientos: tesorero/admin anulan" on public.movimientos;
drop policy if exists "movimientos: tesorero/admin editan" on public.movimientos;
drop policy if exists "movimientos: tesorero/admin eliminan" on public.movimientos;

create policy "movimientos: tesorero/admin editan"
  on public.movimientos for update to authenticated
  using (public.rol_actual() in ('admin', 'tesorero'))
  with check (public.rol_actual() in ('admin', 'tesorero'));

create policy "movimientos: tesorero/admin eliminan"
  on public.movimientos for delete to authenticated
  using (public.rol_actual() in ('admin', 'tesorero'));
