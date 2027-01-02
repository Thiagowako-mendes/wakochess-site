-- Oficina dos Mundos (aprovada pelo Wako em 30/12/2026): quem assina envia ideias de mundos e de peças.
-- O navegador só passa por minhas_ideias(), enviar_ideia() e apagar_ideia(); cada pessoa vê só as próprias.
-- Quem cuida das ideias usa o SQL Editor:
--   select * from public.ideias_da_oficina();        todas, das mais novas para as antigas (conferir palavrão e personagem famoso antes de escolher)
--   select public.marcar_ideia(12, 'votacao');       oficina, votacao (foi para a disputa) ou jogo (virou mundo ou peça)
create table public.ideias (
  id integer generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  tipo text not null check (tipo in ('mundo', 'peca')),
  nome text not null check (char_length(nome) between 2 and 28),
  guardiao_brancas text check (char_length(guardiao_brancas) between 2 and 26),
  guardiao_pretas text check (char_length(guardiao_pretas) between 2 and 26),
  clima text check (clima in ('fogo', 'gelo', 'mata', 'mar', 'deserto', 'noite')),
  mundo text check (mundo in ('agua', 'egito', 'castelo', 'ceu', 'coliseu', 'cristal', 'deserto', 'floresta', 'fortaleza', 'gelo', 'industria', 'selva')),
  peca text check (peca in ('K', 'Q', 'R', 'B', 'N', 'P')),
  texto text not null check (char_length(texto) between 3 and 280),
  mostrar text not null check (mostrar in ('apelido', 'outro', 'nada')),  -- quem aparece como autor
  autor text check (char_length(autor) between 2 and 24),
  estado text not null default 'oficina' check (estado in ('oficina', 'votacao', 'jogo')),
  aceite_em timestamptz not null default now(),  -- quando aceitou que a ideia pode ser usada sem pagamento
  check (case tipo when 'mundo' then guardiao_brancas is not null and guardiao_pretas is not null and clima is not null and mundo is null and peca is null
    else mundo is not null and peca is not null and guardiao_brancas is null and guardiao_pretas is null and clima is null end),
  check (mostrar <> 'outro' or autor is not null)
);
create index ideias_da_pessoa on public.ideias (user_id);
alter table public.ideias enable row level security;
-- sem policies de propósito
revoke all on public.ideias from anon, authenticated;
grant select, insert, update, delete on public.ideias to service_role;

-- Conta apagada: a ideia que ainda não foi escolhida some junto; a escolhida fica, sem ligação com a conta.
create function public.ideia_sem_dono() returns trigger
language plpgsql security definer set search_path = '' as $$
begin delete from public.ideias where id = new.id; return null; end $$;
create trigger ideia_sem_dono after update of user_id on public.ideias
  for each row when (new.user_id is null and new.estado = 'oficina') execute function public.ideia_sem_dono();

create function public.minhas_ideias() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('assina', public.tem_assinatura(), 'ideias', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'tipo', i.tipo, 'nome', i.nome,
    'g1', i.guardiao_brancas, 'g2', i.guardiao_pretas, 'mundo', i.mundo, 'peca', i.peca, 'texto', i.texto, 'estado', i.estado) order by i.id desc)
    from public.ideias i where i.user_id = (select auth.uid())), '[]')) $$;

-- Até 5 ideias esperando por vez: evita enxurrada, e a pessoa pode apagar uma para mandar outra.
create function public.enviar_ideia(ideia jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare eu uuid := (select auth.uid()); m boolean := ideia->>'tipo' = 'mundo';
begin
  if eu is null or not public.tem_assinatura() then return jsonb_build_object('erro', 'nao_assina'); end if;
  if ideia->'aceite' is distinct from 'true'::jsonb then return jsonb_build_object('erro', 'aceite'); end if;
  perform pg_advisory_xact_lock(hashtextextended('ideia' || eu, 0));
  if (select count(*) from public.ideias where user_id = eu and estado = 'oficina') >= 5 then return jsonb_build_object('erro', 'muitas'); end if;
  begin
    insert into public.ideias (user_id, tipo, nome, guardiao_brancas, guardiao_pretas, clima, mundo, peca, texto, mostrar, autor)
    select eu, ideia->>'tipo', l.a[1], case when m then l.a[2] end, case when m then l.a[3] end, case when m then ideia->>'clima' end,
      case when not m then ideia->>'mundo' end, case when not m then ideia->>'peca' end, l.a[4], ideia->>'mostrar', case when ideia->>'mostrar' = 'outro' then l.a[5] end
    from (select array(select btrim(regexp_replace(coalesce(ideia->>k, ''), '\s+', ' ', 'g')) from unnest(array['nome', 'g1', 'g2', 'texto', 'autor']) with ordinality u(k, i) order by i) a) l;
  exception when check_violation or not_null_violation then return jsonb_build_object('erro', 'campos');
  end;
  return public.minhas_ideias();
end $$;

create function public.apagar_ideia(qual integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ideias where id = qual and user_id = (select auth.uid()) and estado = 'oficina';
  return public.minhas_ideias();
end $$;

create function public.ideias_da_oficina() returns table (id integer, estado text, tipo text, nome text, detalhes text, texto text, autor text, enviada_em timestamptz)
language sql stable set search_path = '' as $$
  select i.id, i.estado, i.tipo, i.nome, coalesce(i.guardiao_brancas || ' x ' || i.guardiao_pretas || ', ' || i.clima, i.peca || ' de ' || i.mundo), i.texto,
    case i.mostrar when 'nada' then '(não mostrar)' when 'outro' then i.autor else coalesce(c.apelido, i.autor) end, i.aceite_em
  from public.ideias i left join public.contas c on c.user_id = i.user_id order by i.id desc $$;

-- Escolhida: o apelido do momento fica gravado como autor.
create function public.marcar_ideia(qual integer, novo text) returns void
language sql set search_path = '' as $$
  update public.ideias i set estado = novo, autor = case when i.mostrar = 'apelido' and novo <> 'oficina' then coalesce((select c.apelido from public.contas c where c.user_id = i.user_id), i.autor) else i.autor end where i.id = qual $$;

revoke execute on function public.ideia_sem_dono(), public.minhas_ideias(), public.enviar_ideia(jsonb), public.apagar_ideia(integer), public.ideias_da_oficina(), public.marcar_ideia(integer, text) from public, anon, authenticated;
grant execute on function public.minhas_ideias(), public.enviar_ideia(jsonb), public.apagar_ideia(integer) to authenticated;
grant execute on function public.ideias_da_oficina(), public.marcar_ideia(integer, text) to service_role;
