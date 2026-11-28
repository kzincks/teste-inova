-- Transactional permission checks. Everything is rolled back, including fixture identities.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('10000000-0000-4000-8000-000000000001','rls-owner@example.invalid','{"nome":"RLS owner","account_type":"company"}'),
 ('10000000-0000-4000-8000-000000000002','rls-peer@example.invalid','{"nome":"RLS peer","account_type":"person"}'),
 ('10000000-0000-4000-8000-000000000003','rls-outsider@example.invalid','{"nome":"RLS outsider","account_type":"person"}');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.inova_save_organization('20000000-0000-4000-8000-000000000001','{"nome":"RLS organization","tipo":"empresa"}','Private legal name','PRIVATE',true);
reset role;
update public.inova_organizations set approval='approved' where id='20000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from public.inova_organization_private where id='20000000-0000-4000-8000-000000000001') then raise exception 'Private company data leaked';end if;
 if exists(select 1 from public.inova_profiles where id='10000000-0000-4000-8000-000000000001') then raise exception 'Profile leaked';end if;
 begin
  perform public.inova_save_organization('20000000-0000-4000-8000-000000000002','{"nome":"Unauthorized company"}','','',true);
  raise exception 'Personal account created company';
 exception when insufficient_privilege then null;end;
 begin
  perform public.inova_review_organization('20000000-0000-4000-8000-000000000001','approved','');
  raise exception 'Non-admin reviewed company';
 exception when raise_exception then if sqlerrm<>'Admin required' then raise;end if;end;
end $$;
insert into public.inova_connections(id,from_user,to_user,target_org) values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
do $$begin
 begin insert into public.inova_messages(connection_id,sender_id,body) values('30000000-0000-4000-8000-000000000001',auth.uid(),'blocked before acceptance'); raise exception 'Pending chat allowed';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
update public.inova_connections set status='aceita' where id='30000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
insert into public.inova_messages(connection_id,sender_id,body) values('30000000-0000-4000-8000-000000000001',auth.uid(),'allowed participant message');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if exists(select 1 from public.inova_messages where connection_id='30000000-0000-4000-8000-000000000001') then raise exception 'Message leaked';end if;
 begin insert into public.inova_messages(connection_id,sender_id,body) values('30000000-0000-4000-8000-000000000001',auth.uid(),'outsider');raise exception 'Outsider posted';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
select 'RLS isolation, company permissions, admin checks and accepted-chat access passed' as result;
