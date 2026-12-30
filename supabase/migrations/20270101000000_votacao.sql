-- Votação do próximo mundo (aprovada pelo Wako em 30/12/2026): quem assina escolhe qual mundo ganha animação primeiro.
-- O navegador só passa por votacao() e votar(), que nunca devolvem contagem: o número de assinantes não pode aparecer.
-- Quem cuida da rodada usa o SQL Editor:
--   select public.abrir_votacao();            abre com os mundos que ainda não venceram (ou abrir_votacao('{gelo,ceu}'))
--   select * from public.placar_da_votacao(); votos de cada mundo, só para o Wako
--   select public.encerrar_votacao();         fecha e guarda os 3 mais pedidos (empate no 1º lugar: encerrar_votacao('gelo'))
create table public.votacoes (
  id integer generated always as identity primary key,
  opcoes text[] not null check (cardinality(opcoes) between 2 and 20),
  aberta_em timestamptz not null default now(),
  fechada_em timestamptz,
  mais_pedidos text[] not null default '{}'   -- até 3, na ordem; o primeiro é o próximo a ser animado
);
create unique index votacoes_uma_aberta on public.votacoes ((true)) where fechada_em is null;
create table public.votos (
  rodada integer not null references public.votacoes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  mundo text not null,
  em timestamptz not null default now(),
  primary key (rodada, user_id)
);
create index votos_da_pessoa on public.votos (user_id);
alter table public.votacoes enable row level security;
alter table public.votos enable row level security;
-- sem policies de propósito
revoke all on public.votacoes, public.votos from anon, authenticated;
grant select, insert, update, delete on public.votacoes, public.votos to service_role;

-- A última rodada, o voto da própria pessoa e se ela pode votar. Sem rodada, devolve null.
create function public.votacao() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rodada', r.id, 'aberta', r.fechada_em is null, 'opcoes', r.opcoes, 'mais_pedidos', r.mais_pedidos,
    'meu', (select v.mundo from public.votos v where v.rodada = r.id and v.user_id = (select auth.uid())),
    'assina', public.tem_assinatura())
  from public.votacoes r order by r.id desc limit 1 $$;

-- Um voto por assinante; votar de novo troca o voto. A rodada fica presa até o voto entrar, para não fechar no meio.
create function public.votar(rodada integer, mundo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); r public.votacoes;
begin
  if eu is null or not public.tem_assinatura() then return jsonb_build_object('erro', 'nao_assina'); end if;
  select * into r from public.votacoes v where v.id = votar.rodada for share;
  if r.id is null or r.fechada_em is not null then return jsonb_build_object('erro', 'fechada'); end if;
  if votar.mundo is null or votar.mundo <> all (r.opcoes) then return jsonb_build_object('erro', 'mundo'); end if;
  insert into public.votos as v (rodada, user_id, mundo) values (r.id, eu, votar.mundo)
    on conflict on constraint votos_pkey do update set mundo = excluded.mundo, em = now() where v.mundo <> excluded.mundo;
  return public.votacao();
end $$;

create function public.placar_da_votacao(qual integer default null) returns table (mundo text, votos bigint)
language sql stable set search_path = '' as $$
  select o.k, count(v.user_id) from public.votacoes r cross join lateral unnest(r.opcoes) o(k)
    left join public.votos v on v.rodada = r.id and v.mundo = o.k
  where r.id = coalesce(qual, (select max(id) from public.votacoes)) group by o.k order by 2 desc, 1 $$;

create function public.abrir_votacao(mundos text[] default null) returns integer
language plpgsql set search_path = '' as $$
declare n integer; todos text[] := '{coliseu,floresta,castelo,fortaleza,cristal,gelo,industria,ceu,deserto,pantano,japao,esgoto}';
begin
  if exists (select 1 from public.votacoes where fechada_em is null) then raise exception 'já existe uma rodada aberta'; end if;
  if not coalesce(mundos, todos) <@ todos or cardinality(mundos) <> (select count(distinct k) from unnest(mundos) k) then raise exception 'mundo desconhecido ou repetido'; end if;
  insert into public.votacoes (opcoes) values (coalesce(mundos,
    array(select k from unnest(todos) with ordinality t(k, i) where k not in (select mais_pedidos[1] from public.votacoes where mais_pedidos <> '{}') order by i))) returning id into n;
  return n;
end $$;

-- Empate no primeiro lugar quem decide é o Wako. Nos outros, fica na frente quem chegou primeiro àquele número de votos.
create function public.encerrar_votacao(escolhido text default null) returns text[]
language plpgsql set search_path = '' as $$
declare r integer; ponta text[]; top text[];
begin
  select id into r from public.votacoes where fechada_em is null for update;
  if r is null then raise exception 'não há rodada aberta'; end if;
  select array_agg(mundo order by mundo) into ponta from (select mundo, rank() over (order by count(*) desc) p from public.votos where rodada = r group by mundo) x where p = 1;
  if ponta is null then raise exception 'ninguém votou ainda'; end if;
  if escolhido is not null and escolhido <> all (ponta) then raise exception 'só dá para escolher entre os empatados: %', ponta; end if;
  if cardinality(ponta) > 1 and escolhido is null then raise exception 'empate no primeiro lugar: %', ponta; end if;
  top := array(select mundo from public.votos where rodada = r group by mundo order by mundo is not distinct from escolhido desc, count(*) desc, max(em), mundo limit 3);
  update public.votacoes set fechada_em = now(), mais_pedidos = top where id = r;
  return top;
end $$;

revoke execute on function public.votacao(), public.votar(integer, text), public.placar_da_votacao(integer), public.abrir_votacao(text[]), public.encerrar_votacao(text) from public, anon, authenticated;
grant execute on function public.votacao() to anon, authenticated;
grant execute on function public.votar(integer, text) to authenticated;
grant execute on function public.placar_da_votacao(integer), public.abrir_votacao(text[]), public.encerrar_votacao(text) to service_role;
