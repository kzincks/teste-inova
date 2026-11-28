-- Execute no SQL Editor de um projeto Supabase novo.
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
create policy "Admin consulta seu papel" on public.admins for select to authenticated using (user_id = auth.uid());
create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.admins where user_id = auth.uid());
$$;
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 160),
  category text not null check (category in ('Empresa','Startup','Ensino e pesquisa','Governo','Hub','Associação')),
  city text not null,
  description text not null check (char_length(description) between 20 and 2000),
  skills text not null default '',
  website text not null default '' check (website = '' or website ~ '^https?://'),
  consent boolean not null default false,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  review_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint refusal_requires_reason check (status not in ('rejected','suspended') or length(trim(review_note)) > 0)
);
alter table public.companies enable row level security;
create policy "Empresa consulta cadastro" on public.companies for select to authenticated using (owner_id = auth.uid() or public.is_admin());
create policy "Empresa solicita acesso" on public.companies for insert to authenticated with check (owner_id = auth.uid() and status = 'pending' and review_note = '' and reviewed_at is null);
create policy "Apenas admin altera cadastro" on public.companies for update to authenticated using (public.is_admin()) with check (public.is_admin());
create table public.review_history (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id),
  actor_id uuid not null references auth.users(id),
  status text not null,
  note text not null,
  created_at timestamptz not null default now()
);
alter table public.review_history enable row level security;
create policy "Admin consulta histórico" on public.review_history for select to authenticated using (public.is_admin());
create function public.record_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.reviewed_at = now();
    insert into public.review_history(company_id, actor_id, status, note) values(new.id, auth.uid(), new.status, new.review_note);
  end if;
  return new;
end;
$$;
create trigger company_review before update on public.companies for each row execute function public.record_review();
-- Somente os campos públicos são expostos. Proprietário e parecer ficam privados.
create function public.directory() returns table(id uuid, name text, category text, city text, description text, skills text, website text, latitude double precision, longitude double precision)
language sql stable security definer set search_path = public as $$
  select id, name, category, city, description, skills, website, latitude, longitude from public.companies where status = 'approved' and consent = true;
$$;
revoke all on function public.directory() from public;
grant execute on function public.directory() to anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.admins, public.review_history to authenticated;
grant select, insert, update on public.companies to authenticated;
-- Depois de criar e confirmar a conta do gestor, conceda o papel manualmente:
-- insert into public.admins(user_id) select id from auth.users where email = 'EMAIL_DO_GESTOR';
