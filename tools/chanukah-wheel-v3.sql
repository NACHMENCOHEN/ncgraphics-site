alter table public.wheel_spins add column if not exists email text;
create unique index if not exists wheel_spins_email_key on public.wheel_spins (lower(email));
drop function if exists public.chanukah_spin(text);
drop function if exists public.chanukah_bonus(text);

create or replace function public.chanukah_spin(p_email text, p_device text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.wheel_spins; n bigint; v_prize int; v_code text; x float; e text := lower(trim(p_email));
begin
  if now() >= timestamptz '2026-12-13 00:00:00 Europe/London' then return json_build_object('closed', true); end if;
  if e is null or length(e) > 120 or e !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return json_build_object('error', 'email'); end if;
  if p_device is null or length(p_device) < 6 or length(p_device) > 80 then raise exception 'bad device'; end if;
  select * into r from public.wheel_spins where lower(email) = e;
  if found then return json_build_object('prize', r.prize, 'bonus', r.bonus, 'code', r.code, 'at', r.created_at, 'email', r.email, 'again', true); end if;
  select * into r from public.wheel_spins where device = p_device;
  if found then return json_build_object('error', 'device'); end if;
  perform pg_advisory_xact_lock(424242);
  select count(*) + 1 into n from public.wheel_spins;
  if n in (51, 80) then v_prize := 15;
  else
    x := random();
    if x < 0.25 then v_prize := 0;
    elsif x < 0.75 then v_prize := 1 + floor(random()*5)::int;
    else v_prize := 6 + floor(random()*5)::int;
    end if;
  end if;
  v_code := case when v_prize > 0 then 'NC' || v_prize || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5)) else '-' end;
  insert into public.wheel_spins(device, email, prize, code) values (p_device, e, v_prize, v_code) returning * into r;
  return json_build_object('prize', r.prize, 'bonus', r.bonus, 'code', r.code, 'at', r.created_at, 'email', r.email);
end $$;

create or replace function public.chanukah_bonus(p_email text, p_device text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.wheel_spins; e text := lower(trim(p_email));
begin
  if now() >= timestamptz '2026-12-13 00:00:00 Europe/London' then return json_build_object('closed', true); end if;
  select * into r from public.wheel_spins where (e is not null and lower(email) = e) or (email is null and device = p_device) limit 1 for update;
  if not found or r.prize = 0 then raise exception 'no win'; end if;
  if r.bonus = 0 then
    update public.wheel_spins set bonus = 3, email = coalesce(email, e),
      code = 'NC' || (r.prize + 3) || '-' || split_part(r.code, '-', 2)
    where id = r.id returning * into r;
  end if;
  return json_build_object('prize', r.prize, 'bonus', r.bonus, 'code', r.code, 'at', r.created_at, 'email', r.email);
end $$;

revoke all on function public.chanukah_spin(text, text) from public;
revoke all on function public.chanukah_bonus(text, text) from public;
grant execute on function public.chanukah_spin(text, text) to anon;
grant execute on function public.chanukah_bonus(text, text) to anon;
