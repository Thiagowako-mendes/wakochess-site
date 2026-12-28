-- Contas, partidas e ranking de vitórias. O navegador nunca lê nem grava nestas tabelas:
-- tudo passa pela função "conta" (service_role), menos a lista pública ranking().
create table public.contas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  apelido text not null,
  apelido_chave text not null unique,          -- sem acento, maiúscula nem sinal: evita nomes quase iguais
  avatar text not null check (avatar ~ '^[a-z]{3,12}-[wb][PRNBQK]$'),
  oculta boolean not null default false,       -- moderação: some do ranking sem perder nada
  criada_em timestamptz not null default now(),
  apelido_em timestamptz not null default now()
);

-- liga a chave secreta do aparelho (resumo) à conta, para saber quem joga numa sala on-line
create table public.aparelhos (
  chave_hash text primary key,
  user_id uuid not null references public.contas on delete cascade
);
create index aparelhos_user on public.aparelhos (user_id);

create table public.partidas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.contas on delete cascade,
  modo text not null check (modo in ('ai', 'online')),
  nivel smallint, cor text,
  semente integer,                             -- sorteio do computador: o servidor refaz os lances dele
  sala text,                                   -- on-line: WK-XXXXX#partida
  adversario uuid,
  criada_em timestamptz not null default now(),
  comecou_em timestamptz, fim_em timestamptz,
  resultado text check (resultado in ('v', 'd', 'e')),
  lances text,
  conta boolean not null default false,        -- valeu para o ranking
  motivo text,                                 -- por que não valeu
  unique (sala, user_id)
);
create index partidas_user on public.partidas (user_id, fim_em);

-- vitórias somadas por período: 'G' (geral), 'M2026-12' (mês) e 'S2026-12-28' (semana, pela segunda-feira)
create table public.placar (
  user_id uuid not null references public.contas on delete cascade,
  periodo text not null,
  vitorias integer not null default 0,
  dificeis integer not null default 0,         -- desempate: vitórias no difícil e on-line
  ultima_em timestamptz not null default now(),
  primary key (user_id, periodo)
);
create index placar_ordem on public.placar (periodo, vitorias desc, dificeis desc, ultima_em);

alter table public.contas enable row level security;
alter table public.aparelhos enable row level security;
alter table public.partidas enable row level security;
alter table public.placar enable row level security;
-- sem policies de propósito
revoke all on public.contas, public.aparelhos, public.partidas, public.placar from anon, authenticated;
grant select, insert, update, delete on public.contas, public.aparelhos, public.partidas, public.placar to service_role;

-- semana de segunda a domingo e mês, no horário de Brasília
create function public.periodo_de(p text, quando timestamptz default now()) returns text
language sql stable set search_path = '' as $$
  select case p
    when 'semana' then 'S' || to_char(date_trunc('week', quando at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD')
    when 'mes' then 'M' || to_char(quando at time zone 'America/Sao_Paulo', 'YYYY-MM')
    else 'G' end $$;

-- lista pública: só posição, apelido, personagem e vitórias
create function public.ranking(p text default 'semana', limite integer default 50)
returns table (posicao bigint, apelido text, avatar text, vitorias integer)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by l.vitorias desc, l.dificeis desc, l.ultima_em, l.user_id), c.apelido, c.avatar, l.vitorias
  from public.placar l join public.contas c using (user_id)
  where l.periodo = public.periodo_de(p) and not c.oculta
  order by 1 limit least(greatest(coalesce(limite, 50), 1), 100) $$;

-- onde a pessoa está em cada ranking e quantas vitórias faltam para passar quem está logo acima
create function public.posicoes(quem uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(p, (
    select jsonb_build_object('posicao', n.acima + 1, 'vitorias', eu.vitorias, 'faltam', n.proximo - eu.vitorias + 1, 'alvo', n.alvo)
    from public.placar eu cross join lateral (
      select count(*) acima, min(o.vitorias) proximo,
        -- quem está logo acima, para a tela mostrar quem a pessoa vai passar
        (array_agg(jsonb_build_object('apelido', c.apelido, 'avatar', c.avatar, 'vitorias', o.vitorias) order by o.vitorias, o.dificeis, o.ultima_em desc, o.user_id desc))[1] alvo
      from public.placar o join public.contas c on c.user_id = o.user_id
      where o.periodo = eu.periodo and not c.oculta and o.user_id <> eu.user_id and (o.vitorias > eu.vitorias
        or o.vitorias = eu.vitorias and (o.dificeis > eu.dificeis or o.dificeis = eu.dificeis
          and (o.ultima_em < eu.ultima_em or o.ultima_em = eu.ultima_em and o.user_id < eu.user_id)))) n
    where eu.user_id = quem and eu.periodo = public.periodo_de(p)))
  from unnest(array['semana', 'mes', 'geral']) p $$;

-- Grava o fim de uma partida já conferida pela função "conta" e, se valer, soma a vitória.
-- motivo_previo: motivo encontrado na conferência (null = tudo certo até aqui).
create function public.registrar_partida(partida uuid, res text, txt text, motivo_previo text, dificil boolean) returns jsonb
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
  if g.fim_em is not null then return jsonb_build_object('conta', g.conta, 'motivo', g.motivo, 'hoje', hoje, 'repetida', true); end if;
  if res = 'v' and m is null then
    if hoje >= 5 then m := 'limite_dia';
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
  return jsonb_build_object('conta', vale, 'motivo', m, 'hoje', hoje);
end $$;

revoke execute on function public.periodo_de(text, timestamptz), public.ranking(text, integer), public.posicoes(uuid),
  public.registrar_partida(uuid, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.periodo_de(text, timestamptz), public.ranking(text, integer), public.posicoes(uuid),
  public.registrar_partida(uuid, text, text, text, boolean) to service_role;
grant execute on function public.ranking(text, integer) to anon, authenticated;
