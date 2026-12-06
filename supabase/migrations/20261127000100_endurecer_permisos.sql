-- =====================================================================
-- Endurecer permisos (revisión completa 2026-11-27)
-- Quita permisos que la app no usa. No cambia nada de lo que la app hace
-- y no borra nada.
-- =====================================================================

-- 1. Visitantes sin sesión (anon): ningún permiso sobre las tablas
revoke all on public.movimientos, public.perfiles, public.categorias from anon;

-- 2. Usuarios con sesión: sin permisos avanzados que la app nunca usa
revoke truncate, references, trigger on public.movimientos, public.perfiles, public.categorias from authenticated;

-- 3. Funciones internas: nadie las llama directamente
--    (crear_perfil_nuevo_usuario ya no se usa desde 2026-11-26: los perfiles se asignan a mano)
revoke execute on function public.proteger_movimiento() from public, anon;
revoke execute on function public.crear_perfil_nuevo_usuario() from public, anon, authenticated;
