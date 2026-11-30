-- Patahub initial Supabase schema
-- Apply this file in Supabase SQL Editor. Review before production use.

create extension if not exists pgcrypto;

create type public.app_role as enum ('user', 'admin');
create type public.wallet_currency as enum ('KES', 'UGX', 'USD');
create type public.transaction_kind as enum ('deposit', 'withdrawal', 'service_payment', 'earning', 'referral', 'adjustment');
create type public.transaction_status as enum ('pending', 'processing', 'completed', 'failed', 'rejected', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text unique,
  country_code text,
  preferred_currency public.wallet_currency not null default 'KES',
  email_verified_at timestamptz,
  phone_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  currency public.wallet_currency not null,
  -- Balance is maintained only by trusted server-side functions/admin procedures.
  available_balance numeric(18,2) not null default 0 check (available_balance >= 0),
  pending_balance numeric(18,2) not null default 0 check (pending_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, currency)
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  wallet_account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  kind public.transaction_kind not null,
  status public.transaction_status not null default 'pending',
  amount numeric(18,2) not null check (amount > 0),
  currency public.wallet_currency not null,
  provider text,
  provider_reference text unique,
  idempotency_key text unique,
  description text,
  metadata jsonb not null default '{}'::jsonb,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  category text not null,
  active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  service_id uuid not null references public.services(id),
  status text not null default 'pending' check (status in ('pending','accepted','in_progress','completed','cancelled','rejected')),
  amount numeric(18,2) check (amount is null or amount >= 0),
  currency public.wallet_currency,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_user_id uuid not null references auth.users(id) on delete restrict,
  referred_user_id uuid not null unique references auth.users(id) on delete restrict,
  referral_code text not null,
  status text not null default 'pending' check (status in ('pending','qualified','rewarded','rejected')),
  reward_transaction_id uuid references public.wallet_transactions(id),
  created_at timestamptz not null default now(),
  qualified_at timestamptz
);

-- Create profile and empty wallets when a new Auth user is registered.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.phone, '')
  )
  on conflict (id) do nothing;

  insert into public.wallet_accounts (user_id, currency)
  values
    (new.id, 'KES'),
    (new.id, 'UGX'),
    (new.id, 'USD')
  on conflict (user_id, currency) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.services enable row level security;
alter table public.service_orders enable row level security;
alter table public.referrals enable row level security;

create policy "Users can read own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
create policy "Users can update own profile" on public.profiles
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Users can read own roles" on public.user_roles
for select to authenticated using (user_id = (select auth.uid()));
-- Role assignments are deliberately not writable by normal clients.

create policy "Users can read own wallets" on public.wallet_accounts
for select to authenticated using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
-- No client-side wallet balance writes. Trusted server-side functions own balance changes.

create policy "Users can read own transactions" on public.wallet_transactions
for select to authenticated using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
-- Transaction creation/status changes are server-side only.

create policy "Anyone can view active services" on public.services
for select to anon, authenticated using (active or public.has_role((select auth.uid()), 'admin'));

create policy "Users can read own service orders" on public.service_orders
for select to authenticated using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
create policy "Users can create own service orders" on public.service_orders
for insert to authenticated with check (user_id = (select auth.uid()));

create policy "Users can read referrals they are part of" on public.referrals
for select to authenticated using (
  referrer_user_id = (select auth.uid())
  or referred_user_id = (select auth.uid())
  or public.has_role((select auth.uid()), 'admin')
);
-- Referral qualification and rewards are server-side only.

grant usage on schema public to anon, authenticated;
grant select on public.services to anon, authenticated;
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, phone, country_code, preferred_currency) on public.profiles to authenticated;
grant select on public.user_roles, public.wallet_accounts, public.wallet_transactions, public.service_orders, public.referrals to authenticated;
grant insert on public.service_orders to authenticated;

insert into public.services (slug, name, description, category, display_order)
values
 ('chat-services','Chat Services','Connect with people through chat-based services.','communication',1),
 ('hotel-reviews','Hotel Reviews','Hotel-related review and information services.','travel',2),
 ('teach-swahili','Teach Swahili','Learn or teach practical Kiswahili.','learning',3),
 ('youtube-tasks','YouTube Tasks','Eligible YouTube-related tasks and campaigns.','tasks',4),
 ('tiktok-tasks','TikTok Tasks','Eligible TikTok-related tasks and campaigns.','tasks',5)
on conflict (slug) do nothing;

-- IMPORTANT:
-- 1. Do not grant admin by exposing role writes to the browser. Assign the first
--    admin manually in the SQL editor after confirming their Auth user UUID:
--    insert into public.user_roles (user_id, role) values ('AUTH-USER-UUID', 'admin');
-- 2. Add server-side Edge Functions for payment provider callbacks, wallet ledger
--    posting, withdrawals, and admin actions. Never expose service_role credentials.
-- 3. Production payment flows need idempotency, signed/verified provider callbacks,
--    audit logs, and reconciliation before any balance is credited.
