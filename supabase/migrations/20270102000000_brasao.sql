-- Brasão dos Primeiros Guardiões: dos apelidos que já estão na tela, diz quais são dos 200 primeiros assinantes.
-- Só responde sobre quem foi perguntado: não lista todos nem diz quantos são. Precisa de 20261230120000_assinaturas.sql.
create function public.guardioes(nomes text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(c.apelido), '[]'::jsonb)
  from public.contas c join public.fundadores f on f.user_id = c.user_id
  where c.apelido = any (nomes[1:60]) $$;
revoke all on function public.guardioes(text[]) from public;
grant execute on function public.guardioes(text[]) to anon, authenticated, service_role;
