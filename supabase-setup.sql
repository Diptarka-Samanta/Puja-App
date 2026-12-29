-- Run this on the Supabase puja-user-db project, not Firebase or local PostgreSQL.
-- Compatible with the four tables from the previous instructions. No data deleted.
begin;
create table if not exists public.profiles (
 uid text primary key, display_name varchar(48) not null, avatar text default '🪔',
 created_at timestamptz default now()
);
alter table public.profiles add column if not exists avatar_frame text not null default '';
create table if not exists public.plans (
 uid text primary key references public.profiles(uid), items jsonb default '[]'::jsonb,
 updated_at timestamptz default now()
);
create table if not exists public.receipts (
 submission_id text primary key, uid text not null references public.profiles(uid),
 contribution_type text not null, pandal_id text not null,
 status text not null check (status in ('approved','rejected')),
 points integer not null default 0 check(points>=0), created_at timestamptz default now()
);
alter table public.receipts add column if not exists target_name text;
create index if not exists puja_receipts_uid_idx on public.receipts(uid);
create table if not exists public.badges (
 badge_id serial primary key, badge_name varchar(50) unique not null,
 required_xp integer not null, icon text
);
create table if not exists public.email_otps (
 email text primary key,
 display_name varchar(48) not null,
 code_hash text not null,
 code_salt text not null,
 expires_at timestamptz not null,
 attempts integer not null default 0 check (attempts >= 0),
 verified_token_hash text,
 verified_expires_at timestamptz,
 last_sent_at timestamptz not null default now(),
 created_at timestamptz not null default now()
);
insert into public.badges(badge_name,required_xp,icon) values
 ('New Hopper',0,'🪔'),('Puja Explorer',100,'🧭'),('Pandal Scout',250,'📍'),
 ('Festival Hero',500,'🏅'),('Puja Guardian',1000,'🛡️'),('Bengal Legend',2500,'👑')
on conflict (badge_name) do update set required_xp=excluded.required_xp,icon=excluded.icon;

alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.receipts enable row level security;
alter table public.badges enable row level security;
alter table public.email_otps enable row level security;
-- All browser operations use the verified Edge Function; no direct browser access.
revoke all on public.profiles, public.plans, public.receipts, public.badges, public.email_otps from public, anon, authenticated;
grant select,insert,update on public.profiles, public.plans to service_role;
grant select,insert on public.receipts to service_role;
grant select on public.badges to service_role;
grant select,insert,update,delete on public.email_otps to service_role;
-- Derived rank: immutable receipt IDs prevent duplicate points and no mutable XP field.
create or replace view public.puja_leaderboard as
select p.uid,p.display_name,p.avatar,
       coalesce(sum(r.points),0)::bigint as xp,
       count(*) filter(where r.status='approved') as approved,
       p.avatar_frame
from public.profiles p join public.receipts r on p.uid=r.uid
where r.status='approved'
group by p.uid,p.display_name,p.avatar,p.avatar_frame;
revoke all on public.puja_leaderboard from public,anon,authenticated;
grant select on public.puja_leaderboard to service_role;
commit;

