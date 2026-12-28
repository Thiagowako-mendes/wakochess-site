-- Lista de espera dos Fundadores: o site só acrescenta e-mails, por entrar_na_lista(). Ninguém lê a lista pelo site.
create table public.lista_fundadores (
  email text primary key,
  idioma text not null check (idioma in ('pt', 'en')),
  entrou_em timestamptz not null default now()
);
create index lista_fundadores_entrou on public.lista_fundadores (entrou_em);
alter table public.lista_fundadores enable row level security; -- sem policies de propósito
revoke all on public.lista_fundadores from anon, authenticated;

create function public.entrar_na_lista(p_email text, p_idioma text) returns void
language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(p_email));
begin
  if e is null or length(e) > 254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'email invalido' using errcode = '22023';
  end if;
  -- freio contra robôs: no máximo 300 e-mails novos por hora
  if (select count(*) from public.lista_fundadores where entrou_em > now() - interval '1 hour') >= 300 then
    raise exception 'muitos pedidos' using errcode = '54000';
  end if;
  -- repetido não dá erro, para ninguém descobrir quem já está na lista
  insert into public.lista_fundadores (email, idioma)
  values (e, case when p_idioma = 'en' then 'en' else 'pt' end) on conflict (email) do nothing;
end $$;
revoke all on function public.entrar_na_lista(text, text) from public;
grant execute on function public.entrar_na_lista(text, text) to anon, authenticated;
