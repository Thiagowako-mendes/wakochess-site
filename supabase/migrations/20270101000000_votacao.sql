-- Votação do próximo mundo (aprovada pelo Wako em 30/12/2026): quem assina escolhe qual mundo ganha animação primeiro.
-- O navegador só passa por votacao() e votar(), que nunca devolvem contagem: o número de assinantes não pode aparecer.
-- Quem cuida da rodada usa o SQL Editor:
--   select public.abrir_votacao();              abre na próxima sexta, às 19h de Brasília, com os mundos que ainda não venceram
--   select public.abrir_votacao(null, now());   abre agora (no lugar do null vale uma lista: '{gelo,ceu}')
--   select public.abrir_votacao(null, now(), 'Qual peça vem primeiro?', '{"torre":{"nome":"Torre","texto":"…","img":"img/x.webp"}, …}');   outro tema
--   select * from public.placar_da_votacao();   votos de cada mundo, só para o Wako
--   select public.encerrar_votacao();           fecha antes da hora
-- Calendário (Wako, 30/12/2026): abre na sexta às 19h e fecha na sexta seguinte às 19h em ponto, com o resultado na hora. Fecha sozinha.
--   update public.votacoes set sem_podio = '0' where fechada_em is null;   mostra o pódio ao vivo até o fim (o normal é esconder no último dia)
-- Empate em primeiro lugar: mais um dia, só entre os empatados (sábado às 19h).
create table public.votacoes (
  id integer generated always as identity primary key,
  opcoes text[] not null check (cardinality(opcoes) between 2 and 20),
  pergunta text,                              -- vazio = qual mundo é animado primeiro
  fichas jsonb,                               -- outro tema (peça, ataque, melhor luta): {"chave":{"nome":…,"sub":…,"texto":…,"img":"img/arquivo.webp"}}
  check ((pergunta is null) = (fichas is null)),
  aberta_em timestamptz not null,
  fecha_em timestamptz not null,              -- até quando dá para votar; o desempate empurra um dia
  resultado_em timestamptz not null,          -- quando o pódio aparece na página
  sem_podio interval not null default '24 hours', -- no último dia o pódio ao vivo some, até sair o resultado (Wako, 30/12/2026)
  fechada_em timestamptz,
  empatados text[] not null default '{}',     -- empate em primeiro lugar: só estes seguem na disputa
  mais_pedidos text[] not null default '{}'   -- até 3, na ordem; o primeiro é o próximo a ser animado
);
create unique index votacoes_uma_aberta on public.votacoes ((true)) where fechada_em is null;
create table public.votos (
  rodada integer not null references public.votacoes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  mundo text not null,
  em timestamptz not null default now(),
  desempate text,                             -- voto do dia a mais; o da rodada fica guardado para o 2º e o 3º lugar
  desempate_em timestamptz,
  primary key (rodada, user_id)
);
create index votos_da_pessoa on public.votos (user_id);
alter table public.votacoes enable row level security;
alter table public.votos enable row level security;
-- sem policies de propósito
revoke all on public.votacoes, public.votos from anon, authenticated;
grant select, insert, update, delete on public.votacoes, public.votos to service_role;

-- Voto que vale no desempate: o do dia a mais ou, se a pessoa não mexeu, o da rodada, quando é de um dos empatados.
create function public.voto_no_desempate(v public.votos, empatados text[]) returns text
language sql immutable set search_path = '' as $$ select coalesce(v.desempate, case when v.mundo = any (empatados) then v.mundo end) $$;

-- Os 3 primeiros até agora, só com o nome. A ordem sai só dos votos, sem escolha manual (Wako, 30/12/2026):
-- primeiro o desempate, se houve, depois os votos da rodada. Se ainda empatar, na frente quem chegou primeiro àquele número.
create function public.podio_da_votacao(r public.votacoes) returns text[]
language sql stable set search_path = '' as $$
  select array(select o.k from unnest(r.opcoes) o(k)
      cross join lateral (select count(*) n, max(v.em) em from public.votos v where v.rodada = r.id and v.mundo = o.k) a
      cross join lateral (select count(*) n, max(coalesce(v.desempate_em, v.em)) em from public.votos v where v.rodada = r.id and public.voto_no_desempate(v, r.empatados) = o.k) d
    where a.n > 0 order by o.k = any (r.empatados) desc, d.n desc, d.em, a.n desc, a.em, o.k limit 3) $$;

create function public.fechar_votacao(qual integer) returns text[]
language sql set search_path = '' as $$
  update public.votacoes r set fechada_em = now(), mais_pedidos = public.podio_da_votacao(r)
  where r.id = qual and r.fechada_em is null returning mais_pedidos $$;

-- Acabou o prazo: a primeira visita à página fecha a rodada ou, no empate em primeiro lugar, abre o dia a mais.
create function public.apurar_votacao() returns void
language plpgsql set search_path = '' as $$
declare r public.votacoes; e text[]; fim timestamptz;
begin
  if not exists (select 1 from public.votacoes where fechada_em is null and fecha_em <= now()) then return; end if;
  select * into r from public.votacoes where fechada_em is null and fecha_em <= now() for update;
  if r.id is null then return; end if;
  e := array(select mundo from (select mundo, rank() over (order by count(*) desc) p from public.votos where rodada = r.id group by mundo) t where p = 1 order by mundo);
  if cardinality(e) > 1 and r.empatados = '{}' then
    -- se ninguém abriu a página por horas, o dia a mais conta a partir de agora
    fim := case when now() < r.fecha_em + interval '6 hours' then r.fecha_em else now() end + interval '1 day';
    update public.votacoes set empatados = e, fecha_em = fim, resultado_em = fim + (r.resultado_em - r.fecha_em) where id = r.id;
  else perform public.fechar_votacao(r.id); end if;
end $$;

-- A última rodada, o voto da própria pessoa e se ela pode votar. Sem rodada, devolve null. No desempate, só os empatados.
-- "agora" é a hora do servidor, para o cronômetro não depender do relógio do aparelho. O pódio só sai na hora marcada.
create function public.votacao() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.apurar_votacao();
  return (select jsonb_build_object(
    'segredo', r.fechada_em is null and now() >= r.fecha_em - r.sem_podio,
    -- pódio ao vivo (Wako, 30/12/2026): sem votos nem porcentagem, e só com 3 mundos votados, para não mostrar que há poucos votos
    'parcial', case when r.fechada_em is null and now() >= r.aberta_em and now() < r.fecha_em - r.sem_podio and cardinality(p.k) = 3 then p.k[1:case when r.empatados = '{}' then 3 else cardinality(r.empatados) end] else '{}' end,
    'rodada', r.id, 'aberta', r.fechada_em is null and r.aberta_em <= now(), 'desempate', r.empatados <> '{}',
    'agora', now(), 'abre_em', r.aberta_em, 'fecha_em', r.fecha_em, 'resultado_em', r.resultado_em,
    'pergunta', r.pergunta, 'fichas', r.fichas,
    'mais_pedidos', case when r.resultado_em <= now() then r.mais_pedidos else '{}' end,
    'opcoes', case when r.empatados = '{}' then r.opcoes else r.empatados end,
    'meu', (select case when r.empatados = '{}' then v.mundo else public.voto_no_desempate(v, r.empatados) end
      from public.votos v where v.rodada = r.id and v.user_id = (select auth.uid())),
    'assina', public.tem_assinatura())
  from (select * from public.votacoes order by id desc limit 1) u, public.votacoes r, lateral (select public.podio_da_votacao(r) k) p where r.id = u.id);
end $$;

-- Um voto por assinante; votar de novo troca o voto. A rodada fica presa até o voto entrar, para não fechar no meio.
create function public.votar(rodada integer, mundo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); r public.votacoes;
begin
  if eu is null or not public.tem_assinatura() then return jsonb_build_object('erro', 'nao_assina'); end if;
  select * into r from public.votacoes v where v.id = votar.rodada for share;
  if r.id is null or r.fechada_em is not null or now() < r.aberta_em or now() >= r.fecha_em then return jsonb_build_object('erro', 'fechada'); end if;
  if votar.mundo is null or votar.mundo <> all (case when r.empatados = '{}' then r.opcoes else r.empatados end) then return jsonb_build_object('erro', 'mundo'); end if;
  if r.empatados = '{}' then
    insert into public.votos as v (rodada, user_id, mundo) values (r.id, eu, votar.mundo)
      on conflict on constraint votos_pkey do update set mundo = excluded.mundo, em = now() where v.mundo <> excluded.mundo;
  else
    insert into public.votos as v (rodada, user_id, mundo, desempate, desempate_em) values (r.id, eu, votar.mundo, votar.mundo, now())
      on conflict on constraint votos_pkey do update set desempate = excluded.desempate, desempate_em = now()
      where public.voto_no_desempate(v, r.empatados) is distinct from excluded.desempate;
  end if;
  return public.votacao();
end $$;

create function public.placar_da_votacao(qual integer default null) returns table (mundo text, votos bigint, desempate bigint)
language sql stable set search_path = '' as $$
  select o.k, (select count(*) from public.votos v where v.rodada = r.id and v.mundo = o.k),
    case when o.k = any (r.empatados) then (select count(*) from public.votos v where v.rodada = r.id and public.voto_no_desempate(v, r.empatados) = o.k) end
  from public.votacoes r cross join lateral unnest(r.opcoes) o(k)
  where r.id = coalesce(qual, (select max(id) from public.votacoes)) order by 3 desc nulls last, 2 desc, 1 $$;

create function public.abrir_votacao(mundos text[] default null, abre timestamptz default null, pergunta text default null, fichas jsonb default null) returns text
language plpgsql set search_path = '' as $$
declare a timestamp; f timestamp; hoje timestamp := now() at time zone 'America/Sao_Paulo'; todos text[] := '{coliseu,floresta,castelo,fortaleza,cristal,gelo,industria,ceu,deserto,pantano,japao,esgoto}';
begin
  perform public.apurar_votacao();
  if exists (select 1 from public.votacoes where fechada_em is null) then raise exception 'já existe uma rodada aberta'; end if;
  if fichas is not null then mundos := array(select jsonb_object_keys(fichas));
  elsif not coalesce(mundos, todos) <@ todos or cardinality(mundos) <> (select count(distinct k) from unnest(mundos) k) then raise exception 'mundo desconhecido ou repetido'; end if;
  a := coalesce(abre at time zone 'America/Sao_Paulo', date_trunc('day', hoje) + ((12 - extract(isodow from hoje)::int) % 7) * interval '1 day' + interval '19 hours');
  if abre is null and a <= hoje then a := a + interval '7 days'; end if;
  -- sexta às 19h; se abrir no meio da semana, a rodada tem pelo menos 3 dias
  f := date_trunc('day', a) + ((12 - extract(isodow from a)::int) % 7) * interval '1 day' + interval '19 hours';
  if f < a + interval '3 days' then f := f + interval '7 days'; end if;
  insert into public.votacoes (aberta_em, fecha_em, resultado_em, pergunta, fichas, opcoes) values (a at time zone 'America/Sao_Paulo', f at time zone 'America/Sao_Paulo', f at time zone 'America/Sao_Paulo', abrir_votacao.pergunta, abrir_votacao.fichas, coalesce(mundos,
    array(select k from unnest(todos) with ordinality t(k, i) where k not in (select mais_pedidos[1] from public.votacoes v where v.fichas is null and mais_pedidos <> '{}') order by i)));
  return 'abre ' || to_char(a, 'DD/MM HH24:MI') || ', fecha ' || to_char(f, 'DD/MM HH24:MI');
end $$;

create function public.encerrar_votacao() returns text
language plpgsql set search_path = '' as $$
declare r public.votacoes;
begin
  select * into r from public.votacoes where fechada_em is null for update;
  if r.id is null then raise exception 'não há rodada aberta'; end if;
  if not exists (select 1 from public.votos where rodada = r.id) then raise exception 'ninguém votou ainda'; end if;
  update public.votacoes set fecha_em = now(), resultado_em = now() where id = r.id;
  perform public.apurar_votacao();
  select * into r from public.votacoes where id = r.id;
  return case when r.fechada_em is null then 'empate, mais um dia entre: ' || array_to_string(r.empatados, ', ') else 'fechada: ' || array_to_string(r.mais_pedidos, ', ') end;
end $$;

revoke execute on function public.votacao(), public.votar(integer, text), public.placar_da_votacao(integer), public.abrir_votacao(text[], timestamptz, text, jsonb), public.encerrar_votacao(),
  public.voto_no_desempate(public.votos, text[]), public.podio_da_votacao(public.votacoes), public.fechar_votacao(integer), public.apurar_votacao() from public, anon, authenticated;
grant execute on function public.votacao() to anon, authenticated;
grant execute on function public.votar(integer, text) to authenticated;
grant execute on function public.placar_da_votacao(integer), public.abrir_votacao(text[], timestamptz, text, jsonb), public.encerrar_votacao(),
  public.voto_no_desempate(public.votos, text[]), public.podio_da_votacao(public.votacoes), public.fechar_votacao(integer), public.apurar_votacao() to service_role;
