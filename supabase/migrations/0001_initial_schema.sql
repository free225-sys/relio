-- RELIO
-- Migration: 0001_initial_schema
-- Status: PRE-APPLY
-- Lot 0.1 integrity patch incorporated before first application.
--
-- Key invariants:
-- - client-generated UUIDs for syncable domain rows
-- - integer money
-- - transfers are one transaction row and never income/expense
-- - cross-user account/goal/transaction references are rejected
-- - hard DELETE is not available to authenticated mobile clients on synchronized domain data
-- - revisions advance exactly by one on updates
-- - user profiles are created automatically after auth signup

create extension if not exists pgcrypto;

do $$ begin
  create type public.relio_account_type as enum ('cash','mobile_money','bank','card','other');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.relio_transaction_kind as enum ('expense','income','transfer');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.relio_category_kind as enum ('expense','income');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  currency_code char(3) not null default 'XOF',
  locale text not null default 'fr-CI',
  hide_amounts boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type public.relio_account_type not null,
  provider text,
  currency_code char(3) not null default 'XOF',
  opening_balance_minor bigint not null default 0,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint accounts_owner_id_uq unique (user_id, id)
);

create index if not exists accounts_user_idx on public.accounts(user_id);
create index if not exists accounts_user_active_idx
  on public.accounts(user_id, is_archived)
  where deleted_at is null;

create table if not exists public.categories (
  id uuid primary key,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  category_kind public.relio_category_kind not null,
  icon_key text not null,
  is_system boolean not null default false,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint categories_system_owner_ck check (
    (is_system = true and user_id is null) or
    (is_system = false and user_id is not null)
  )
);

create index if not exists categories_user_idx on public.categories(user_id);
create index if not exists categories_system_idx on public.categories(is_system);

create table if not exists public.transactions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind public.relio_transaction_kind not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency_code char(3) not null default 'XOF',
  source_account_id uuid,
  destination_account_id uuid,
  category_id uuid references public.categories(id),
  title text,
  merchant text,
  note text,
  payment_method text,
  occurred_at timestamptz not null,
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint transactions_owner_id_uq unique (user_id, id),
  constraint transactions_source_account_owner_fk
    foreign key (user_id, source_account_id)
    references public.accounts(user_id, id),
  constraint transactions_destination_account_owner_fk
    foreign key (user_id, destination_account_id)
    references public.accounts(user_id, id),
  constraint transactions_shape_ck check (
    (kind = 'expense' and source_account_id is not null and destination_account_id is null) or
    (kind = 'income' and source_account_id is null and destination_account_id is not null) or
    (
      kind = 'transfer'
      and source_account_id is not null
      and destination_account_id is not null
      and source_account_id <> destination_account_id
    )
  ),
  constraint transactions_category_ck check (
    (kind = 'transfer' and category_id is null) or
    (kind in ('expense','income') and category_id is not null)
  )
);

create index if not exists transactions_user_date_idx
  on public.transactions(user_id, occurred_at desc);
create index if not exists transactions_source_account_idx
  on public.transactions(source_account_id)
  where deleted_at is null;
create index if not exists transactions_destination_account_idx
  on public.transactions(destination_account_id)
  where deleted_at is null;
create index if not exists transactions_category_idx
  on public.transactions(category_id)
  where deleted_at is null;

create table if not exists public.budgets (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id),
  month_start date not null,
  limit_minor bigint not null check (limit_minor > 0),
  currency_code char(3) not null default 'XOF',
  alert_thresholds smallint[] not null default array[50,75,90,100],
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint budgets_month_start_ck check (extract(day from month_start) = 1),
  constraint budgets_alert_thresholds_nonempty_ck check (cardinality(alert_thresholds) > 0)
);

create unique index if not exists budgets_live_unique_idx
  on public.budgets (user_id, category_id, month_start)
  nulls not distinct
  where deleted_at is null;

create index if not exists budgets_user_month_idx
  on public.budgets(user_id, month_start)
  where deleted_at is null;

create table if not exists public.recurring_templates (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind public.relio_transaction_kind not null check (kind in ('expense','income')),
  amount_minor bigint not null check (amount_minor > 0),
  currency_code char(3) not null default 'XOF',
  account_id uuid not null,
  category_id uuid not null references public.categories(id),
  title text not null,
  frequency text not null check (frequency in ('weekly','monthly','yearly')),
  next_due_at timestamptz not null,
  is_active boolean not null default true,
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint recurring_account_owner_fk
    foreign key (user_id, account_id)
    references public.accounts(user_id, id)
);

create index if not exists recurring_user_due_idx
  on public.recurring_templates(user_id, next_due_at)
  where deleted_at is null and is_active = true;

create table if not exists public.savings_goals (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_minor bigint not null check (target_minor > 0),
  currency_code char(3) not null default 'XOF',
  target_date date,
  icon_key text,
  linked_account_id uuid,
  is_completed boolean not null default false,
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint savings_goals_owner_id_uq unique (user_id, id),
  constraint savings_goals_linked_account_owner_fk
    foreign key (user_id, linked_account_id)
    references public.accounts(user_id, id)
);

create index if not exists goals_user_idx
  on public.savings_goals(user_id)
  where deleted_at is null;

create table if not exists public.goal_contributions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null,
  amount_minor bigint not null check (amount_minor > 0),
  contributed_at timestamptz not null default now(),
  note text,
  linked_transaction_id uuid,
  revision bigint not null default 1 check (revision >= 1),
  client_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint goal_contributions_goal_owner_fk
    foreign key (user_id, goal_id)
    references public.savings_goals(user_id, id),
  constraint goal_contributions_transaction_owner_fk
    foreign key (user_id, linked_transaction_id)
    references public.transactions(user_id, id)
);

create index if not exists contributions_goal_idx
  on public.goal_contributions(goal_id, contributed_at desc)
  where deleted_at is null;

create unique index if not exists goal_contributions_live_tx_uq
  on public.goal_contributions(linked_transaction_id)
  where deleted_at is null and linked_transaction_id is not null;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications(user_id, created_at desc);

create or replace function public.relio_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.relio_enforce_revision_step()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.revision is distinct from 1::bigint then
      raise exception using
        errcode = '23514',
        message = 'RELIO initial revision must be 1';
    end if;
    return new;
  end if;

  if new.revision is distinct from old.revision + 1 then
    raise exception using
      errcode = '23514',
      message = format(
        'RELIO revision conflict on %s.%s: expected next revision %s, received %s',
        tg_table_schema,
        tg_table_name,
        old.revision + 1,
        new.revision
      );
  end if;

  return new;
end;
$$;

create or replace function public.relio_guard_account_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.deleted_at is null and new.deleted_at is not null
     and exists (
       select 1
       from public.transactions t
       where t.user_id = old.user_id
         and t.deleted_at is null
         and (t.source_account_id = old.id or t.destination_account_id = old.id)
     )
  then
    raise exception using
      errcode = '23514',
      message = 'RELIO account with live transactions cannot be deleted; archive it instead';
  end if;

  if (
       new.opening_balance_minor is distinct from old.opening_balance_minor
       or new.currency_code is distinct from old.currency_code
     )
     and exists (
       select 1
       from public.transactions t
       where t.user_id = old.user_id
         and (t.source_account_id = old.id or t.destination_account_id = old.id)
     )
  then
    raise exception using
      errcode = '23514',
      message = 'RELIO opening balance and currency cannot change after an account has financial history';
  end if;

  return new;
end;
$$;

create or replace function public.relio_enforce_domain_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception using
      errcode = '23514',
      message = 'RELIO domain row ID is immutable';
  end if;

  if new.user_id is distinct from old.user_id then
    raise exception using
      errcode = '23514',
      message = 'RELIO domain row owner is immutable';
  end if;

  if new.created_at is distinct from old.created_at then
    raise exception using
      errcode = '23514',
      message = 'RELIO domain row created_at is immutable';
  end if;

  return new;
end;
$$;

create or replace function public.relio_assert_category(
  p_category_id uuid,
  p_user_id uuid,
  p_expected_kind public.relio_category_kind
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.categories c
    where c.id = p_category_id
      and c.deleted_at is null
      and c.is_archived = false
      and c.category_kind = p_expected_kind
      and (
        c.is_system = true
        or (c.is_system = false and c.user_id = p_user_id)
      )
  ) then
    raise exception using
      errcode = '23514',
      message = 'RELIO category is unavailable, belongs to another user, or has the wrong kind';
  end if;
end;
$$;

create or replace function public.relio_validate_transaction()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_source_currency char(3);
  v_destination_currency char(3);
  v_links_changed boolean;
begin
  v_links_changed :=
    tg_op = 'INSERT'
    -- Restoring a tombstone must not revive a link to a deleted account.
    or (old.deleted_at is not null and new.deleted_at is null)
    or new.user_id is distinct from old.user_id
    or new.kind is distinct from old.kind
    or new.currency_code is distinct from old.currency_code
    or new.source_account_id is distinct from old.source_account_id
    or new.destination_account_id is distinct from old.destination_account_id
    or new.category_id is distinct from old.category_id;

  if not v_links_changed then
    return new;
  end if;

  if new.kind in ('expense','income') then
    -- Keep this check in the invoker trigger: the helper is not a mobile RPC.
    if not exists (
      select 1 from public.categories c
      where c.id = new.category_id
        and c.deleted_at is null
        and c.is_archived = false
        and c.category_kind = new.kind::text::public.relio_category_kind
        and (c.is_system = true or (c.is_system = false and c.user_id = new.user_id))
    ) then
      raise exception using
        errcode = '23514',
        message = 'RELIO category is unavailable, belongs to another user, or has the wrong kind';
    end if;
  end if;

  if new.source_account_id is not null then
    select a.currency_code
      into v_source_currency
      from public.accounts a
     where a.id = new.source_account_id
       and a.user_id = new.user_id
       and a.deleted_at is null
       and a.is_archived = false
     for share;

    if not found then
      raise exception using
        errcode = '23503',
        message = 'RELIO source account is unavailable or belongs to another user';
    end if;

    if v_source_currency <> new.currency_code then
      raise exception using
        errcode = '23514',
        message = 'RELIO transaction currency must match the source account currency';
    end if;
  end if;

  if new.destination_account_id is not null then
    select a.currency_code
      into v_destination_currency
      from public.accounts a
     where a.id = new.destination_account_id
       and a.user_id = new.user_id
       and a.deleted_at is null
       and a.is_archived = false
     for share;

    if not found then
      raise exception using
        errcode = '23503',
        message = 'RELIO destination account is unavailable or belongs to another user';
    end if;

    if v_destination_currency <> new.currency_code then
      raise exception using
        errcode = '23514',
        message = 'RELIO transaction currency must match the destination account currency';
    end if;
  end if;

  if new.kind = 'transfer'
     and v_source_currency is distinct from v_destination_currency
  then
    raise exception using
      errcode = '23514',
      message = 'RELIO 1.0 does not support cross-currency transfers';
  end if;

  return new;
end;
$$;

create or replace function public.relio_validate_budget()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (
       tg_op = 'INSERT'
       or new.user_id is distinct from old.user_id
       or new.category_id is distinct from old.category_id
     )
     and new.category_id is not null
  then
    -- Keep this check in the invoker trigger: the helper is not a mobile RPC.
    if not exists (
      select 1 from public.categories c
      where c.id = new.category_id
        and c.deleted_at is null
        and c.is_archived = false
        and c.category_kind = 'expense'::public.relio_category_kind
        and (c.is_system = true or (c.is_system = false and c.user_id = new.user_id))
    ) then
      raise exception using
        errcode = '23514',
        message = 'RELIO category is unavailable, belongs to another user, or has the wrong kind';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.relio_validate_recurring_template()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_account_currency char(3);
  v_links_changed boolean;
begin
  v_links_changed :=
    tg_op = 'INSERT'
    or new.user_id is distinct from old.user_id
    or new.kind is distinct from old.kind
    or new.currency_code is distinct from old.currency_code
    or new.account_id is distinct from old.account_id
    or new.category_id is distinct from old.category_id;

  if not v_links_changed then
    return new;
  end if;

  -- Keep this check in the invoker trigger: the helper is not a mobile RPC.
  if not exists (
    select 1 from public.categories c
    where c.id = new.category_id
      and c.deleted_at is null
      and c.is_archived = false
      and c.category_kind = new.kind::text::public.relio_category_kind
      and (c.is_system = true or (c.is_system = false and c.user_id = new.user_id))
  ) then
    raise exception using
      errcode = '23514',
      message = 'RELIO category is unavailable, belongs to another user, or has the wrong kind';
  end if;

  select a.currency_code
    into v_account_currency
    from public.accounts a
   where a.id = new.account_id
     and a.user_id = new.user_id
     and a.deleted_at is null
     and a.is_archived = false
   for share;

  if not found then
    raise exception using
      errcode = '23503',
      message = 'RELIO recurring account is unavailable or belongs to another user';
  end if;

  if v_account_currency <> new.currency_code then
    raise exception using
      errcode = '23514',
      message = 'RELIO recurring template currency must match its account';
  end if;

  return new;
end;
$$;

create or replace function public.relio_validate_savings_goal()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_account_currency char(3);
  v_links_changed boolean;
begin
  v_links_changed :=
    tg_op = 'INSERT'
    or new.user_id is distinct from old.user_id
    or new.currency_code is distinct from old.currency_code
    or new.linked_account_id is distinct from old.linked_account_id;

  if not v_links_changed then
    return new;
  end if;

  if new.linked_account_id is not null then
    select a.currency_code
      into v_account_currency
      from public.accounts a
     where a.id = new.linked_account_id
       and a.user_id = new.user_id
       and a.deleted_at is null
       and a.is_archived = false
     for share;

    if not found then
      raise exception using
        errcode = '23503',
        message = 'RELIO linked goal account is unavailable or belongs to another user';
    end if;

    if v_account_currency <> new.currency_code then
      raise exception using
        errcode = '23514',
        message = 'RELIO savings goal currency must match its linked account';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.relio_validate_goal_contribution()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_goal_currency char(3);
  v_tx_kind public.relio_transaction_kind;
  v_tx_currency char(3);
  v_links_changed boolean;
begin
  v_links_changed :=
    tg_op = 'INSERT'
    or new.user_id is distinct from old.user_id
    or new.goal_id is distinct from old.goal_id
    or new.linked_transaction_id is distinct from old.linked_transaction_id;

  if not v_links_changed then
    return new;
  end if;

  select g.currency_code
    into v_goal_currency
    from public.savings_goals g
   where g.id = new.goal_id
     and g.user_id = new.user_id
     and g.deleted_at is null;

  if not found then
    raise exception using
      errcode = '23503',
      message = 'RELIO savings goal is unavailable or belongs to another user';
  end if;

  if new.linked_transaction_id is not null then
    select t.kind, t.currency_code
      into v_tx_kind, v_tx_currency
      from public.transactions t
     where t.id = new.linked_transaction_id
       and t.user_id = new.user_id
       and t.deleted_at is null;

    if not found then
      raise exception using
        errcode = '23503',
        message = 'RELIO linked contribution transaction is unavailable or belongs to another user';
    end if;

    if v_tx_kind <> 'transfer' then
      raise exception using
        errcode = '23514',
        message = 'RELIO savings contribution may only link to a transfer transaction';
    end if;

    if v_tx_currency <> v_goal_currency then
      raise exception using
        errcode = '23514',
        message = 'RELIO linked contribution currency must match the savings goal';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.relio_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, full_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.relio_handle_new_user();

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'accounts',
    'categories',
    'transactions',
    'budgets',
    'recurring_templates',
    'savings_goals',
    'goal_contributions'
  ]
  loop
    execute format(
      'drop trigger if exists %I on public.%I',
      'set_updated_at_' || t,
      t
    );
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.relio_set_updated_at()',
      'set_updated_at_' || t,
      t
    );
  end loop;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'accounts',
    'categories',
    'transactions',
    'budgets',
    'recurring_templates',
    'savings_goals',
    'goal_contributions'
  ]
  loop
    execute format(
      'drop trigger if exists %I on public.%I',
      'enforce_revision_' || t,
      t
    );
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.relio_enforce_revision_step()',
      'enforce_revision_' || t,
      t
    );
  end loop;
end $$;

drop trigger if exists guard_account_history_accounts on public.accounts;
create trigger guard_account_history_accounts
  before update on public.accounts
  for each row execute function public.relio_guard_account_history();

do $$
declare
  t text;
begin
  foreach t in array array[
    'accounts',
    'categories',
    'transactions',
    'budgets',
    'recurring_templates',
    'savings_goals',
    'goal_contributions'
  ]
  loop
    execute format(
      'drop trigger if exists %I on public.%I',
      'immutable_identity_' || t,
      t
    );
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.relio_enforce_domain_identity()',
      'immutable_identity_' || t,
      t
    );
  end loop;
end $$;

drop trigger if exists validate_transaction_links on public.transactions;
create trigger validate_transaction_links
  before insert or update on public.transactions
  for each row execute function public.relio_validate_transaction();

drop trigger if exists validate_budget_links on public.budgets;
create trigger validate_budget_links
  before insert or update on public.budgets
  for each row execute function public.relio_validate_budget();

drop trigger if exists validate_recurring_links on public.recurring_templates;
create trigger validate_recurring_links
  before insert or update on public.recurring_templates
  for each row execute function public.relio_validate_recurring_template();

drop trigger if exists validate_savings_goal_links on public.savings_goals;
create trigger validate_savings_goal_links
  before insert or update on public.savings_goals
  for each row execute function public.relio_validate_savings_goal();

drop trigger if exists validate_goal_contribution_links on public.goal_contributions;
create trigger validate_goal_contribution_links
  before insert or update on public.goal_contributions
  for each row execute function public.relio_validate_goal_contribution();

-- Invoker trigger: enforce the read receipt contract even if UPDATE grants expand.
create or replace function public.relio_guard_notification_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and (to_jsonb(new) - 'read_at') is distinct from (to_jsonb(old) - 'read_at')
  then
    raise exception using
      errcode = '23514',
      message = 'RELIO notifications only allow read_at changes';
  end if;
  return new;
end;
$$;

create trigger guard_notification_update
  before update on public.notifications
  for each row execute function public.relio_guard_notification_update();

-- No RELIO helper or trigger function is a client RPC. Trigger execution does
-- not require client EXECUTE; invoker validators keep all lookups under RLS.
revoke execute on function public.relio_set_updated_at() from public, anon, authenticated;
revoke execute on function public.relio_enforce_revision_step() from public, anon, authenticated;
revoke execute on function public.relio_guard_account_history() from public, anon, authenticated;
revoke execute on function public.relio_enforce_domain_identity() from public, anon, authenticated;
revoke execute on function public.relio_assert_category(uuid, uuid, public.relio_category_kind) from public, anon, authenticated;
revoke execute on function public.relio_validate_transaction() from public, anon, authenticated;
revoke execute on function public.relio_validate_budget() from public, anon, authenticated;
revoke execute on function public.relio_validate_recurring_template() from public, anon, authenticated;
revoke execute on function public.relio_validate_savings_goal() from public, anon, authenticated;
revoke execute on function public.relio_validate_goal_contribution() from public, anon, authenticated;
revoke execute on function public.relio_handle_new_user() from public, anon, authenticated;
revoke execute on function public.relio_guard_notification_update() from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_templates enable row level security;
alter table public.savings_goals enable row level security;
alter table public.goal_contributions enable row level security;
alter table public.notifications enable row level security;

drop policy if exists profiles_owner_select on public.profiles;
create policy profiles_owner_select on public.profiles
for select to authenticated
using (user_id = auth.uid());

drop policy if exists profiles_owner_update on public.profiles;
create policy profiles_owner_update on public.profiles
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists accounts_owner_select on public.accounts;
create policy accounts_owner_select on public.accounts
for select to authenticated
using (user_id = auth.uid());

drop policy if exists accounts_owner_insert on public.accounts;
create policy accounts_owner_insert on public.accounts
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists accounts_owner_update on public.accounts;
create policy accounts_owner_update on public.accounts
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories
for select to authenticated
using (is_system = true or user_id = auth.uid());

drop policy if exists categories_owner_insert on public.categories;
create policy categories_owner_insert on public.categories
for insert to authenticated
with check (is_system = false and user_id = auth.uid());

drop policy if exists categories_owner_update on public.categories;
create policy categories_owner_update on public.categories
for update to authenticated
using (is_system = false and user_id = auth.uid())
with check (is_system = false and user_id = auth.uid());

drop policy if exists transactions_owner_select on public.transactions;
create policy transactions_owner_select on public.transactions
for select to authenticated
using (user_id = auth.uid());

drop policy if exists transactions_owner_insert on public.transactions;
create policy transactions_owner_insert on public.transactions
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists transactions_owner_update on public.transactions;
create policy transactions_owner_update on public.transactions
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists budgets_owner_select on public.budgets;
create policy budgets_owner_select on public.budgets
for select to authenticated
using (user_id = auth.uid());

drop policy if exists budgets_owner_insert on public.budgets;
create policy budgets_owner_insert on public.budgets
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists budgets_owner_update on public.budgets;
create policy budgets_owner_update on public.budgets
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists recurring_owner_select on public.recurring_templates;
create policy recurring_owner_select on public.recurring_templates
for select to authenticated
using (user_id = auth.uid());

drop policy if exists recurring_owner_insert on public.recurring_templates;
create policy recurring_owner_insert on public.recurring_templates
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists recurring_owner_update on public.recurring_templates;
create policy recurring_owner_update on public.recurring_templates
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists goals_owner_select on public.savings_goals;
create policy goals_owner_select on public.savings_goals
for select to authenticated
using (user_id = auth.uid());

drop policy if exists goals_owner_insert on public.savings_goals;
create policy goals_owner_insert on public.savings_goals
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists goals_owner_update on public.savings_goals;
create policy goals_owner_update on public.savings_goals
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists goal_contributions_owner_select on public.goal_contributions;
create policy goal_contributions_owner_select on public.goal_contributions
for select to authenticated
using (user_id = auth.uid());

drop policy if exists goal_contributions_owner_insert on public.goal_contributions;
create policy goal_contributions_owner_insert on public.goal_contributions
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists goal_contributions_owner_update on public.goal_contributions;
create policy goal_contributions_owner_update on public.goal_contributions
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists notifications_owner_select on public.notifications;
create policy notifications_owner_select on public.notifications
for select to authenticated
using (user_id = auth.uid());

drop policy if exists notifications_owner_update on public.notifications;
create policy notifications_owner_update on public.notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant usage on schema public to authenticated;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.accounts from anon, authenticated;
revoke all on table public.categories from anon, authenticated;
revoke all on table public.transactions from anon, authenticated;
revoke all on table public.budgets from anon, authenticated;
revoke all on table public.recurring_templates from anon, authenticated;
revoke all on table public.savings_goals from anon, authenticated;
revoke all on table public.goal_contributions from anon, authenticated;
revoke all on table public.notifications from anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select, insert, update on table public.accounts to authenticated;
grant select, insert, update on table public.categories to authenticated;
grant select, insert, update on table public.transactions to authenticated;
grant select, insert, update on table public.budgets to authenticated;
grant select, insert, update on table public.recurring_templates to authenticated;
grant select, insert, update on table public.savings_goals to authenticated;
grant select, insert, update on table public.goal_contributions to authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

create or replace view public.account_balances
with (security_invoker = true)
as
select
  a.id as account_id,
  a.user_id,
  a.name,
  a.account_type,
  a.currency_code,
  a.is_archived,
  (a.opening_balance_minor
  + coalesce((
      select sum(t.amount_minor)::bigint
      from public.transactions t
      where t.user_id = a.user_id
        and t.destination_account_id = a.id
        and t.deleted_at is null
        and t.kind in ('income','transfer')
    ), 0)
  - coalesce((
      select sum(t.amount_minor)::bigint
      from public.transactions t
      where t.user_id = a.user_id
        and t.source_account_id = a.id
        and t.deleted_at is null
        and t.kind in ('expense','transfer')
    ), 0))::bigint as balance_minor
from public.accounts a
where a.deleted_at is null;

create or replace view public.active_account_balances
with (security_invoker = true)
as
select *
from public.account_balances
where is_archived = false;

grant select on public.account_balances to authenticated;
grant select on public.active_account_balances to authenticated;
