-- Totais para acompanhar o uso e os limites. Só números somados: nenhum nome, e-mail, código de sala ou identificação.
-- Quem chama é o juiz na Cloudflare (chave de serviço), a cada poucos minutos; o navegador não alcança esta função.
create function public.uso_do_jogo() returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' as hoje),
  -- quem entrou ou renovou a entrada: é assim que o Supabase conta pessoa ativa
  gente as (select u.id, greatest(u.last_sign_in_at, max(coalesce(s.refreshed_at at time zone 'UTC', s.created_at))) as vista
    from auth.users u left join auth.sessions s on s.user_id = u.id group by u.id, u.last_sign_in_at)
  select jsonb_build_object(
    'contas', (select count(*) from public.contas),
    'contas_hoje', (select count(*) from public.contas, t where criada_em >= t.hoje),
    'ativas_hoje', (select count(*) from gente, t where vista >= t.hoje),
    'ativas_30d', (select count(*) from gente where vista >= now() - interval '30 days'),
    -- salas criadas hoje; a revanche na mesma sala conta como outra partida
    'online_hoje', (select coalesce(sum((estado->>'partida')::integer), 0) from public.salas, t
      where criada_em >= t.hoje and estado->>'status' <> 'esperando' and coalesce(estado->'fim'->>'t', '') <> 'cancelada'),
    'jogando_agora', (select 2 * count(*) from public.salas where estado->>'status' = 'jogando' and atualizada_em >= now() - interval '3 minutes'),
    'esperando_agora', (select count(*) from public.salas where estado->>'status' = 'esperando' and atualizada_em >= now() - interval '10 minutes'),
    -- contra o computador só aparece de quem tem conta: sem conta, a partida nem passa pelo servidor
    'computador_hoje', (select count(*) from public.partidas, t where modo = 'ai' and comecou_em >= t.hoje),
    'computador_30d', (select count(*) from public.partidas where modo = 'ai' and comecou_em >= now() - interval '30 days'),
    'banco_mb', (select round(pg_database_size(current_database()) / 1048576.0, 1)))
$$;
revoke execute on function public.uso_do_jogo() from public, anon, authenticated;
grant execute on function public.uso_do_jogo() to service_role;
