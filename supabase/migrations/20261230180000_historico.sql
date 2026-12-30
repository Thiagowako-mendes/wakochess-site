-- Histórico do assinante guardado na conta (pedido do Wako em 29/12/2026), para aparecer em qualquer aparelho.
-- O navegador só passa pelas duas funções. Só guarda e só lê quem tem acesso '*' valendo (tabela "acessos").
-- Assinatura vencida: nada é apagado; volta a aparecer se a pessoa assinar de novo. Conta apagada: some junto.
create table public.historico (
  user_id uuid not null references auth.users (id) on delete cascade,
  id bigint not null,                    -- hora em que a partida começou, em milissegundos
  jogo jsonb not null,                   -- lances em texto, resultado, modo, nível, lado e cenário
  primary key (user_id, id)
);
create index historico_sala on public.historico (user_id, (jogo ->> 'sala')) where jogo ? 'sala';
alter table public.historico enable row level security;
-- sem policies de propósito
revoke all on public.historico from anon, authenticated;
grant select, insert, update, delete on public.historico to service_role;

create function public.tem_assinatura() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.acessos where user_id = (select auth.uid()) and cenario = '*' and (ate is null or ate > now())) $$;

-- Guarda até 50 partidas por vez. Devolve -1 para quem não assina. Partida estranha é ignorada.
create function public.guardar_historico(jogos jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); j jsonb; n integer := 0; i bigint; igual bigint; limpo jsonb;
begin
  if eu is null or not public.tem_assinatura() then return -1; end if;
  if jsonb_typeof(jogos) is distinct from 'array' or jsonb_array_length(jogos) > 50 then raise exception 'pedido_invalido' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(eu::text, 2));
  for j in select value from jsonb_array_elements(jogos) loop
    continue when coalesce(j ->> 'id', '') !~ '^1[0-9]{12}$'
      or coalesce(j ->> 'mode', '') not in ('ai', 'online', '2p')
      or length(coalesce(j ->> 'u', '')) not between 4 and 6000
      or j ->> 'u' !~ '^[a-h][1-8][a-h][1-8][A-Za-z]?( [a-h][1-8][a-h][1-8][A-Za-z]?)*$';
    i := (j ->> 'id')::bigint;
    limpo := jsonb_strip_nulls(jsonb_build_object(
      'mode', j ->> 'mode', 'u', j ->> 'u',
      'lvl', case when j ->> 'lvl' ~ '^[1-9]$' then (j ->> 'lvl')::int end,
      'me', case when j ->> 'me' in ('w', 'b') then j ->> 'me' end,
      'board', case when j ->> 'board' ~ '^[a-z0-9]{1,20}$' then j ->> 'board' end,
      'sala', case when j ->> 'sala' ~ '^[A-Z0-9#-]{3,30}$' then j ->> 'sala' end,
      'res', case when j #>> '{res,t}' ~ '^[a-z0-9_]{1,20}$' then jsonb_build_object('t', j #>> '{res,t}',
        'w', case when j #>> '{res,w}' in ('w', 'b') then j #>> '{res,w}' end) end));
    -- a mesma partida on-line vista em dois aparelhos é uma só (o código da sala pode voltar a ser sorteado meses depois)
    if limpo ? 'sala' then
      select h.id into igual from public.historico h where h.user_id = eu and h.jogo ? 'sala' and h.jogo ->> 'sala' = limpo ->> 'sala' and abs(h.id - i) < 691200000 limit 1;
      i := coalesce(igual, i);
    end if;
    -- partida terminada não volta a ficar sem resultado
    insert into public.historico as h (user_id, id, jogo) values (eu, i, limpo)
      on conflict (user_id, id) do update set jogo = excluded.jogo where excluded.jogo ? 'res' or not h.jogo ? 'res';
    n := n + 1;
  end loop;
  -- teto contra abuso: ficam as 10 mil mais novas (perto de 10 por dia durante quase 3 anos)
  delete from public.historico h where h.user_id = eu and h.id <= (select x.id from public.historico x where x.user_id = eu order by x.id desc offset 10000 limit 1);
  return n;
end $$;

-- As partidas da pessoa, das mais novas para as mais antigas, 100 por vez
create function public.meu_historico(antes bigint default null) returns table (id bigint, jogo jsonb)
language sql stable security definer set search_path = '' as $$
  select h.id, h.jogo from public.historico h
  where h.user_id = (select auth.uid()) and (antes is null or h.id < antes) and public.tem_assinatura()
  order by h.id desc limit 100 $$;

revoke execute on function public.tem_assinatura(), public.guardar_historico(jsonb), public.meu_historico(bigint) from public, anon, authenticated;
grant execute on function public.guardar_historico(jsonb), public.meu_historico(bigint) to authenticated;
