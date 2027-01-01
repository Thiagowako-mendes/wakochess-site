-- Assinatura em dólar pela Stripe, para quem mora fora do Brasil. Nas linhas com provedor 'stripe', "valor" está em dólares.
-- US$ 4,99 para todos, sem preço de Primeiro Guardião (Wako, 01/01/2027). O preço em dólar mora só aqui.
create function public.preco_exterior() returns numeric language sql immutable set search_path = '' as $$ select 4.99 $$;
revoke execute on function public.preco_exterior() from public, anon, authenticated;
grant execute on function public.preco_exterior() to service_role;

-- Iguais às de 20270103000000_desistencia.sql e 20270105000000_preco_guardiao.sql, mas o pagamento em dólar
-- não ocupa vaga de Primeiro Guardião nem garante os R$ 9,90.
create or replace function public.registrar_assinatura(qual uuid, st text, fim timestamptz default null, prox timestamptz default null, pago boolean default false) returns void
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
  if pago and a.provedor = 'mercadopago' and a.valor < 14.90 then insert into public.fundadores (user_id) values (a.user_id) on conflict do nothing; end if;
  -- desistiu ou teve o dinheiro devolvido, e nunca pagou outro mês: a vaga volta para os 200 e o brasão sai
  delete from public.fundadores where user_id = a.user_id and not exists (select 1 from public.assinaturas where user_id = a.user_id and pago_ate is not null and status in ('ativa', 'cancelada', 'paga'));
  select max(pago_ate) into ate_ from public.assinaturas where user_id = a.user_id and status in ('ativa', 'cancelada', 'paga');
  if ate_ is null then
    delete from public.acessos where user_id = a.user_id and cenario = '*' and origem = 'assinatura';
  else
    insert into public.acessos (user_id, cenario, ate, origem) values (a.user_id, '*', ate_, 'assinatura')
      on conflict (user_id, cenario, origem) do update set ate = excluded.ate;
  end if;
end $$;

create or replace function public.preco_assinatura(quem uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when (select count(*) from public.fundadores) < 200
      or exists (select 1 from public.fundadores where user_id = quem)
        and exists (select 1 from public.assinaturas where user_id = quem and provedor = 'mercadopago' and valor < 14.90 and status <> 'estornada' and pago_ate > now() - interval '7 days')
    then jsonb_build_object('valor', 9.90, 'fundador', true, 'normal', 14.90)
    else jsonb_build_object('valor', 14.90, 'fundador', false, 'normal', 14.90) end $$;
