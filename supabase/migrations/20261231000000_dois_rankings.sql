-- Dois rankings separados: on-line (principal) e contra o computador. Cada lista só mostra quem já tem o mínimo de vitórias.
-- O placar é refeito a partir das partidas já conferidas, então ninguém perde vitória: cada uma vai para o seu ranking.
alter table public.placar add column modo text not null default 'online' check (modo in ('ai', 'online'));
alter table public.placar drop constraint placar_pkey, add primary key (user_id, modo, periodo);
drop index public.placar_ordem;
create index placar_ordem on public.placar (modo, periodo, vitorias desc, dificeis desc, ultima_em);

delete from public.placar;
insert into public.placar (user_id, modo, periodo, vitorias, dificeis, ultima_em)
  select g.user_id, g.modo, public.periodo_de(p, g.fim_em), count(*), count(*) filter (where g.modo = 'online' or g.nivel = 3), max(g.fim_em)
  from public.partidas g cross join unnest(array['semana', 'mes', 'geral']) p
  where g.conta group by 1, 2, 3;

-- Vitórias para entrar em cada lista. Ao mudar, trocar também o texto em index.html e ranking/index.html.
create function public.minimo_do_ranking(p text) returns integer language sql immutable set search_path = '' as $$
  select case p when 'semana' then 5 when 'mes' then 10 else 20 end $$;

drop function public.ranking(text, integer);
-- lista pública: posição, apelido, personagem, vitórias no período e o total, que dá o nível (Peão a Rei)
create function public.ranking(p text default 'semana', limite integer default 50, m text default 'online')
returns table (posicao bigint, apelido text, avatar text, vitorias integer, total integer)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by l.vitorias desc, l.dificeis desc, l.ultima_em, l.user_id), c.apelido, c.avatar, l.vitorias,
    (select t.vitorias from public.placar t where t.user_id = l.user_id and t.modo = l.modo and t.periodo = 'G')
  from public.placar l join public.contas c using (user_id)
  where l.modo = m and l.periodo = public.periodo_de(p) and l.vitorias >= public.minimo_do_ranking(p) and not c.oculta
  order by 1 limit least(greatest(coalesce(limite, 50), 1), 100) $$;

-- {online: {semana, mes, geral, total}, ai: {...}}. Abaixo do mínimo: posicao nula e faltam = vitórias para entrar na lista.
create or replace function public.posicoes(quem uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(md, (
    select jsonb_object_agg(p, case when coalesce(eu.vitorias, 0) < public.minimo_do_ranking(p)
      then jsonb_build_object('posicao', null, 'vitorias', coalesce(eu.vitorias, 0), 'minimo', public.minimo_do_ranking(p), 'faltam', public.minimo_do_ranking(p) - coalesce(eu.vitorias, 0), 'alvo', null)
      else (
        select jsonb_build_object('posicao', count(*) + 1, 'vitorias', eu.vitorias, 'minimo', public.minimo_do_ranking(p), 'faltam', min(o.vitorias) - eu.vitorias + 1,
          -- quem está logo acima, para a tela mostrar quem a pessoa vai passar
          'alvo', (array_agg(jsonb_build_object('apelido', c.apelido, 'avatar', c.avatar, 'vitorias', o.vitorias) order by o.vitorias, o.dificeis, o.ultima_em desc, o.user_id desc))[1])
        from public.placar o join public.contas c on c.user_id = o.user_id
        where o.modo = md and o.periodo = eu.periodo and not c.oculta and o.user_id <> eu.user_id and (o.vitorias > eu.vitorias
          or o.vitorias = eu.vitorias and (o.dificeis > eu.dificeis or o.dificeis = eu.dificeis
            and (o.ultima_em < eu.ultima_em or o.ultima_em = eu.ultima_em and o.user_id < eu.user_id)))) end)
      || jsonb_build_object('total', coalesce((select vitorias from public.placar where user_id = quem and modo = md and periodo = 'G'), 0))
    from unnest(array['semana', 'mes', 'geral']) p
    left join public.placar eu on eu.user_id = quem and eu.modo = md and eu.periodo = public.periodo_de(p)))
  from unnest(array['online', 'ai']) md $$;

-- igual à anterior, com o limite do dia e o placar de cada modo separados
create or replace function public.registrar_partida(partida uuid, res text, txt text, motivo_previo text, dificil boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g public.partidas; hoje integer; m text := motivo_previo; vale boolean;
  dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  select * into g from public.partidas where id = partida;
  if g.id is null then return null; end if;
  -- uma partida por vez de cada pessoa, para o limite do dia não ser furado com pedidos ao mesmo tempo
  perform pg_advisory_xact_lock(hashtextextended(g.user_id::text, 0));
  select * into g from public.partidas where id = partida;
  select count(*) into hoje from public.partidas where user_id = g.user_id and modo = g.modo and conta and fim_em >= dia;
  if g.fim_em is not null then return jsonb_build_object('conta', g.conta, 'motivo', g.motivo, 'hoje', hoje, 'limite', public.limite_do_dia(), 'repetida', true); end if;
  if res = 'v' and m is null then
    if hoje >= public.limite_do_dia() then m := 'limite_dia';
    elsif g.modo = 'online' and (select count(*) from public.partidas where user_id = g.user_id and adversario = g.adversario and conta and fim_em >= dia) >= 2 then m := 'mesmo_adversario';
    elsif g.modo = 'ai' and exists (select 1 from public.partidas where user_id = g.user_id and conta and lances = txt) then m := 'partida_repetida';
    end if;
  end if;
  vale := res = 'v' and m is null;
  update public.partidas set fim_em = now(), resultado = res, lances = txt, conta = vale, motivo = m where id = partida;
  if vale then
    insert into public.placar as l (user_id, modo, periodo, vitorias, dificeis, ultima_em)
      select g.user_id, g.modo, public.periodo_de(p), 1, dificil::int, now() from unnest(array['semana', 'mes', 'geral']) p
      on conflict (user_id, modo, periodo) do update set vitorias = l.vitorias + 1, dificeis = l.dificeis + excluded.dificeis, ultima_em = now();
    hoje := hoje + 1;
  end if;
  return jsonb_build_object('conta', vale, 'motivo', m, 'hoje', hoje, 'limite', public.limite_do_dia());
end $$;

revoke execute on function public.minimo_do_ranking(text), public.ranking(text, integer, text) from public, anon, authenticated;
grant execute on function public.minimo_do_ranking(text) to service_role;
grant execute on function public.ranking(text, integer, text) to anon, authenticated, service_role;
