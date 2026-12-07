-- Políticas RLS por operación y solo para `authenticated` (antes había una `for all` por tabla, sin rol).
-- El efecto es el mismo (cada persona solo ve y toca sus filas), pero ahora los anónimos ni siquiera evalúan la política.

drop policy "Cada usuario gestiona su bóveda" on public.bovedas;
create policy "Cada usuario lee su bóveda" on public.bovedas
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Cada usuario crea su bóveda" on public.bovedas
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Cada usuario actualiza su bóveda" on public.bovedas
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Cada usuario borra su bóveda" on public.bovedas
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Tablas antiguas en claro: solo se leen para migrar a la bóveda y luego se borran
drop policy "Cada usuario gestiona sus movimientos" on public.movimientos;
create policy "Cada usuario lee sus movimientos antiguos" on public.movimientos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Cada usuario borra sus movimientos antiguos" on public.movimientos
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy "Cada usuario gestiona su patrimonio" on public.patrimonio;
create policy "Cada usuario lee su patrimonio antiguo" on public.patrimonio
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Cada usuario borra su patrimonio antiguo" on public.patrimonio
  for delete to authenticated using ((select auth.uid()) = user_id);
