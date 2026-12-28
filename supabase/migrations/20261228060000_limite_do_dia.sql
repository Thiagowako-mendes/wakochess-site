-- Quantas partidas valem por dia (ranking e, depois, as 300 partidas que abrem um cenário).
-- Este é o único número que manda. Ao mudar, trocar também o texto em index.html e ranking/index.html.
create function public.limite_do_dia() returns integer language sql immutable set search_path = '' as $$ select 10 $$;
revoke execute on function public.limite_do_dia() from public, anon, authenticated;
grant execute on function public.limite_do_dia() to service_role;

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
  select count(*) into hoje from public.partidas where user_id = g.user_id and conta and fim_em >= dia;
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
    insert into public.placar as l (user_id, periodo, vitorias, dificeis, ultima_em)
      select g.user_id, public.periodo_de(p), 1, dificil::int, now() from unnest(array['semana', 'mes', 'geral']) p
      on conflict (user_id, periodo) do update set vitorias = l.vitorias + 1, dificeis = l.dificeis + excluded.dificeis, ultima_em = now();
    hoje := hoje + 1;
  end if;
  return jsonb_build_object('conta', vale, 'motivo', m, 'hoje', hoje, 'limite', public.limite_do_dia());
end $$;
