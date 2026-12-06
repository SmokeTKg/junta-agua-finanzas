-- =====================================================================
-- Estado de Resultados (reporte financiero por período)
--   * una fila por concepto; los conceptos con desglose por método (efectivo / transferencia)
--     salen en dos filas, con el método dentro del paréntesis:
--       "Recibo de pago mensual (comercio)" -> "Recibo de pago mensual (comercio efectivo)"
--   * orden propio de cada fila (orden_efectivo / orden_transferencia)
--   * VALOR solo en conceptos de tarifa fija; en los variables sale "—"
-- =====================================================================

-- Orden propio de la fila "efectivo" y de la fila "transferencia" de un concepto
alter table public.categorias
  add column if not exists orden_efectivo      integer,
  add column if not exists orden_transferencia integer;

create or replace function public.reporte_estado_resultados(p_desde date, p_hasta date)
returns table (tipo public.tipo_movimiento, orden integer, concepto text, detalle text, cantidad bigint, valor numeric, total numeric)
language sql stable security invoker set search_path = public
as $$
  with filas as (
    select c.id, c.tipo, c.nombre, c.detalle, c.monto_predeterminado, x.metodo,
           case x.metodo
             when 'efectivo'      then coalesce(c.orden_efectivo, c.orden)
             when 'transferencia' then coalesce(c.orden_transferencia, c.orden)
             else c.orden
           end as orden_fila
    from public.categorias c
    cross join lateral unnest(
      case when c.desglosar_metodo
           then array['efectivo', 'transferencia']::public.metodo_pago[]
           else array[null]::public.metodo_pago[]
      end
    ) as x(metodo)
    where c.activa
       or exists (select 1 from public.movimientos mm
                  where mm.categoria_id = c.id and mm.fecha between p_desde and p_hasta and not mm.anulado)
  )
  select
    f.tipo,
    f.orden_fila,
    f.nombre,
    case
      when f.metodo is null           then f.detalle
      -- "Recibo de pago mensual (comercio)" -> "Recibo de pago mensual (comercio efectivo)"
      when right(f.detalle, 1) = ')'  then left(f.detalle, -1) || ' ' || f.metodo::text || ')'
      else f.detalle || ' (' || f.metodo::text || ')'
    end,
    coalesce(sum(m.cantidad), 0)::bigint,
    -- VALOR solo para tarifas fijas (y si todos los recibos tienen el mismo precio)
    case when f.monto_predeterminado is not null and count(distinct m.monto_unitario) = 1
         then max(m.monto_unitario) end::numeric,
    coalesce(sum(m.total), 0)::numeric
  from filas f
  left join public.movimientos m
         on m.categoria_id = f.id
        and (f.metodo is null or m.metodo = f.metodo)
        and m.fecha between p_desde and p_hasta
        and not m.anulado
  group by f.id, f.tipo, f.orden_fila, f.nombre, f.detalle, f.monto_predeterminado, f.metodo
  order by f.tipo, f.orden_fila, f.metodo nulls first;
$$;

revoke execute on function public.reporte_estado_resultados(date, date) from public, anon;
grant  execute on function public.reporte_estado_resultados(date, date) to authenticated;