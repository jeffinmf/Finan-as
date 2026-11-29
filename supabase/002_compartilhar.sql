-- Compartilhar as finanças com outra pessoa (ex.: esposa).
-- O dono cadastra o e-mail da pessoa; quando ela entra no app com esse e-mail,
-- passa a ver e editar os mesmos dados do dono.

create table if not exists public.shares (
  owner_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  member_email text        not null,
  created_at   timestamptz not null default now(),
  primary key (owner_id, member_email),
  constraint member_email_lower check (member_email = lower(member_email))
);

alter table public.shares enable row level security;

drop policy if exists "shares_owner_all" on public.shares;
drop policy if exists "shares_member_read" on public.shares;
create policy "shares_owner_all" on public.shares for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "shares_member_read" on public.shares for select to authenticated
  using (member_email = lower((select auth.jwt() ->> 'email')));

revoke all on public.shares from anon;
grant select, insert, delete on public.shares to authenticated;

-- Quem pode mexer nos documentos de um dono: o próprio dono ou alguém com quem ele compartilhou
create or replace function public.can_access(owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select owner = auth.uid()
      or exists (
        select 1 from public.shares s
        where s.owner_id = owner
          and s.member_email = lower(auth.jwt() ->> 'email')
      );
$$;

revoke all on function public.can_access(uuid) from public, anon;
grant execute on function public.can_access(uuid) to authenticated;

drop policy if exists "docs_select_own" on public.docs;
drop policy if exists "docs_insert_own" on public.docs;
drop policy if exists "docs_update_own" on public.docs;
drop policy if exists "docs_delete_own" on public.docs;
drop policy if exists "docs_select_shared" on public.docs;
drop policy if exists "docs_insert_shared" on public.docs;
drop policy if exists "docs_update_shared" on public.docs;
drop policy if exists "docs_delete_shared" on public.docs;

create policy "docs_select_shared" on public.docs for select to authenticated using (public.can_access(user_id));
create policy "docs_insert_shared" on public.docs for insert to authenticated with check (public.can_access(user_id));
create policy "docs_update_shared" on public.docs for update to authenticated using (public.can_access(user_id)) with check (public.can_access(user_id));
create policy "docs_delete_shared" on public.docs for delete to authenticated using (public.can_access(user_id));

-- o dono do documento é sempre informado pelo app (pode ser outra conta, no caso compartilhado)
alter table public.docs alter column user_id drop default;
