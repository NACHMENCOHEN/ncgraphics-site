alter table public.wheel_spins add column if not exists bonus int not null default 0;

create or replace function public.chanukah_spin(p_device text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.wheel_spins; n bigint; v_prize int; v_code text; x float;
begin
  if now() >= timestamptz '2026-12-13 00:00:00 Europe/London' then return json_build_object('closed', true); end if;
  if p_device is null or length(p_device) < 6 or length(p_device) > 80 then raise exception 'bad device'; end if;
  select * into r from public.wheel_spins where device = p_device;
  if found then return json_build_object('prize', r.prize, 'bonus', r.bonus, 'code', r.code, 'at', r.created_at, 'n', r.id); end if;
  perform pg_advisory_xact_lock(424242);
  select count(*) + 1 into n from public.wheel_spins;
  if n in (51, 80) then v_prize := 15;
  else
    x := random();
    if x < 0.25 then v_prize := 0;                                  -- try again 25%
    elsif x < 0.75 then v_prize := 1 + floor(random()*5)::int;     -- 1-5%: 50%
    else v_prize := 6 + floor(random()*5)::int;                    -- 6-10%: 25%
    end if;
  end if;
  v_code := case when v_prize > 0 then 'NC' || v_prize || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5)) else '-' end;
  insert into public.wheel_spins(device, prize, code) values (p_device, v_prize, v_code) returning * into r;
  return json_build_object('prize', r.prize, 'bonus', r.bonus, 'code', r.code, 'at', r.created_at, 'n', r.id);
end $$;

create or replace function public.chanukah_bonus(p_device text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.wheel_spins;
begin
  if now() >= timestamptz '2026-12-13 00:00:00 Europe/London' then return json_build_object('closed', true); end if;
  select * into r from public.wheel_spins where device = p_device for update;
  if not found or r.prize = 0 then raise exception 'no win'; end if;
  if r.bonus = 0 then
    update public.wheel_spins set bonus = 3,
      code = 'NC' || (r.prize + 3) || '-' || split_part(r.code, '-', 2)
    where id = r.id returning * into r;
  end if;
  return json_build_object('prize', r.prize, 'bonus', r.bonus, 'code', r.code, 'at', r.created_at, 'n', r.id);
end $$;

revoke all on function public.chanukah_bonus(text) from public;
grant execute on function public.chanukah_bonus(text) to anon;
