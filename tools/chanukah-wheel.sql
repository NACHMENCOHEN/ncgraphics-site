-- Chanukah Wheel (ncgraphics.site) — run once in the Supabase SQL editor.
create table if not exists public.wheel_spins (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  device text not null unique,
  prize int not null,
  code text not null
);
alter table public.wheel_spins enable row level security;
revoke all on public.wheel_spins from anon, authenticated;

create or replace function public.chanukah_spin(p_device text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.wheel_spins;
  n bigint;
  v_prize int;
  v_code text;
begin
  if now() >= timestamptz '2026-12-13 00:00:00 Europe/London' then
    return json_build_object('closed', true);
  end if;
  if p_device is null or length(p_device) < 6 or length(p_device) > 80 then
    raise exception 'bad device';
  end if;

  select * into r from public.wheel_spins where device = p_device;
  if found then
    return json_build_object('prize', r.prize, 'code', r.code, 'at', r.created_at, 'n', r.id);
  end if;

  perform pg_advisory_xact_lock(424242);
  select count(*) + 1 into n from public.wheel_spins;

  if n <= 50 then
    v_prize := case when random() < 0.5 then 5 else 0 end;   -- first 50: 5% or try again
  elsif n = 51 then
    v_prize := 15;                                             -- the 51st spin wins 15%
  else
    v_prize := case when random() < 0.6 then 5 else 10 end;   -- after that: 5% or 10%
  end if;

  v_code := case when v_prize > 0
    then 'NC' || v_prize || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5))
    else '-' end;

  insert into public.wheel_spins(device, prize, code) values (p_device, v_prize, v_code)
  returning * into r;
  return json_build_object('prize', r.prize, 'code', r.code, 'at', r.created_at, 'n', r.id);
end $$;

revoke all on function public.chanukah_spin(text) from public;
grant execute on function public.chanukah_spin(text) to anon;
