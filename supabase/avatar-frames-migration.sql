-- Apply only to puja-user-db. No account, XP, photo, or pandal data is changed.
begin;
alter table public.profiles add column if not exists avatar_frame text not null default '';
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
