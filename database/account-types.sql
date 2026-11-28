alter table public.inova_profiles add column account_type text not null default 'person' check(account_type in('person','company','employee'));
alter table public.inova_profiles add column employer_id uuid references public.inova_organizations(id) on delete set null;
create index inova_profile_employer on public.inova_profiles(employer_id);
alter table public.inova_organizations add column approval text not null default 'pending' check(approval in('pending','approved','rejected'));
alter table public.inova_organizations add column review_note text not null default '';
drop policy org_read on public.inova_organizations;
create policy org_read on public.inova_organizations for select to anon,authenticated using((published and approval='approved') or owner_id=(select auth.uid()));
drop policy org_create on public.inova_organizations;
create policy org_create on public.inova_organizations for insert to authenticated with check(owner_id=(select auth.uid()) and approval='pending' and exists(select 1 from public.inova_profiles p where p.id=(select auth.uid()) and p.account_type='company'));
create or replace function inova_private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
declare kind text:=coalesce(new.raw_user_meta_data->>'account_type','person'); employer uuid;
begin
 if kind not in('person','company','employee') then raise exception 'Invalid account type'; end if;
 if kind='employee' then
  employer:=nullif(new.raw_user_meta_data->>'employer_id','')::uuid;
  if not exists(select 1 from public.inova_organizations where id=employer and approval='approved' and published) then raise exception 'Selecione uma empresa aprovada'; end if;
 end if;
 insert into public.inova_profiles(id,nome,terms,account_type,employer_id) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'nome',''),'Participante'),160),new.raw_user_meta_data->'terms',kind,employer);
 insert into public.inova_names(id,nome) select id,nome from public.inova_profiles where id=new.id;
 return new;
end $$;
create function inova_private.review_org(org_id uuid,decision text,note text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.inova_admins where user_id=auth.uid()) then raise exception 'Admin required'; end if;
 if decision not in('approved','rejected') then raise exception 'Invalid decision'; end if;
 update public.inova_organizations set approval=decision,review_note=left(note,2000),updated_at=now() where id=org_id;
end $$;
create function public.inova_review_organization(org_id uuid,decision text,note text default '') returns void language sql security invoker set search_path='' as $$select inova_private.review_org(org_id,decision,note);$$;
revoke all on function inova_private.review_org(uuid,text,text),public.inova_review_organization(uuid,text,text) from public,anon;
grant execute on function inova_private.review_org(uuid,text,text),public.inova_review_organization(uuid,text,text) to authenticated;
-- Backfill accounts created before installation; never infer administrator from email metadata.
insert into public.inova_profiles(id,nome) select id,coalesce(nullif(raw_user_meta_data->>'nome',''),'Participante') from auth.users on conflict do nothing;
insert into public.inova_names select id,nome from public.inova_profiles on conflict do nothing;
