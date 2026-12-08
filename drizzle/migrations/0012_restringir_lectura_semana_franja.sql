create or replace function public.franja_visible_equipo(_franja uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from turno t join franja f on f.id = t.franja_id join semana s on s.id = f.semana_id
    where t.franja_id = _franja and t.persona_id = persona_actual() and s.publicada_en is not null
  )
$$;
revoke execute on function public.franja_visible_equipo(uuid) from public, anon;
grant execute on function public.franja_visible_equipo(uuid) to authenticated, service_role;

drop policy if exists "leer" on public.semana;
create policy "staff o publicadas" on public.semana for select to authenticated
  using (public.es_staff() or publicada_en is not null);

drop policy if exists "leer" on public.franja;
create policy "staff o propias" on public.franja for select to authenticated
  using (public.es_staff() or public.franja_visible_equipo(id));