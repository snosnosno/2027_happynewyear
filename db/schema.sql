-- Install with a fresh 32-byte hex secret. Substitute its SHA-256 hex digest for
-- __VILLAGE_KEY_HASH__ in a private copy before running. Never expose the secret.
begin;
create table public.ny27_hosts (
  host uuid primary key,
  roster jsonb not null,
  events jsonb not null,
  touched timestamptz not null default clock_timestamp()
);
create table public.ny27_reports (
  id uuid primary key,
  reported_at timestamptz not null default clock_timestamp(),
  message jsonb not null
);
-- The guest book in the square. A note with three or more flags is not shown.
create table public.ny27_notes (
  id uuid primary key,
  created_at timestamptz not null default clock_timestamp(),
  name text not null check (char_length(name) <= 512),
  body text not null check (char_length(body) between 1 and 160),
  color smallint not null check (color between 0 and 3),
  flags int not null default 0
);
create index ny27_notes_newest on public.ny27_notes (created_at desc);
-- The best score of each visitor in each minigame. The player is a hash of a
-- random key kept in the visitor's browser. Hidden lines leave the ranking.
create table public.ny27_scores (
  game text not null check (game in ('clock','curling','buns','sled','hop')),
  player text not null check (char_length(player) = 32),
  name text not null check (char_length(name) <= 512),
  score int not null check (score between 1 and 30000),
  hidden boolean not null default false,
  scored_at timestamptz not null default clock_timestamp(),
  primary key (game, player)
);
create index ny27_scores_best on public.ny27_scores (game, score desc, scored_at);
alter table public.ny27_scores enable row level security;
alter table public.ny27_notes enable row level security;
alter table public.ny27_hosts enable row level security;
alter table public.ny27_reports enable row level security;
revoke all on public.ny27_hosts, public.ny27_reports, public.ny27_notes, public.ny27_scores from public, anon, authenticated;
grant select,insert,update,delete on public.ny27_hosts to anon;
grant insert on public.ny27_reports to anon;
grant select, insert (id,name,body,color), update (flags) on public.ny27_notes to anon;
grant select, insert (game,player,name,score), update (name,score,scored_at) on public.ny27_scores to anon;
create policy ny27_scores_backend on public.ny27_scores to anon using (
 (select encode(sha256(convert_to((select current_setting('request.headers',true))::jsonb->>'x-village-key','utf8')),'hex')='__VILLAGE_KEY_HASH__')
);
create policy ny27_notes_backend on public.ny27_notes to anon using (
 (select encode(sha256(convert_to((select current_setting('request.headers',true))::jsonb->>'x-village-key','utf8')),'hex')='__VILLAGE_KEY_HASH__')
);
create policy ny27_hosts_backend on public.ny27_hosts to anon using (
 (select encode(sha256(convert_to((select current_setting('request.headers',true))::jsonb->>'x-village-key','utf8')),'hex')='__VILLAGE_KEY_HASH__')
);
create policy ny27_reports_backend on public.ny27_reports for insert to anon with check (
 (select encode(sha256(convert_to((select current_setting('request.headers',true))::jsonb->>'x-village-key','utf8')),'hex')='__VILLAGE_KEY_HASH__')
);

-- One short-lived row per live process, NOT per player. When joining, claim
-- seats atomically and return other processes' current scene snapshots.
create function public.ny27_exchange(p_host uuid, p_roster jsonb, p_events jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  seats int;
  cutoff timestamptz := clock_timestamp() - interval '12 seconds';
  others jsonb;
  admitted jsonb;
begin
  if encode(sha256(convert_to(current_setting('request.headers',true)::jsonb->>'x-village-key','utf8')),'hex') is distinct from '__VILLAGE_KEY_HASH__' then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(722070101);
  delete from public.ny27_hosts where touched < cutoff;
  select greatest(0,200-coalesce(sum(jsonb_array_length(roster)),0))::int,
    coalesce(jsonb_agg(jsonb_build_object('players',roster,'events',events)), '[]'::jsonb)
    into seats, others from public.ny27_hosts where host <> p_host;
  select coalesce(jsonb_agg(val order by n),'[]'::jsonb) into admitted
    from jsonb_array_elements(p_roster) with ordinality a(val,n) where n <= seats;
  if jsonb_array_length(admitted) = 0 and jsonb_array_length(p_events) = 0 then
    delete from public.ny27_hosts where host = p_host;
  else
    insert into public.ny27_hosts(host,roster,events) values(p_host,admitted,p_events)
    on conflict(host) do update set roster=excluded.roster,events=excluded.events,touched=clock_timestamp();
  end if;
  return jsonb_build_object('seats', seats, 'others', others);
end; $$;
revoke all on function public.ny27_exchange(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.ny27_exchange(uuid,jsonb,jsonb) to anon;
commit;
