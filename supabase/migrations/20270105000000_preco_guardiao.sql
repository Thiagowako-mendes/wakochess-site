-- Regra confirmada pelo Wako em 31/12/2026: o Primeiro Guardião paga R$ 9,90 enquanto continuar assinando. Quem para e volta
-- depois paga o preço do dia. Há 7 dias de folga, porque o Pix é pago à mão todo mês. O brasão não muda.
create or replace function public.preco_assinatura(quem uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when (select count(*) from public.fundadores) < 200
      or exists (select 1 from public.fundadores where user_id = quem)
        and exists (select 1 from public.assinaturas where user_id = quem and valor < 14.90 and status <> 'estornada' and pago_ate > now() - interval '7 days')
    then jsonb_build_object('valor', 9.90, 'fundador', true, 'normal', 14.90)
    else jsonb_build_object('valor', 14.90, 'fundador', false, 'normal', 14.90) end $$;
