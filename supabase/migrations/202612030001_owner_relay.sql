-- YieldTrack owner relay v1: one-time owner links, tag/weight submissions, stage status.
-- Run this in the Supabase SQL Editor. Safe to re-run.

create table if not exists public.owner_links (
  id uuid primary key default gen_random_uuid(),
  batch_number text not null,
  owner_name text not null,
  animal_kind text not null default 'Hog',
  head_count integer not null check (head_count between 1 and 500),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  pulled_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists owner_links_token_hash_idx on public.owner_links (token_hash);

create table if not exists public.owner_submissions (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null unique references public.owner_links(id) on delete cascade,
  animals jsonb not null,
  head_count integer not null check (head_count between 1 and 500),
  total_weight_kg numeric(10, 2) not null default 0,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  pulled_at timestamptz
);

create table if not exists public.owner_stage_state (
  batch_number text primary key,
  current_stage integer not null check (current_stage between 0 and 8),
  completed_stages integer[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.owner_links enable row level security;
alter table public.owner_submissions enable row level security;
alter table public.owner_stage_state enable row level security;

revoke all on public.owner_links from anon, authenticated;
revoke all on public.owner_submissions from anon, authenticated;
revoke all on public.owner_stage_state from anon, authenticated;

-- Owner app: read the link state by hashed token.
create or replace function public.get_owner_link(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.owner_links;
  v_submission public.owner_submissions;
  v_stage public.owner_stage_state;
begin
  select * into v_link
  from public.owner_links
  where token_hash = p_token_hash
    and revoked_at is null
    and expires_at > now();

  if not found then
    return jsonb_build_object('ok', false, 'error', 'This link is invalid or has expired.');
  end if;

  select * into v_submission
  from public.owner_submissions
  where link_id = v_link.id;

  select * into v_stage
  from public.owner_stage_state
  where batch_number = v_link.batch_number;

  return jsonb_build_object(
    'ok', true,
    'batchNumber', v_link.batch_number,
    'ownerName', v_link.owner_name,
    'animalKind', v_link.animal_kind,
    'headCount', v_link.head_count,
    'expiresAt', v_link.expires_at,
    'used', v_submission.id is not null,
    'locked', v_submission.id is not null and v_submission.pulled_at is not null,
    'animals', coalesce(v_submission.animals, '[]'::jsonb),
    'submittedAt', v_submission.submitted_at,
    'currentStage', coalesce(v_stage.current_stage, 0),
    'completedStages', coalesce(v_stage.completed_stages, '{}')
  );
end;
$$;

-- Owner app: submit or update the tag/weight list until the admin pulls it.
create or replace function public.submit_owner_list(p_token_hash text, p_animals jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.owner_links;
  v_submission public.owner_submissions;
  v_animal jsonb;
  v_animals jsonb := '[]'::jsonb;
  v_tag text;
  v_weight numeric;
  v_seen text[] := '{}';
  v_total numeric := 0;
  v_count integer := 0;
begin
  select * into v_link
  from public.owner_links
  where token_hash = p_token_hash
    and revoked_at is null
    and expires_at > now();

  if not found then
    return jsonb_build_object('ok', false, 'error', 'This link is invalid or has expired.');
  end if;

  if p_animals is null or jsonb_typeof(p_animals) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'Send a list of animals.');
  end if;

  if jsonb_array_length(p_animals) = 0 or jsonb_array_length(p_animals) > 500 then
    return jsonb_build_object('ok', false, 'error', 'Add between 1 and 500 animals.');
  end if;

  select * into v_submission
  from public.owner_submissions
  where link_id = v_link.id;

  if found and v_submission.pulled_at is not null then
    return jsonb_build_object('ok', false, 'error', 'The admin has already received this list. Ask for a new link to change it.');
  end if;

  for v_animal in select * from jsonb_array_elements(p_animals)
  loop
    v_tag := upper(btrim(coalesce(v_animal->>'tagNumber', '')));

    begin
      v_weight := (v_animal->>'liveWeightKg')::numeric;
    exception when others then
      return jsonb_build_object('ok', false, 'error', 'Every animal needs a numeric live weight.');
    end;

    if v_tag = '' or char_length(v_tag) > 40 then
      return jsonb_build_object('ok', false, 'error', 'Every animal needs a tag of 1-40 characters.');
    end if;

    if v_weight is null or v_weight <= 0 or v_weight > 2000 then
      return jsonb_build_object('ok', false, 'error', 'Live weights must be between 0.1 and 2000 kg.');
    end if;

    if v_tag = any(v_seen) then
      return jsonb_build_object('ok', false, 'error', 'Tag ' || v_tag || ' appears more than once.');
    end if;

    v_seen := array_append(v_seen, v_tag);
    v_animals := v_animals || jsonb_build_array(
      jsonb_build_object('tagNumber', v_tag, 'liveWeightKg', v_weight)
    );
    v_total := v_total + v_weight;
    v_count := v_count + 1;
  end loop;

  insert into public.owner_submissions (link_id, animals, head_count, total_weight_kg)
  values (v_link.id, v_animals, v_count, v_total)
  on conflict (link_id) do update
    set animals = excluded.animals,
        head_count = excluded.head_count,
        total_weight_kg = excluded.total_weight_kg,
        updated_at = now()
    where public.owner_submissions.pulled_at is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'The admin has already received this list. Ask for a new link to change it.');
  end if;

  update public.owner_links
  set used_at = now()
  where id = v_link.id;

  return jsonb_build_object(
    'ok', true,
    'headCount', v_count,
    'totalWeightKg', v_total,
    'submittedAt', now()
  );
end;
$$;

revoke all on function public.get_owner_link(text) from public;
revoke all on function public.submit_owner_list(text, jsonb) from public;
grant execute on function public.get_owner_link(text) to anon, authenticated;
grant execute on function public.submit_owner_list(text, jsonb) to anon, authenticated;
