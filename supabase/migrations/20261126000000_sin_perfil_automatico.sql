-- Solo quien tenga perfil asignado por el administrador puede ver datos.
-- Los usuarios nuevos ya NO reciben perfil automático: si alguien se registra
-- por su cuenta, la app le muestra "Usuario sin perfil" y no ve nada.
drop trigger if exists on_auth_user_created on auth.users;

-- Para dar acceso a un usuario (crearlo antes en Authentication → Users → Add user),
-- ejecutar en el SQL Editor cambiando el correo, el nombre y el rol:
--
--   insert into public.perfiles (id, nombre, rol)
--   select id, 'Nombre del presidente', 'admin'
--   from auth.users where email = 'correo@ejemplo.com'
--   on conflict (id) do update set nombre = excluded.nombre, rol = excluded.rol;
