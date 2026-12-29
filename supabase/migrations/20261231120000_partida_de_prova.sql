-- Quem joga grátis pode jogar UMA partida em cada cenário novo (Wako, 29/12/2026). Assinante joga sem limite.
-- A partida de prova é uma linha de origem 'prova' em acessos: a chave (pessoa, cenário, origem) garante que é uma só.
alter table public.acessos drop constraint acessos_origem_check;
alter table public.acessos add constraint acessos_origem_check check (origem in ('assinatura', 'premio', 'cortesia', 'prova'));

-- cenários que dão partida de prova; cenário novo entra aqui e em liberados.js (WAKO_PREMIO)
create function public.cenarios_de_prova() returns text[] language sql immutable set search_path = '' as $$ select array['selva'] $$;

-- Os acessos da própria pessoa. A prova já usada também aparece (com a data vencida), para o jogo saber que não há outra.
drop function public.meus_cenarios();
create function public.meus_cenarios() returns table (cenario text, ate timestamptz, prova boolean)
language sql stable security definer set search_path = '' as $$
  select a.cenario, case when bool_or(a.ate is null) then null else max(a.ate) end, bool_and(a.origem = 'prova')
  from public.acessos a
  where a.user_id = (select auth.uid()) and (a.ate is null or a.ate > now() or a.origem = 'prova')
  group by a.cenario
$$;

-- Começa a partida de prova. Vale até a partida acabar ou por 4 horas, o que vier antes.
create function public.comecar_prova(k text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare fim timestamptz;
begin
  if auth.uid() is null or not k = any (public.cenarios_de_prova()) then return null; end if;
  insert into public.acessos (user_id, cenario, ate, origem) values (auth.uid(), k, now() + interval '4 hours', 'prova')
    on conflict (user_id, cenario, origem) do nothing;
  select a.ate into fim from public.acessos a where a.user_id = auth.uid() and a.cenario = k and a.origem = 'prova' and a.ate > now();
  return fim; -- vazio: já usou
end $$;

create function public.encerrar_prova(k text) returns void
language sql security definer set search_path = '' as $$
  update public.acessos set ate = now() where user_id = (select auth.uid()) and cenario = k and origem = 'prova' and ate > now()
$$;

revoke execute on function public.cenarios_de_prova(), public.meus_cenarios(), public.comecar_prova(text), public.encerrar_prova(text) from public, anon, authenticated;
grant execute on function public.meus_cenarios(), public.comecar_prova(text), public.encerrar_prova(text) to authenticated;
