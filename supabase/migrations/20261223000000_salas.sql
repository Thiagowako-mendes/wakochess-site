-- Salas das partidas on-line por link. Só a função "sala" lê e grava aqui.
create table public.salas (
  codigo text primary key check (codigo ~ '^WK-[A-Z0-9]{5}$'),
  versao integer not null default 1,
  estado jsonb not null,
  origem text,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index salas_origem on public.salas (origem, criada_em);
create index salas_atualizada on public.salas (atualizada_em);

alter table public.salas enable row level security;
-- sem policies de propósito: o navegador não acessa a tabela
revoke all on public.salas from anon, authenticated;
grant select, insert, update, delete on public.salas to service_role;
