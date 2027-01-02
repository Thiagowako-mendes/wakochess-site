-- Assinatura (Pix e cartão). Só o servidor (service_role) lê e grava; quem libera o jogo é a tabela "acessos".
-- cartao: uma linha por contrato, que renova sozinho. pix: uma linha por mês pago.
create table public.assinaturas (
  id uuid primary key default gen_random_uuid(),            -- vai no Mercado Pago como external_reference
  -- conta apagada: a linha fica sem dono, para o registro do pagamento e para o servidor cancelar o cartão
  user_id uuid references auth.users (id) on delete set null,
  provedor text not null default 'mercadopago' check (provedor in ('mercadopago', 'stripe')),
  forma text not null check (forma in ('cartao', 'pix')),
  valor numeric(8,2) not null check (valor > 0),
  externo text unique,                                      -- número no provedor
  status text not null default 'pendente' check (status in ('pendente', 'ativa', 'cancelada', 'recusada', 'paga', 'vencida', 'estornada')),
  pago_ate timestamptz,
  proxima timestamptz,                                      -- próxima cobrança do cartão
  criada_em timestamptz not null default now(),
  conferida_em timestamptz not null default now()
);
create index assinaturas_user on public.assinaturas (user_id, criada_em);
-- nunca dois cartões cobrando a mesma pessoa
create unique index assinaturas_um_cartao on public.assinaturas (user_id) where forma = 'cartao' and status in ('pendente', 'ativa');

-- quem entrou com preço de Fundador fica com ele
create table public.fundadores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

alter table public.assinaturas enable row level security;
alter table public.fundadores enable row level security;
-- sem policies de propósito
revoke all on public.assinaturas, public.fundadores from anon, authenticated;
grant select, insert, update, delete on public.assinaturas, public.fundadores to service_role;

-- Os preços moram só aqui: R$ 9,90 para os 200 Fundadores e R$ 14,90 depois (aprovado pelo Wako em 28/12/2026)
create function public.preco_assinatura(quem uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.fundadores where user_id = quem) or (select count(*) from public.fundadores) < 200
    then jsonb_build_object('valor', 9.90, 'fundador', true, 'normal', 14.90)
    else jsonb_build_object('valor', 14.90, 'fundador', false, 'normal', 14.90) end $$;

-- Grava o que o provedor confirmou e refaz o acesso da pessoa. Pode repetir à vontade: não soma duas vezes.
-- fim: até quando o cartão está pago (no Pix, quem calcula é esta função). pago: já entrou dinheiro.
create function public.registrar_assinatura(qual uuid, st text, fim timestamptz default null, prox timestamptz default null, pago boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.assinaturas; quem uuid; ate_ timestamptz;
begin
  select user_id into quem from public.assinaturas where id = qual;
  if not found then return; end if;
  if quem is not null then perform pg_advisory_xact_lock(hashtextextended(quem::text, 1)); end if;
  select * into a from public.assinaturas where id = qual for update;
  if a.forma = 'pix' then
    if a.status = 'estornada' or a.status = 'paga' and st not in ('paga', 'estornada') then st := a.status; end if;
    if st <> 'paga' then fim := null;
    elsif a.pago_ate is not null then fim := a.pago_ate;
    else -- soma ao que já estava pago, para ninguém perder dias
      select greatest(now(), max(pago_ate)) + interval '1 month' into fim
        from public.assinaturas where user_id = a.user_id and status in ('ativa', 'cancelada', 'paga');
      fim := coalesce(fim, now() + interval '1 month');
    end if;
  end if;
  update public.assinaturas set status = st, pago_ate = fim, proxima = prox, conferida_em = now() where id = qual;
  if a.user_id is null then return; end if;
  if pago and a.valor < 14.90 then insert into public.fundadores (user_id) values (a.user_id) on conflict do nothing; end if;
  select max(pago_ate) into ate_ from public.assinaturas where user_id = a.user_id and status in ('ativa', 'cancelada', 'paga');
  if ate_ is null then
    delete from public.acessos where user_id = a.user_id and cenario = '*' and origem = 'assinatura';
  else
    insert into public.acessos (user_id, cenario, ate, origem) values (a.user_id, '*', ate_, 'assinatura')
      on conflict (user_id, cenario, origem) do update set ate = excluded.ate;
  end if;
end $$;

revoke execute on function public.preco_assinatura(uuid), public.registrar_assinatura(uuid, text, timestamptz, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.preco_assinatura(uuid), public.registrar_assinatura(uuid, text, timestamptz, timestamptz, boolean) to service_role;
