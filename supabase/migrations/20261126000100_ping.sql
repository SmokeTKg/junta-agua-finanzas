-- Punto de control para UptimeRobot: mantiene activa la base de datos
-- (Supabase gratis pausa el proyecto tras 7 días sin actividad).
-- Solo responde 'ok'; no devuelve ningún dato de la junta.
--   URL del monitor: https://<proyecto>.supabase.co/rest/v1/rpc/ping?apikey=<clave publicable>
create or replace function public.ping()
returns text language sql stable security definer set search_path = public
as $$
  select case when exists (select 1 from public.categorias) then 'ok' else 'ok' end;
$$;

revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
