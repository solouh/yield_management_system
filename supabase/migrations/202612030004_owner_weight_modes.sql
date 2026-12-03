-- Owner weight entry modes: per tag or one total weight.
-- Run after 202612030002_owner_booking.sql. Safe to re-run.

alter table public.owner_submissions
  add column if not exists weight_mode text not null default 'per_tag'
  check (weight_mode in ('per_tag', 'total'));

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
    'weightMode', coalesce(v_submission.weight_mode, 'per_tag'),
    'animals', coalesce(v_submission.animals, '[]'::jsonb),
    'submittedAt', v_submission.submitted_at,
    'currentStage', coalesce(v_stage.current_stage, 0),
    'completedStages', coalesce(v_stage.completed_stages, '{}')
  );
end;
$$;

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

  insert into public.owner_submissions (link_id, animals, head_count, total_weight_kg, weight_mode)
  values (v_link.id, v_animals, v_count, v_total, 'per_tag')
  on conflict (link_id) do update
    set animals = excluded.animals,
        head_count = excluded.head_count,
        total_weight_kg = excluded.total_weight_kg,
        weight_mode = 'per_tag',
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
    'weightMode', 'per_tag',
    'submittedAt', now()
  );
end;
$$;

create or replace function public.submit_owner_total(p_token_hash text, p_total_weight_kg numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.owner_links;
  v_submission public.owner_submissions;
  v_animals jsonb := '[]'::jsonb;
  v_total numeric;
  v_each numeric;
  v_weight numeric;
  v_prefix text;
  v_index integer;
begin
  select * into v_link
  from public.owner_links
  where token_hash = p_token_hash
    and revoked_at is null
    and expires_at > now();

  if not found then
    return jsonb_build_object('ok', false, 'error', 'This link is invalid or has expired.');
  end if;

  v_total := round(p_total_weight_kg, 1);
  if v_total is null or v_total <= 0 then
    return jsonb_build_object('ok', false, 'error', 'Enter the total live weight in kg.');
  end if;
  if v_total > v_link.head_count * 2000 then
    return jsonb_build_object('ok', false, 'error', 'The total weight is too high for this head count.');
  end if;
  if v_total < v_link.head_count * 0.1 then
    return jsonb_build_object('ok', false, 'error', 'The total weight is too low for this head count.');
  end if;

  select * into v_submission
  from public.owner_submissions
  where link_id = v_link.id;

  if found and v_submission.pulled_at is not null then
    return jsonb_build_object('ok', false, 'error', 'The admin has already received this list. Ask for a new link to change it.');
  end if;

  v_each := round(v_total / v_link.head_count, 1);
  v_prefix := upper(left(v_link.animal_kind, 1));

  for v_index in 1..v_link.head_count
  loop
    if v_index = v_link.head_count then
      v_weight := round(v_total - (v_each * (v_link.head_count - 1)), 1);
    else
      v_weight := v_each;
    end if;

    v_animals := v_animals || jsonb_build_array(
      jsonb_build_object(
        'tagNumber', v_prefix || '-' || lpad(v_index::text, 3, '0'),
        'liveWeightKg', v_weight
      )
    );
  end loop;

  insert into public.owner_submissions (link_id, animals, head_count, total_weight_kg, weight_mode)
  values (v_link.id, v_animals, v_link.head_count, v_total, 'total')
  on conflict (link_id) do update
    set animals = excluded.animals,
        head_count = excluded.head_count,
        total_weight_kg = excluded.total_weight_kg,
        weight_mode = 'total',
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
    'headCount', v_link.head_count,
    'totalWeightKg', v_total,
    'weightMode', 'total',
    'submittedAt', now()
  );
end;
$$;

revoke all on function public.get_owner_link(text) from public;
revoke all on function public.submit_owner_list(text, jsonb) from public;
revoke all on function public.submit_owner_total(text, numeric) from public;
grant execute on function public.get_owner_link(text) to authenticated, anon;
grant execute on function public.submit_owner_list(text, jsonb) to authenticated, anon;
grant execute on function public.submit_owner_total(text, numeric) to authenticated, anon;
