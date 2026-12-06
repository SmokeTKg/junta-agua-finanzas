-- Habilita las actualizaciones en vivo (Supabase Realtime) de la tabla movimientos.
-- Así el resumen de todos los dispositivos se actualiza cuando alguien registra, edita o elimina.
alter publication supabase_realtime add table public.movimientos;
