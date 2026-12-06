-- Banco do Como Faz no Supabase. Rodar uma vez no SQL Editor do projeto.
-- Cada cuidador so le e altera os proprios guias e arquivos.

create table if not exists public.guias (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null default '',
  autor text not null default '',
  passos jsonb not null default '[]'::jsonb,
  video jsonb,
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);

create index if not exists guias_dono_atualizado on public.guias (dono, atualizado desc);

create or replace function public.guias_atualizado() returns trigger
language plpgsql as $$
begin
  new.atualizado := now();
  return new;
end $$;

drop trigger if exists guias_atualizado on public.guias;
create trigger guias_atualizado before update on public.guias
  for each row execute function public.guias_atualizado();

alter table public.guias enable row level security;

-- So quem esta logado usa a tabela, e as regras abaixo limitam cada um aos proprios guias.
-- Explicito porque projetos novos do Supabase podem nao expor tabelas novas sozinhos.
revoke all on public.guias from anon;
grant select, insert, update, delete on public.guias to authenticated;

drop policy if exists "guias do dono: ler" on public.guias;
drop policy if exists "guias do dono: criar" on public.guias;
drop policy if exists "guias do dono: alterar" on public.guias;
drop policy if exists "guias do dono: apagar" on public.guias;
create policy "guias do dono: ler" on public.guias for select to authenticated using (dono = auth.uid());
create policy "guias do dono: criar" on public.guias for insert to authenticated with check (dono = auth.uid());
create policy "guias do dono: alterar" on public.guias for update to authenticated
  using (dono = auth.uid()) with check (dono = auth.uid());
create policy "guias do dono: apagar" on public.guias for delete to authenticated using (dono = auth.uid());

-- Prints, gravacoes e videos: balde privado, uma pasta por usuario (arquivos/<id do usuario>/...).
insert into storage.buckets (id, name, public, file_size_limit)
values ('arquivos', 'arquivos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "arquivos do dono: ler" on storage.objects;
drop policy if exists "arquivos do dono: enviar" on storage.objects;
drop policy if exists "arquivos do dono: apagar" on storage.objects;
create policy "arquivos do dono: ler" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "arquivos do dono: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "arquivos do dono: apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Ping publico, sem ler dado nenhum: uma tarefa do GitHub Actions chama a cada 3 dias
-- para o projeto gratis do Supabase nao pausar por falta de uso.
create or replace function public.ping() returns timestamptz
language sql stable as $$ select now() $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
