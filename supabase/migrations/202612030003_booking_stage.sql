-- Owner-facing batch stage for a booking.
-- Run after 202612030002_owner_booking.sql. Safe to re-run.

create or replace function public.get_booking_stage(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking public.bookings;
  v_stage public.owner_stage_state;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Sign in first.');
  end if;

  select * into v_booking
  from public.bookings
  where id = p_booking_id and owner_id = auth.uid();

  if not found then
    return jsonb_build_object('ok', false, 'error', 'That booking was not found.');
  end if;

  if v_booking.batch_number is null then
    return jsonb_build_object(
      'ok', true,
      'batchNumber', null,
      'currentStage', null,
      'completedStages', '[]'::jsonb,
      'updatedAt', null
    );
  end if;

  select * into v_stage
  from public.owner_stage_state
  where batch_number = v_booking.batch_number;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'batchNumber', v_booking.batch_number,
      'currentStage', 0,
      'completedStages', '[]'::jsonb,
      'updatedAt', null
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'batchNumber', v_booking.batch_number,
    'currentStage', v_stage.current_stage,
    'completedStages', to_jsonb(v_stage.completed_stages),
    'updatedAt', v_stage.updated_at
  );
end;
$$;

revoke all on function public.get_booking_stage(uuid) from public;
grant execute on function public.get_booking_stage(uuid) to authenticated;
