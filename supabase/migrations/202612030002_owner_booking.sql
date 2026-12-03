-- YieldTrack owner accounts and booking calendar.
-- Run after 202612030001_owner_relay.sql. Safe to re-run.

create table if not exists public.owner_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  farm_name text not null default '',
  contact_name text not null default '',
  phone text not null default '',
  address text not null default '',
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'YT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  ),
  owner_id uuid not null references public.owner_profiles(id) on delete cascade,
  booking_date date not null,
  slot smallint not null check (slot between 0 and 1),
  start_time time not null,
  animal_kind text not null,
  head_count integer not null check (head_count between 1 and 500),
  notes text,
  status text not null default 'requested'
    check (status in ('requested', 'confirmed', 'declined', 'cancelled', 'completed')),
  call_note text,
  confirmed_by text,
  confirmed_at timestamptz,
  decline_note text,
  cancelled_by text,
  cancelled_at timestamptz,
  cancel_note text,
  change_request text check (change_request in ('cancel', 'move')),
  change_note text,
  preferred_date date,
  preferred_slot smallint check (preferred_slot between 0 and 1),
  batch_number text,
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Two active bookings per day: slot 0 at 06:00, slot 1 at 13:00.
create unique index if not exists bookings_active_slot_idx
  on public.bookings (booking_date, slot)
  where status in ('requested', 'confirmed');

create index if not exists bookings_owner_idx on public.bookings (owner_id);
create index if not exists bookings_status_idx on public.bookings (status);

-- Every auth user gets a profile shell; the app fills in the rest.
create or replace function public.handle_new_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.owner_profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_owner on auth.users;
create trigger on_auth_user_created_owner
  after insert on auth.users
  for each row execute function public.handle_new_owner();

create or replace function public.touch_owner_profile()
returns trigger
language plpgsql
as $$
begin
  new.email := old.email;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists owner_profiles_touch on public.owner_profiles;
create trigger owner_profiles_touch
  before update on public.owner_profiles
  for each row execute function public.touch_owner_profile();

-- Confirmation requires the call note.
create or replace function public.guard_booking_update()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    if new.call_note is null or btrim(new.call_note) = '' then
      raise exception 'Add the call note before confirming a booking.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists bookings_guard on public.bookings;
create trigger bookings_guard
  before update on public.bookings
  for each row execute function public.guard_booking_update();

alter table public.owner_profiles enable row level security;
alter table public.bookings enable row level security;

revoke all on public.owner_profiles from anon, authenticated;
revoke all on public.bookings from anon, authenticated;

grant select, insert on public.owner_profiles to authenticated;
grant update (email, farm_name, contact_name, phone, address, latitude, longitude)
  on public.owner_profiles to authenticated;
grant select on public.bookings to authenticated;

drop policy if exists owner_profiles_select_own on public.owner_profiles;
create policy owner_profiles_select_own on public.owner_profiles
  for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists owner_profiles_insert_own on public.owner_profiles;
create policy owner_profiles_insert_own on public.owner_profiles
  for insert to authenticated
  with check (
    id = (select auth.uid())
    and email = coalesce((select auth.jwt() ->> 'email'), '')
  );

drop policy if exists owner_profiles_update_own on public.owner_profiles;
create policy owner_profiles_update_own on public.owner_profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists bookings_select_own on public.bookings;
create policy bookings_select_own on public.bookings
  for select to authenticated
  using (owner_id = (select auth.uid()));

-- Create a booking. The unique index enforces two active bookings per day.
create or replace function public.create_booking(
  p_animal_kind text,
  p_head_count integer,
  p_booking_date date,
  p_slot smallint,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_profile public.owner_profiles;
  v_booking public.bookings;
begin
  if v_owner is null then
    return jsonb_build_object('ok', false, 'error', 'Sign in to book a batch.');
  end if;

  select * into v_profile from public.owner_profiles where id = v_owner;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Create your owner profile first.');
  end if;

  if btrim(v_profile.farm_name) = ''
     or btrim(v_profile.contact_name) = ''
     or btrim(v_profile.phone) = ''
     or btrim(v_profile.email) = ''
     or btrim(v_profile.address) = ''
     or v_profile.latitude is null
     or v_profile.longitude is null then
    return jsonb_build_object('ok', false, 'error', 'Complete your farm profile before booking.');
  end if;

  if p_booking_date < current_date then
    return jsonb_build_object('ok', false, 'error', 'Choose today or a later date.');
  end if;
  if p_slot is null or p_slot not in (0, 1) then
    return jsonb_build_object('ok', false, 'error', 'Choose a valid pickup time.');
  end if;
  if p_head_count is null or p_head_count < 1 or p_head_count > 500 then
    return jsonb_build_object('ok', false, 'error', 'Head count must be between 1 and 500.');
  end if;
  if btrim(coalesce(p_animal_kind, '')) = '' or char_length(p_animal_kind) > 40 then
    return jsonb_build_object('ok', false, 'error', 'Choose the animal kind.');
  end if;

  insert into public.bookings (
    owner_id, booking_date, slot, start_time, animal_kind, head_count, notes, status
  )
  values (
    v_owner,
    p_booking_date,
    p_slot,
    case p_slot when 0 then '06:00'::time else '13:00'::time end,
    btrim(p_animal_kind),
    p_head_count,
    nullif(btrim(coalesce(p_notes, '')), ''),
    'requested'
  )
  returning * into v_booking;

  return jsonb_build_object('ok', true, 'booking', to_jsonb(v_booking));
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'That day or time was just booked. Pick another slot.');
end;
$$;

-- Owner-initiated cancellation or move request. Never changes the booking directly.
create or replace function public.request_booking_change(
  p_booking_id uuid,
  p_request text,
  p_note text default null,
  p_preferred_date date default null,
  p_preferred_slot smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_booking public.bookings;
begin
  if v_owner is null then
    return jsonb_build_object('ok', false, 'error', 'Sign in first.');
  end if;
  if p_request not in ('cancel', 'move') then
    return jsonb_build_object('ok', false, 'error', 'Choose cancel or move.');
  end if;

  select * into v_booking
  from public.bookings
  where id = p_booking_id and owner_id = v_owner;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'That booking was not found.');
  end if;
  if v_booking.status not in ('requested', 'confirmed') then
    return jsonb_build_object('ok', false, 'error', 'This booking can no longer be changed.');
  end if;
  if v_booking.change_request is not null then
    return jsonb_build_object('ok', false, 'error', 'A change request is already waiting for the slaughterhouse.');
  end if;
  if p_request = 'move' then
    if p_preferred_date is null or p_preferred_date < current_date then
      return jsonb_build_object('ok', false, 'error', 'Choose a preferred date for the move.');
    end if;
    if p_preferred_slot is null or p_preferred_slot not in (0, 1) then
      return jsonb_build_object('ok', false, 'error', 'Choose a preferred time for the move.');
    end if;
  end if;

  update public.bookings
  set change_request = p_request,
      change_note = nullif(btrim(coalesce(p_note, '')), ''),
      preferred_date = case when p_request = 'move' then p_preferred_date else null end,
      preferred_slot = case when p_request = 'move' then p_preferred_slot else null end
  where id = p_booking_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- Calendar counts without exposing other owners.
create or replace function public.booking_calendar(p_from date, p_to date)
returns table(day date, booked integer, taken_slots integer[])
language sql
security definer
set search_path = public
as $$
  select
    d::date as day,
    coalesce(count(b.id), 0)::integer as booked,
    coalesce(
      array_agg(b.slot order by b.slot) filter (where b.id is not null),
      '{}'::integer[]
    ) as taken_slots
  from generate_series(p_from, p_to, interval '1 day') d
  left join public.bookings b
    on b.booking_date = d::date
   and b.status in ('requested', 'confirmed')
  group by d
  order by d;
$$;

revoke all on function public.create_booking(text, integer, date, smallint, text) from public;
revoke all on function public.request_booking_change(uuid, text, text, date, smallint) from public;
revoke all on function public.booking_calendar(date, date) from public;
grant execute on function public.create_booking(text, integer, date, smallint, text) to authenticated;
grant execute on function public.request_booking_change(uuid, text, text, date, smallint) to authenticated;
grant execute on function public.booking_calendar(date, date) to authenticated;
