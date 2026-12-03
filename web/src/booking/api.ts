import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Booking, BookingInput, BookingStage, CalendarDay, OwnerProfile } from './types'

interface ProfileRow {
  id: string
  email: string
  farm_name: string
  contact_name: string
  phone: string
  address: string
  latitude: number | null
  longitude: number | null
  updated_at: string | null
}

interface BookingRow {
  id: string
  reference: string
  owner_id: string
  booking_date: string
  slot: number
  start_time: string
  animal_kind: string
  head_count: number
  notes: string | null
  status: Booking['status']
  call_note: string | null
  confirmed_at: string | null
  decline_note: string | null
  cancelled_at: string | null
  change_request: Booking['changeRequest']
  change_note: string | null
  preferred_date: string | null
  preferred_slot: number | null
  batch_number: string | null
  scheduled_at: string | null
  created_at: string
}

interface CalendarRow {
  day: string
  booked: number
  taken_slots: number[] | null
}

function mapProfile(row: ProfileRow): OwnerProfile {
  return {
    id: row.id,
    email: row.email,
    farmName: row.farm_name,
    contactName: row.contact_name,
    phone: row.phone,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    updatedAt: row.updated_at,
  }
}

function mapBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    reference: row.reference,
    ownerId: row.owner_id,
    bookingDate: row.booking_date,
    slot: row.slot,
    startTime: row.start_time,
    animalKind: row.animal_kind,
    headCount: row.head_count,
    notes: row.notes,
    status: row.status,
    callNote: row.call_note,
    confirmedAt: row.confirmed_at,
    declineNote: row.decline_note,
    cancelledAt: row.cancelled_at,
    changeRequest: row.change_request,
    changeNote: row.change_note,
    preferredDate: row.preferred_date,
    preferredSlot: row.preferred_slot,
    batchNumber: row.batch_number,
    scheduledAt: row.scheduled_at,
    createdAt: row.created_at,
  }
}

function fail(message: string): never {
  throw new Error(message)
}

export function profileIsComplete(profile: OwnerProfile | null): boolean {
  return Boolean(
    profile &&
      profile.farmName.trim() &&
      profile.contactName.trim() &&
      profile.phone.trim() &&
      profile.email.trim() &&
      profile.address.trim() &&
      profile.latitude !== null &&
      profile.longitude !== null,
  )
}

export async function loadProfile(userId: string): Promise<OwnerProfile | null> {
  const { data, error } = await supabase
    .from('owner_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) fail(error.message)
  return data ? mapProfile(data as ProfileRow) : null
}

export async function saveProfile(
  user: User,
  input: Omit<OwnerProfile, 'id' | 'updatedAt'>,
): Promise<OwnerProfile> {
  const values = {
    farm_name: input.farmName.trim(),
    contact_name: input.contactName.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    latitude: input.latitude,
    longitude: input.longitude,
  }

  const { data: updated, error: updateError } = await supabase
    .from('owner_profiles')
    .update(values)
    .eq('id', user.id)
    .select('*')
    .maybeSingle()

  if (updateError) fail(updateError.message)
  if (updated) return mapProfile(updated as ProfileRow)

  const { data, error } = await supabase
    .from('owner_profiles')
    .insert({
      id: user.id,
      email: user.email ?? input.email,
      ...values,
    })
    .select('*')
    .single()

  if (error) fail(error.message)
  return mapProfile(data as ProfileRow)
}

export async function loadBookings(userId: string): Promise<Booking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .eq('owner_id', userId)
    .order('booking_date', { ascending: false })
    .order('slot', { ascending: false })

  if (error) fail(error.message)
  return ((data ?? []) as BookingRow[]).map(mapBooking)
}

export async function loadCalendar(from: string, to: string): Promise<CalendarDay[]> {
  const { data, error } = await supabase.rpc('booking_calendar', {
    p_from: from,
    p_to: to,
  })

  if (error) fail(error.message)
  return ((data ?? []) as CalendarRow[]).map((row) => ({
    day: row.day,
    booked: row.booked,
    takenSlots: row.taken_slots ?? [],
  }))
}

export async function loadBookingStage(bookingId: string): Promise<BookingStage | null> {
  const { data, error } = await supabase.rpc('get_booking_stage', {
    p_booking_id: bookingId,
  })

  if (error) fail(error.message)
  const result = data as {
    ok: boolean
    error?: string
    batchNumber: string | null
    currentStage: number | null
    completedStages: number[] | null
    updatedAt: string | null
  }
  if (!result.ok) fail(result.error ?? 'The batch stage could not be read.')
  if (!result.batchNumber || result.currentStage === null) return null

  return {
    batchNumber: result.batchNumber,
    currentStage: result.currentStage,
    completedStages: result.completedStages ?? [],
    updatedAt: result.updatedAt,
  }
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  const { data, error } = await supabase.rpc('create_booking', {
    p_animal_kind: input.animalKind,
    p_head_count: input.headCount,
    p_booking_date: input.bookingDate,
    p_slot: input.slot,
    p_notes: input.notes.trim() || null,
  })

  if (error) fail(error.message)
  const result = data as { ok: boolean; error?: string; booking?: BookingRow }
  if (!result.ok || !result.booking) fail(result.error ?? 'The booking could not be saved.')
  return mapBooking(result.booking)
}

export async function requestBookingChange(
  bookingId: string,
  request: 'cancel' | 'move',
  note: string,
  preferredDate: string | null,
  preferredSlot: number | null,
): Promise<void> {
  const { data, error } = await supabase.rpc('request_booking_change', {
    p_booking_id: bookingId,
    p_request: request,
    p_note: note.trim() || null,
    p_preferred_date: preferredDate,
    p_preferred_slot: preferredSlot,
  })

  if (error) fail(error.message)
  const result = data as { ok: boolean; error?: string }
  if (!result.ok) fail(result.error ?? 'The request could not be sent.')
}

export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) fail(error.message)
  return data.session !== null
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) fail(error.message)
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) fail(error.message)
}

export async function changePassword(
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  })
  if (verifyError) fail('The current password is not correct.')

  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) fail(error.message)
}
