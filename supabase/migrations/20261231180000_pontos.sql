-- Pontos que abrem cenário novo para quem joga grátis (Wako, 29/12/2026): 300 pontos abrem um cenário de vez.
-- Sem limite por dia. Valem as regras contra trapaça do ranking: 15 lances ou mais, sem Voltar nem Dica, partida conferida
-- e até 2 partidas por dia contra a mesma pessoa. Contam as partidas jogadas depois desta migration.
alter table public.partidas add column pontos numeric(3,1) not null default 0;

-- Estes são os únicos números que mandam
create function public.pontos_do_resultado(modo text, nivel integer, res text) returns numeric language sql immutable set search_path = '' as $$
  select case when res = 'e' then 0.5 when res <> 'v' then 0 when modo = 'online' then 3 when nivel in (1, 2, 3) then nivel else 0 end $$;
create function public.pontos_do_cenario() returns integer language sql immutable set search_path = '' as $$ select 300 $$;

-- {pontos: 41.5, meta: 300, cenario: 'selva'}. Cada cenário aberto gasta 300. cenario vazio = não há outro para abrir.
create function public.pontos(quem uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('meta', public.pontos_do_cenario(),
    'pontos', coalesce((select sum(g.pontos) from public.partidas g where g.user_id = quem), 0)
      - public.pontos_do_cenario() * (select count(*) from public.acessos a where a.user_id = quem and a.origem = 'premio'),
    'cenario', (select k from unnest(public.cenarios_de_prova()) with ordinality c(k, n)
      where not exists (select 1 from public.acessos a where a.user_id = quem and a.cenario = c.k and a.origem = 'premio') order by n limit 1)) $$;

-- igual à anterior, e soma os pontos
create or replace function public.registrar_partida(partida uuid, res text, txt text, motivo_previo text, dificil boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g public.partidas; hoje integer; m text := motivo_previo; vale boolean; pts numeric := 0; p jsonb; abriu text;
  dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  select * into g from public.partidas where id = partida;
  if g.id is null then return null; end if;
  -- uma partida por vez de cada pessoa, para o limite do dia não ser furado com pedidos ao mesmo tempo
  perform pg_advisory_xact_lock(hashtextextended(g.user_id::text, 0));
  select * into g from public.partidas where id = partida;
  select count(*) into hoje from public.partidas where user_id = g.user_id and modo = g.modo and conta and fim_em >= dia;
  if g.fim_em is not null then return jsonb_build_object('conta', g.conta, 'motivo', g.motivo, 'hoje', hoje, 'limite', public.limite_do_dia(), 'repetida', true, 'ganhou', g.pontos); end if;

  -- pontos: o limite de vitórias do ranking não vale aqui
  if motivo_previo is null
    and not (g.modo = 'online' and (g.adversario is null or (select count(*) from public.partidas where user_id = g.user_id and adversario = g.adversario and pontos > 0 and fim_em >= dia) >= 2))
    and not (g.modo = 'ai' and exists (select 1 from public.partidas where user_id = g.user_id and (conta or pontos > 0) and lances = txt))
  then pts := public.pontos_do_resultado(g.modo, g.nivel, res); end if;

  if res = 'v' and m is null then
    if hoje >= public.limite_do_dia() then m := 'limite_dia';
    elsif g.modo = 'online' and (select count(*) from public.partidas where user_id = g.user_id and adversario = g.adversario and conta and fim_em >= dia) >= 2 then m := 'mesmo_adversario';
    elsif g.modo = 'ai' and exists (select 1 from public.partidas where user_id = g.user_id and (conta or pontos > 0) and lances = txt) then m := 'partida_repetida';
    end if;
  end if;
  vale := res = 'v' and m is null;
  update public.partidas set fim_em = now(), resultado = res, lances = txt, conta = vale, motivo = m, pontos = pts where id = partida;
  if vale then
    insert into public.placar as l (user_id, modo, periodo, vitorias, dificeis, ultima_em)
      select g.user_id, g.modo, public.periodo_de(x), 1, dificil::int, now() from unnest(array['semana', 'mes', 'geral']) x
      on conflict (user_id, modo, periodo) do update set vitorias = l.vitorias + 1, dificeis = l.dificeis + excluded.dificeis, ultima_em = now();
    hoje := hoje + 1;
  end if;
  if pts > 0 then
    p := public.pontos(g.user_id);
    if p ->> 'cenario' is not null and (p ->> 'pontos')::numeric >= (p ->> 'meta')::numeric then
      abriu := p ->> 'cenario';
      insert into public.acessos (user_id, cenario, ate, origem) values (g.user_id, abriu, null, 'premio') on conflict do nothing;
    end if;
  end if;
  return jsonb_build_object('conta', vale, 'motivo', m, 'hoje', hoje, 'limite', public.limite_do_dia(), 'ganhou', pts, 'abriu', abriu);
end $$;

revoke execute on function public.pontos_do_resultado(text, integer, text), public.pontos_do_cenario(), public.pontos(uuid) from public, anon, authenticated;
grant execute on function public.pontos_do_resultado(text, integer, text), public.pontos_do_cenario(), public.pontos(uuid) to service_role;
