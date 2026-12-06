\set ON_ERROR_STOP on
-- Run ONLY on disposable Supabase DEV AFTER the separately approved first apply.
-- This script never applies migrations. All fixtures and grant changes roll back.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('f0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

create function pg_temp.ok(label text, condition boolean) returns void
language plpgsql as $$
begin
  if condition is distinct from true then
    raise exception 'FAIL: %', label;
  end if;
  raise notice 'PASS: %', label;
end;
$$;

-- These helpers deliberately run as INVOKER, including inside SET ROLE.
-- An expected error must have the exact SQLSTATE (and optional message prefix).
-- A successful statement cannot accidentally satisfy a negative assertion.
create function pg_temp.rejects(label text, command text, expected_state text,
                               message_prefix text default null) returns void
language plpgsql as $$
declare
  actual_state text;
  actual_message text;
begin
  begin
    execute command;
  exception when others then
    get stacked diagnostics actual_state = returned_sqlstate,
                            actual_message = message_text;
  end;
  perform pg_temp.ok(label, actual_state is not null
    and actual_state = expected_state
    and (message_prefix is null or starts_with(actual_message, message_prefix)));
end;
$$;

create function pg_temp.affects(label text, command text, expected_rows bigint) returns void
language plpgsql as $$
declare
  actual_rows bigint;
begin
  execute command;
  get diagnostics actual_rows = row_count;
  perform pg_temp.ok(label, actual_rows = expected_rows);
end;
$$;

do $$ begin
  execute format('grant usage on schema %I to authenticated, anon',
                 pg_my_temp_schema()::regnamespace::text);
end $$;

-- APPLY-001: fail closed on missing migration objects/disabled Auth trigger.
-- Successful first apply by the approved migration role must ALSO be recorded
-- by the operator; this catalog assertion is not a substitute for apply logs.
select pg_temp.ok('APPLY-001', exists (
  select 1 from pg_trigger
  where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created'
    and tgfoid = 'public.relio_handle_new_user()'::regprocedure
    and tgenabled = 'O' and not tgisinternal
));
select pg_temp.ok('RLS catalog', (
  select count(*) = 9 and bool_and(relrowsecurity)
  from pg_class where oid in (
    'public.profiles'::regclass, 'public.accounts'::regclass,
    'public.categories'::regclass, 'public.transactions'::regclass,
    'public.budgets'::regclass, 'public.recurring_templates'::regclass,
    'public.savings_goals'::regclass, 'public.goal_contributions'::regclass,
    'public.notifications'::regclass)
));
select pg_temp.ok('RPC-001 ACLs for every RELIO function', (
  select count(*) > 0 and bool_and(
    not has_function_privilege('anon', p.oid, 'EXECUTE')
    and not has_function_privilege('authenticated', p.oid, 'EXECUTE')
    and not exists (
      select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      where a.grantee = 0 and a.privilege_type = 'EXECUTE'
    ))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and starts_with(p.proname, 'relio_')
));

-- Fixed fixture IDs intentionally fail on collision; never overwrite real data.
-- 1=A, 2=B; 11..15=accounts; 21..25=categories; 31..35=transactions;
-- 41..43=goals; 51..55=contributions; 61..63=budgets; 71..73=recurring; 81..82=notifications.
insert into auth.users (id, raw_user_meta_data)
values (pg_temp.id(1), '{"full_name":"RELIO test A"}'::jsonb),
       (pg_temp.id(2), '{}'::jsonb);
select pg_temp.ok('AUTH-001', (select count(*) = 2 from public.profiles
  where user_id in (pg_temp.id(1), pg_temp.id(2))));
select pg_temp.ok('AUTH-002', (select full_name = 'RELIO test A'
  from public.profiles where user_id = pg_temp.id(1)));
insert into public.categories (id, name, category_kind, icon_key, is_system)
values (pg_temp.id(21), 'Test system expense', 'expense', 'test', true),
       (pg_temp.id(22), 'Test system income', 'income', 'test', true);
insert into public.notifications (id, user_id, kind, title, body)
values (pg_temp.id(81), pg_temp.id(1), 'test', 'A', 'A'),
       (pg_temp.id(82), pg_temp.id(2), 'test', 'B', 'B');

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.id(2)::text, true);
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(2), 'role', 'authenticated')::text, true);
select pg_temp.ok('B context', current_user = 'authenticated' and auth.uid() = pg_temp.id(2));
insert into public.accounts (id, user_id, name, account_type)
values (pg_temp.id(15), pg_temp.id(2), 'B cash', 'cash');
insert into public.categories (id, user_id, name, category_kind, icon_key)
values (pg_temp.id(25), pg_temp.id(2), 'B category', 'expense', 'test');
insert into public.transactions (id, user_id, kind, amount_minor, source_account_id, category_id, occurred_at)
values (pg_temp.id(35), pg_temp.id(2), 'expense', 10, pg_temp.id(15), pg_temp.id(25), now());
insert into public.savings_goals (id, user_id, name, target_minor)
values (pg_temp.id(43), pg_temp.id(2), 'B goal', 1000);

select set_config('request.jwt.claim.sub', pg_temp.id(1)::text, true);
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(1), 'role', 'authenticated')::text, true);
select pg_temp.ok('A context', current_user = 'authenticated' and auth.uid() = pg_temp.id(1));
insert into public.accounts (id, user_id, name, account_type, opening_balance_minor, currency_code)
values (pg_temp.id(11), pg_temp.id(1), 'Wave', 'mobile_money', 100000, 'XOF'),
       (pg_temp.id(12), pg_temp.id(1), 'Cash', 'cash', 0, 'XOF'),
       (pg_temp.id(13), pg_temp.id(1), 'EUR', 'bank', 0, 'EUR'),
       (pg_temp.id(14), pg_temp.id(1), 'No history', 'cash', 0, 'XOF');
insert into public.categories (id, user_id, name, category_kind, icon_key)
values (pg_temp.id(23), pg_temp.id(1), 'A expense', 'expense', 'test'),
       (pg_temp.id(24), pg_temp.id(1), 'A later archived', 'expense', 'test');
insert into public.savings_goals (id, user_id, name, target_minor, linked_account_id)
values (pg_temp.id(41), pg_temp.id(1), 'A goal', 100000, pg_temp.id(12)),
       (pg_temp.id(42), pg_temp.id(1), 'A other goal', 100000, pg_temp.id(11));

select pg_temp.ok('RLS-001', not exists (select 1 from public.accounts where id = pg_temp.id(15)));
select pg_temp.ok('RLS-002 select', not exists (select 1 from public.transactions where id = pg_temp.id(35)));
select pg_temp.affects('RLS-002 update', $q$update public.transactions set note = 'intrusion', revision = 2 where id = pg_temp.id(35)$q$, 0);
select pg_temp.ok('RLS views', not exists (select 1 from public.account_balances where user_id = pg_temp.id(2)));
select pg_temp.rejects('RLS-003', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(15),pg_temp.id(21),now())$q$, '23503');
select pg_temp.rejects('RLS-004 income', $q$insert into public.transactions (id,user_id,kind,amount_minor,destination_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'income',1,pg_temp.id(15),pg_temp.id(22),now())$q$, '23503');
select pg_temp.rejects('RLS-004 transfer', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'transfer',1,pg_temp.id(11),pg_temp.id(15),now())$q$, '23503');
select pg_temp.rejects('RLS-005', $q$insert into public.goal_contributions (id,user_id,goal_id,amount_minor) values (pg_temp.id(90),pg_temp.id(1),pg_temp.id(43),1)$q$, '23503');
select pg_temp.ok('RLS-006 read', (select count(*) = 2 from public.categories where id in (pg_temp.id(21),pg_temp.id(22))));
select pg_temp.rejects('RLS-006 insert', $q$insert into public.categories (id,name,category_kind,icon_key,is_system) values (pg_temp.id(90),'fake','expense','test',true)$q$, '42501');
select pg_temp.affects('RLS-006 update', $q$update public.categories set name='fake', revision=2 where id=pg_temp.id(21)$q$, 0);
select pg_temp.rejects('RLS foreign category', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(25),now())$q$, '23514');
select pg_temp.rejects('RPC-001', $q$select public.relio_assert_category(pg_temp.id(21),pg_temp.id(1),'expense')$q$, '42501');

-- Positive writes under authenticated also prove revoked helpers do not break triggers.
insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at)
values (pg_temp.id(31),pg_temp.id(1),'expense',12500,pg_temp.id(11),pg_temp.id(21),now());
select pg_temp.ok('BAL-001', (select balance_minor=87500 from public.account_balances where account_id=pg_temp.id(11)));
select pg_temp.affects('DEL-002', $q$update public.transactions set deleted_at=now(),revision=2 where id=pg_temp.id(31)$q$, 1);
insert into public.transactions (id,user_id,kind,amount_minor,destination_account_id,category_id,occurred_at)
values (pg_temp.id(32),pg_temp.id(1),'income',20000,pg_temp.id(11),pg_temp.id(22),now());
select pg_temp.ok('BAL-002', (select balance_minor=120000 from public.account_balances where account_id=pg_temp.id(11)));
insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,occurred_at)
values (pg_temp.id(33),pg_temp.id(1),'transfer',50000,pg_temp.id(11),pg_temp.id(12),now());
select pg_temp.ok('FIN-004', (select count(*)=1 from public.transactions where id=pg_temp.id(33) and kind='transfer'));
select pg_temp.ok('BAL-003 balances', (select balance_minor=70000 from public.account_balances where account_id=pg_temp.id(11))
  and (select balance_minor=50000 from public.account_balances where account_id=pg_temp.id(12))
  and (select sum(balance_minor)=120000 from public.active_account_balances where account_id in (pg_temp.id(11),pg_temp.id(12))));
select pg_temp.ok('BAL-003 metrics', (select coalesce(sum(amount_minor) filter (where kind='income'),0)=20000
  and coalesce(sum(amount_minor) filter (where kind='expense'),0)=0 from public.transactions where deleted_at is null));
select pg_temp.ok('BAL-005', (select count(*)=4 and bool_and(pg_typeof(balance_minor)='bigint'::regtype) from public.account_balances)
  and (select count(*)=4 and bool_and(pg_typeof(balance_minor)='bigint'::regtype) from public.active_account_balances));
select pg_temp.rejects('FIN-001', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(12),pg_temp.id(21),now())$q$, '23514');
select pg_temp.rejects('FIN-002', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'income',1,pg_temp.id(11),pg_temp.id(12),pg_temp.id(22),now())$q$, '23514');
select pg_temp.rejects('FIN-003 same account', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'transfer',1,pg_temp.id(11),pg_temp.id(11),now())$q$, '23514');
select pg_temp.rejects('FIN-003 category', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'transfer',1,pg_temp.id(11),pg_temp.id(12),pg_temp.id(21),now())$q$, '23514');
select pg_temp.rejects('FIN-005', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,destination_account_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'transfer',1,pg_temp.id(11),pg_temp.id(13),now())$q$, '23514');
select pg_temp.rejects('FIN-006', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(22),now())$q$, '23514');
select pg_temp.rejects('DEL-001', $q$delete from public.transactions where id=pg_temp.id(31)$q$, '42501');

select pg_temp.affects('REV-001', $q$update public.transactions set note='revision two',revision=2 where id=pg_temp.id(32)$q$, 1);
select pg_temp.rejects('REV-002', $q$update public.transactions set revision=3 where id=pg_temp.id(33)$q$, '23514','RELIO revision conflict');
select pg_temp.rejects('REV-003', $q$update public.transactions set revision=2 where id=pg_temp.id(32)$q$, '23514','RELIO revision conflict');
select pg_temp.rejects('REV-004', $q$update public.transactions set deleted_at=now() where id=pg_temp.id(32)$q$, '23514','RELIO revision conflict');
select pg_temp.rejects('REV-005', $q$update public.transactions set revision=5 where id=pg_temp.id(32)$q$, '23514','RELIO revision conflict');
-- Exact 23514 above also rules out 40001 and a broken format() error (22023).
select pg_temp.rejects('ID-001', $q$update public.accounts set id=pg_temp.id(90),revision=2 where id=pg_temp.id(14)$q$, '23514','RELIO domain row ID');
select pg_temp.rejects('ID-002', $q$update public.accounts set user_id=pg_temp.id(2),revision=2 where id=pg_temp.id(14)$q$, '23514','RELIO domain row owner');
select pg_temp.rejects('ID-003', $q$update public.accounts set created_at=created_at-interval '1 day',revision=2 where id=pg_temp.id(14)$q$, '23514','RELIO domain row created_at');

select pg_temp.affects('ACC-001', $q$update public.accounts set opening_balance_minor=100,revision=2 where id=pg_temp.id(14)$q$, 1);
select pg_temp.rejects('ACC-002 live', $q$update public.accounts set opening_balance_minor=1,revision=2 where id=pg_temp.id(11)$q$, '23514');
select pg_temp.rejects('ACC-003 live', $q$update public.accounts set currency_code='EUR',revision=2 where id=pg_temp.id(11)$q$, '23514');
select pg_temp.rejects('ACC-004 source', $q$update public.accounts set deleted_at=now(),revision=2 where id=pg_temp.id(11)$q$, '23514','RELIO account with live transactions');
select pg_temp.rejects('ACC-004 destination', $q$update public.accounts set deleted_at=now(),revision=2 where id=pg_temp.id(12)$q$, '23514','RELIO account with live transactions');

insert into public.budgets (id,user_id,category_id,month_start,limit_minor)
values (pg_temp.id(61),pg_temp.id(1),pg_temp.id(23),'2026-09-01',1000);
update public.budgets set deleted_at=now(),revision=2 where id=pg_temp.id(61);
insert into public.budgets (id,user_id,category_id,month_start,limit_minor)
values (pg_temp.id(62),pg_temp.id(1),pg_temp.id(23),'2026-09-01',1000);
select pg_temp.ok('DEL-003', (select count(*)=1 from public.budgets where category_id=pg_temp.id(23) and deleted_at is null));
insert into public.goal_contributions (id,user_id,goal_id,amount_minor,linked_transaction_id)
values (pg_temp.id(51),pg_temp.id(1),pg_temp.id(41),50000,pg_temp.id(33));
select pg_temp.rejects('SAV-001 duplicate across goals', $q$insert into public.goal_contributions (id,user_id,goal_id,amount_minor,linked_transaction_id) values (pg_temp.id(52),pg_temp.id(1),pg_temp.id(42),50000,pg_temp.id(33))$q$, '23505');
update public.goal_contributions set deleted_at=now(),revision=2 where id=pg_temp.id(51);
insert into public.goal_contributions (id,user_id,goal_id,amount_minor,linked_transaction_id)
values (pg_temp.id(52),pg_temp.id(1),pg_temp.id(42),50000,pg_temp.id(33)),
       (pg_temp.id(53),pg_temp.id(1),pg_temp.id(41),100,null),
       (pg_temp.id(54),pg_temp.id(1),pg_temp.id(41),100,null);
select pg_temp.ok('SAV-001 tombstone reuse / null links', (select count(*)=3 from public.goal_contributions where deleted_at is null));
select pg_temp.rejects('SAV-001 restore duplicate', $q$update public.goal_contributions set deleted_at=null,revision=3 where id=pg_temp.id(51)$q$, '23505');
select pg_temp.rejects('SAV-001 relocate duplicate', $q$update public.goal_contributions set linked_transaction_id=pg_temp.id(33),revision=2 where id=pg_temp.id(53)$q$, '23505');
select pg_temp.ok('SAV-001 no wealth effect', (select sum(balance_minor)=120000 from public.account_balances where account_id in (pg_temp.id(11),pg_temp.id(12))));

-- REV-006: every syncable table rejects a noninitial INSERT revision.
select pg_temp.rejects('REV-006 accounts', $q$insert into public.accounts (id,user_id,name,account_type,revision) values (pg_temp.id(90),pg_temp.id(1),'bad','cash',5)$q$, '23514','RELIO initial revision');
select pg_temp.rejects('REV-006 categories', $q$insert into public.categories (id,user_id,name,category_kind,icon_key,revision) values (pg_temp.id(90),pg_temp.id(1),'bad','expense','test',5)$q$, '23514','RELIO initial revision');
select pg_temp.rejects('REV-006 transactions', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at,revision) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(21),now(),5)$q$, '23514','RELIO initial revision');
select pg_temp.rejects('REV-006 budgets', $q$insert into public.budgets (id,user_id,month_start,limit_minor,revision) values (pg_temp.id(90),pg_temp.id(1),'2026-09-01',1,5)$q$, '23514','RELIO initial revision');
select pg_temp.rejects('REV-006 recurring_templates', $q$insert into public.recurring_templates (id,user_id,kind,amount_minor,account_id,category_id,title,frequency,next_due_at,revision) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(21),'bad','monthly',now(),5)$q$, '23514','RELIO initial revision');
select pg_temp.rejects('REV-006 savings_goals', $q$insert into public.savings_goals (id,user_id,name,target_minor,revision) values (pg_temp.id(90),pg_temp.id(1),'bad',1,5)$q$, '23514','RELIO initial revision');
select pg_temp.rejects('REV-006 goal_contributions', $q$insert into public.goal_contributions (id,user_id,goal_id,amount_minor,revision) values (pg_temp.id(90),pg_temp.id(1),pg_temp.id(41),1,5)$q$, '23514','RELIO initial revision');

-- Historical links remain usable for ordinary edits and tombstones.
insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at)
values (pg_temp.id(34),pg_temp.id(1),'expense',100,pg_temp.id(14),pg_temp.id(24),now());
insert into public.recurring_templates (id,user_id,kind,amount_minor,account_id,category_id,title,frequency,next_due_at)
values (pg_temp.id(71),pg_temp.id(1),'expense',1,pg_temp.id(14),pg_temp.id(24),'history','monthly',now()),
       (pg_temp.id(72),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(23),'active','monthly',now());
insert into public.budgets (id,user_id,category_id,month_start,limit_minor)
values (pg_temp.id(63),pg_temp.id(1),pg_temp.id(24),'2026-09-01',1000);
update public.savings_goals set linked_account_id=pg_temp.id(14),revision=2 where id=pg_temp.id(41);
update public.accounts set is_archived=true,revision=3 where id=pg_temp.id(14);
update public.categories set is_archived=true,revision=2 where id=pg_temp.id(24);
select pg_temp.ok('BAL-004', exists (select 1 from public.account_balances where account_id=pg_temp.id(14))
  and not exists (select 1 from public.active_account_balances where account_id=pg_temp.id(14)));
select pg_temp.rejects('ARCH-001 new transaction source', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(14),pg_temp.id(21),now())$q$, '23503');
select pg_temp.rejects('ARCH-001 relocated transaction source', $q$update public.transactions set source_account_id=pg_temp.id(14),revision=2 where id=pg_temp.id(33)$q$, '23503');
select pg_temp.rejects('ARCH-001 new transaction destination', $q$insert into public.transactions (id,user_id,kind,amount_minor,destination_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'income',1,pg_temp.id(14),pg_temp.id(22),now())$q$, '23503');
select pg_temp.rejects('ARCH-001 relocated transaction destination', $q$update public.transactions set destination_account_id=pg_temp.id(14),revision=3 where id=pg_temp.id(32)$q$, '23503');
select pg_temp.rejects('ARCH-001 new recurring', $q$insert into public.recurring_templates (id,user_id,kind,amount_minor,account_id,category_id,title,frequency,next_due_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(14),pg_temp.id(21),'bad','monthly',now())$q$, '23503');
select pg_temp.rejects('ARCH-001 relocated recurring', $q$update public.recurring_templates set account_id=pg_temp.id(14),revision=2 where id=pg_temp.id(72)$q$, '23503');
select pg_temp.rejects('ARCH-001 new goal', $q$insert into public.savings_goals (id,user_id,name,target_minor,linked_account_id) values (pg_temp.id(90),pg_temp.id(1),'bad',1,pg_temp.id(14))$q$, '23503');
select pg_temp.rejects('ARCH-001 relocated goal', $q$update public.savings_goals set linked_account_id=pg_temp.id(14),revision=2 where id=pg_temp.id(42)$q$, '23503');
select pg_temp.rejects('ARCH-002 new transaction', $q$insert into public.transactions (id,user_id,kind,amount_minor,source_account_id,category_id,occurred_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(24),now())$q$, '23514');
select pg_temp.rejects('ARCH-002 relocated transaction', $q$update public.transactions set category_id=pg_temp.id(24),revision=3 where id=pg_temp.id(31)$q$, '23514');
select pg_temp.rejects('ARCH-002 new budget', $q$insert into public.budgets (id,user_id,category_id,month_start,limit_minor) values (pg_temp.id(90),pg_temp.id(1),pg_temp.id(24),'2026-10-01',1)$q$, '23514');
select pg_temp.rejects('ARCH-002 relocated budget', $q$update public.budgets set category_id=pg_temp.id(24),revision=2 where id=pg_temp.id(62)$q$, '23514');
select pg_temp.rejects('ARCH-002 new recurring', $q$insert into public.recurring_templates (id,user_id,kind,amount_minor,account_id,category_id,title,frequency,next_due_at) values (pg_temp.id(90),pg_temp.id(1),'expense',1,pg_temp.id(11),pg_temp.id(24),'bad','monthly',now())$q$, '23514');
select pg_temp.rejects('ARCH-002 relocated recurring', $q$update public.recurring_templates set category_id=pg_temp.id(24),revision=2 where id=pg_temp.id(72)$q$, '23514');
select pg_temp.affects('ARCH-003 historical transaction edit', $q$update public.transactions set note='history retained',revision=2 where id=pg_temp.id(34)$q$, 1);
select pg_temp.affects('ARCH-003 historical recurring tombstone', $q$update public.recurring_templates set deleted_at=now(),revision=2 where id=pg_temp.id(71)$q$, 1);
select pg_temp.affects('ARCH-003 historical budget tombstone', $q$update public.budgets set deleted_at=now(),revision=2 where id=pg_temp.id(63)$q$, 1);
select pg_temp.affects('ARCH-003 historical goal tombstone', $q$update public.savings_goals set deleted_at=now(),revision=3 where id=pg_temp.id(41)$q$, 1);
update public.categories set deleted_at=now(),revision=3 where id=pg_temp.id(24);
select pg_temp.affects('HIST-001', $q$update public.transactions set deleted_at=now(),revision=3 where id=pg_temp.id(34)$q$, 1);
select pg_temp.rejects('ACC-002 tombstoned history', $q$update public.accounts set opening_balance_minor=0,revision=4 where id=pg_temp.id(14)$q$, '23514','RELIO opening balance and currency');
select pg_temp.rejects('ACC-003 tombstoned history', $q$update public.accounts set currency_code='EUR',revision=4 where id=pg_temp.id(14)$q$, '23514','RELIO opening balance and currency');
select pg_temp.affects('ACC-004 only tombstoned history permits deletion', $q$update public.accounts set deleted_at=now(),revision=4 where id=pg_temp.id(14)$q$, 1);
select pg_temp.rejects('ACC-004 restore cannot recreate live reference to deleted account', $q$update public.transactions set category_id=pg_temp.id(21),deleted_at=null,revision=4 where id=pg_temp.id(34)$q$, '23503');
-- Also exercise restore with unchanged links and an available category.
update public.transactions set deleted_at=now(),revision=3 where id=pg_temp.id(32);
update public.transactions set deleted_at=now(),revision=2 where id=pg_temp.id(33);
update public.accounts set deleted_at=now(),revision=2 where id=pg_temp.id(11);
select pg_temp.rejects('ACC-004 unchanged-link restore', $q$update public.transactions set deleted_at=null,revision=4 where id=pg_temp.id(32)$q$, '23503');

select pg_temp.ok('NOTIF-001', (select count(*)=1 and bool_and(user_id=pg_temp.id(1)) from public.notifications));
select pg_temp.rejects('NOTIF-002', $q$insert into public.notifications (user_id,kind,title,body) values (pg_temp.id(1),'fake','fake','fake')$q$, '42501');
select pg_temp.affects('NOTIF-003', $q$update public.notifications set read_at=now() where id=pg_temp.id(81)$q$, 1);
select pg_temp.ok('NOTIF-003 readback', (select read_at is not null from public.notifications where id=pg_temp.id(81)));
select pg_temp.affects('NOTIF-001 B update', $q$update public.notifications set read_at=now() where id=pg_temp.id(82)$q$, 0);
select pg_temp.rejects('NOTIF-004 column grant', $q$update public.notifications set title='fake' where id=pg_temp.id(81)$q$, '42501');

-- Temporarily broaden grants to prove the trigger independently protects EVERY
-- field except read_at. SAVEPOINT restores original ACLs before remaining tests.
reset role;
savepoint notification_grants;
grant update on public.notifications to authenticated;
set local role authenticated;
select pg_temp.rejects('NOTIF-004 title', $q$update public.notifications set title='fake' where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.rejects('NOTIF-004 body', $q$update public.notifications set body='fake' where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.rejects('NOTIF-004 kind', $q$update public.notifications set kind='fake' where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.rejects('NOTIF-004 user_id', $q$update public.notifications set user_id=pg_temp.id(2) where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.rejects('NOTIF-004 id', $q$update public.notifications set id=pg_temp.id(90) where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.rejects('NOTIF-004 created_at', $q$update public.notifications set created_at=created_at-interval '1 day' where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.rejects('NOTIF-004 mixed update', $q$update public.notifications set read_at=null,title='fake' where id=pg_temp.id(81)$q$, '23514','RELIO notifications only');
select pg_temp.affects('NOTIF-003 broadened grant', $q$update public.notifications set read_at=null where id=pg_temp.id(81)$q$, 1);
rollback to savepoint notification_grants;
reset role;
set local role authenticated;
select pg_temp.rejects('NOTIF-004 grant restored', $q$update public.notifications set title='fake' where id=pg_temp.id(81)$q$, '42501');

-- All authenticated syncable hard deletes must remain unavailable.
do $$ declare t text; begin
  foreach t in array array['accounts','categories','transactions','budgets',
    'recurring_templates','savings_goals','goal_contributions'] loop
    perform pg_temp.rejects('DEL-001 ' || t,
      format('delete from public.%I where user_id=pg_temp.id(1)',t),'42501');
  end loop;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.ok('anonymous context', current_user='anon' and auth.uid() is null);
do $$ declare t text; begin
  foreach t in array array['profiles','accounts','categories','transactions','budgets',
    'recurring_templates','savings_goals','goal_contributions','notifications'] loop
    perform pg_temp.rejects('RLS-007 ' || t, format('select * from public.%I',t),'42501');
  end loop;
end $$;
select pg_temp.rejects('RPC-001 anon', $q$select public.relio_assert_category(pg_temp.id(21),pg_temp.id(1),'expense')$q$, '42501');
reset role;
rollback;
\echo 'PASS: RELIO integrity/RLS harness completed; all fixtures and grants rolled back.'
