-- Quem pode abrir os cenários que não são de todos (assinatura ou prêmio). O jogo só mostra o cadeado:
-- quem protege os vídeos é o servidor de cenários, que pergunta aqui antes de entregar cada arquivo.
-- Para dar acesso, grave por aqui (service_role): a cobrança grava origem 'assinatura' com a data até quando está pago.
create table public.acessos (
  user_id uuid not null references auth.users (id) on delete cascade,
  cenario text not null check (cenario ~ '^([a-z]{3,12}|\*)$'),  -- '*' = todos os cenários
  ate timestamptz,                                              -- vazio = para sempre
  origem text not null check (origem in ('assinatura', 'premio', 'cortesia')),
  criado_em timestamptz not null default now(),
  primary key (user_id, cenario, origem)
);
alter table public.acessos enable row level security;
-- sem policies de propósito: ninguém lê nem grava pelo navegador
revoke all on public.acessos from anon, authenticated;
grant select, insert, update, delete on public.acessos to service_role;

-- a pessoa só enxerga os próprios acessos que ainda valem
create function public.meus_cenarios() returns table (cenario text, ate timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.cenario, case when bool_or(a.ate is null) then null else max(a.ate) end
  from public.acessos a
  where a.user_id = (select auth.uid()) and (a.ate is null or a.ate > now())
  group by a.cenario
$$;
revoke execute on function public.meus_cenarios() from public, anon;
grant execute on function public.meus_cenarios() to authenticated;
