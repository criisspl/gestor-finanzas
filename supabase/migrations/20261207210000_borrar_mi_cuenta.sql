-- Borrar la propia cuenta desde la app (lo exigen Google Play y la App Store).
-- Borra al usuario de auth.users; sus filas de bovedas, movimientos y patrimonio caen por `on delete cascade`.
-- security definer porque `authenticated` no puede tocar auth.users; solo borra a quien llama.
create function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Hace falta iniciar sesión' using errcode = '42501';
  end if;
  delete from auth.users where id = yo;
end;
$$;

revoke execute on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;
