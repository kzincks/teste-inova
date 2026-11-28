-- INOVA: Supabase Auth is the identity source. No passwords in application tables.
create schema if not exists inova_private;
revoke all on schema inova_private from public;
grant usage on schema inova_private to authenticated;
create table public.inova_admins(user_id uuid primary key references auth.users on delete cascade);
alter table public.inova_admins enable row level security;
create policy own_role on public.inova_admins for select to authenticated using(user_id=(select auth.uid()));
grant select on public.inova_admins to authenticated;
create function inova_private.is_admin() returns boolean language sql stable security invoker set search_path='' as $$ select exists(select 1 from public.inova_admins where user_id=(select auth.uid())); $$;
create table public.inova_profiles(
 id uuid primary key references auth.users on delete cascade,
 nome text not null check(length(nome) between 2 and 160), tel text not null default '', cargo text not null default '',
 terms jsonb, criado timestamptz not null default now()
);
create table public.inova_names(id uuid primary key references public.inova_profiles on delete cascade,nome text not null);
alter table public.inova_profiles enable row level security;
alter table public.inova_names enable row level security;
create policy own_profile_read on public.inova_profiles for select to authenticated using(id=(select auth.uid()));
create policy own_profile_update on public.inova_profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy participant_names on public.inova_names for select to authenticated using(true);
grant select on public.inova_profiles,public.inova_names to authenticated;
grant update(nome,tel,cargo,terms) on public.inova_profiles to authenticated;
create function inova_private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.inova_profiles(id,nome,terms) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'nome',''),'Participante'),160),new.raw_user_meta_data->'terms');
 insert into public.inova_names(id,nome) select id,nome from public.inova_profiles where id=new.id;
 return new;
end $$;
create trigger inova_signup after insert on auth.users for each row execute function inova_private.create_profile();
create function inova_private.sync_name() returns trigger language plpgsql security definer set search_path='' as $$ begin update public.inova_names set nome=new.nome where id=new.id; return new; end $$;
create trigger inova_profile_name after update of nome on public.inova_profiles for each row execute function inova_private.sync_name();
create table public.inova_organizations(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object' and length(data->>'nome') between 2 and 160),
 published boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index inova_org_owner on public.inova_organizations(owner_id);
create table public.inova_organization_private(id uuid primary key references public.inova_organizations on delete cascade,razao_social text not null default '',cnpj text not null default '');
alter table public.inova_organizations enable row level security;
alter table public.inova_organization_private enable row level security;
create policy org_read on public.inova_organizations for select to anon,authenticated using(published or owner_id=(select auth.uid()));
create policy org_admin_read on public.inova_organizations for select to authenticated using((select inova_private.is_admin()));
create policy org_create on public.inova_organizations for insert to authenticated with check(owner_id=(select auth.uid()));
create policy org_update on public.inova_organizations for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy org_delete on public.inova_organizations for delete to authenticated using(owner_id=(select auth.uid()) or (select inova_private.is_admin()));
create policy legal_own on public.inova_organization_private for all to authenticated using(exists(select 1 from public.inova_organizations o where o.id=inova_organization_private.id and o.owner_id=(select auth.uid()))) with check(exists(select 1 from public.inova_organizations o where o.id=inova_organization_private.id and o.owner_id=(select auth.uid())));
grant select on public.inova_organizations to anon,authenticated;
grant insert,delete on public.inova_organizations to authenticated;
grant update(data,published,updated_at) on public.inova_organizations to authenticated;
grant select,insert,update,delete on public.inova_organization_private to authenticated;
create table public.inova_connections(
 id uuid primary key default gen_random_uuid(), from_user uuid not null references auth.users on delete cascade,
 to_user uuid not null references auth.users on delete cascade, target_org uuid not null references public.inova_organizations on delete cascade,
 status text not null default 'pendente' check(status in ('pendente','aceita','recusada')), created_at timestamptz not null default now(),
 check(from_user<>to_user), unique(from_user,target_org)
);
create index inova_conn_to on public.inova_connections(to_user);
create index inova_conn_org on public.inova_connections(target_org);
alter table public.inova_connections enable row level security;
create policy connection_read on public.inova_connections for select to authenticated using((select auth.uid()) in (from_user,to_user));
create policy connection_create on public.inova_connections for insert to authenticated with check(from_user=(select auth.uid()) and status='pendente' and exists(select 1 from public.inova_organizations o where o.id=target_org and o.owner_id=to_user and o.published));
create policy connection_answer on public.inova_connections for update to authenticated using(to_user=(select auth.uid()) and status='pendente') with check(to_user=(select auth.uid()) and status in ('aceita','recusada'));
grant select,insert on public.inova_connections to authenticated;
grant update(status) on public.inova_connections to authenticated;
create table public.inova_messages(
 id uuid primary key default gen_random_uuid(), connection_id uuid not null references public.inova_connections on delete cascade,
 sender_id uuid not null references auth.users on delete cascade, body text not null check(length(trim(body)) between 1 and 2000),created_at timestamptz not null default now()
);
create index inova_msg_connection_time on public.inova_messages(connection_id,created_at);
create index inova_msg_sender on public.inova_messages(sender_id);
alter table public.inova_messages enable row level security;
create policy message_read on public.inova_messages for select to authenticated using(exists(select 1 from public.inova_connections c where c.id=connection_id and (select auth.uid()) in(c.from_user,c.to_user) and c.status='aceita'));
create policy message_send on public.inova_messages for insert to authenticated with check(sender_id=(select auth.uid()) and exists(select 1 from public.inova_connections c where c.id=connection_id and (select auth.uid()) in(c.from_user,c.to_user) and c.status='aceita'));
grant select,insert on public.inova_messages to authenticated;
create table public.inova_diagnostics(user_id uuid primary key references auth.users on delete cascade, data jsonb not null, updated_at timestamptz not null default now());
alter table public.inova_diagnostics enable row level security;
create policy own_diagnostic on public.inova_diagnostics for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on public.inova_diagnostics to authenticated;
-- Atomic save prevents a partially saved institutional profile.
create function public.inova_save_organization(org_id uuid,details jsonb,legal_name text,tax_id text,consent boolean) returns uuid language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 insert into public.inova_organizations(id,owner_id,data,published) values(org_id,auth.uid(),details,consent)
 on conflict(id) do update set data=excluded.data,published=excluded.published,updated_at=now();
 insert into public.inova_organization_private(id,razao_social,cnpj) values(org_id,legal_name,tax_id)
 on conflict(id) do update set razao_social=excluded.razao_social,cnpj=excluded.cnpj;
 return org_id;
end $$;
-- Privileged operation is isolated and always bound to the authenticated subject.
create function inova_private.delete_self() returns void language plpgsql security definer set search_path='' as $$
begin if auth.uid() is null then raise exception 'Authentication required'; end if; delete from auth.users where id=auth.uid(); end $$;
create function public.inova_delete_account() returns void language sql security invoker set search_path='' as $$ select inova_private.delete_self(); $$;
revoke all on all functions in schema inova_private from public,anon;
grant execute on function inova_private.is_admin(),inova_private.delete_self() to authenticated;
revoke all on function public.inova_save_organization(uuid,jsonb,text,text,boolean),public.inova_delete_account() from public,anon;
grant execute on function public.inova_save_organization(uuid,jsonb,text,text,boolean),public.inova_delete_account() to authenticated;
alter publication supabase_realtime add table public.inova_messages,public.inova_connections,public.inova_organizations;

