export const DAILY_CAPACITY = 2

export const BOOKING_SLOTS = [
  { value: 0, start: '06:00', label: '06:00 – 13:00' },
  { value: 1, start: '13:00', label: '13:00 – 20:00' },
] as const

export type BookingStatus = 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed'

export type ChangeRequest = 'cancel' | 'move' | null

export interface OwnerProfile {
  id: string
  email: string
  farmName: string
  contactName: string
  phone: string
  address: string
  latitude: number | null
  longitude: number | null
  updatedAt: string | null
}

export interface Booking {
  id: string
  reference: string
  ownerId: string
  bookingDate: string
  slot: number
  startTime: string
  animalKind: string
  headCount: number
  notes: string | null
  status: BookingStatus
  callNote: string | null
  confirmedAt: string | null
  declineNote: string | null
  cancelledAt: string | null
  changeRequest: ChangeRequest
  changeNote: string | null
  preferredDate: string | null
  preferredSlot: number | null
  batchNumber: string | null
  scheduledAt: string | null
  createdAt: string
}

export interface CalendarDay {
  day: string
  booked: number
  takenSlots: number[]
}

export interface BookingStage {
  batchNumber: string
  currentStage: number
  completedStages: number[]
  updatedAt: string | null
}

export interface BookingInput {
  animalKind: string
  headCount: number
  bookingDate: string
  slot: number
  notes: string
}

export function slotLabel(slot: number): string {
  return BOOKING_SLOTS.find((item) => item.value === slot)?.label ?? 'Unknown time'
}

export function bookingStatusLabel(status: BookingStatus): string {
  switch (status) {
    case 'requested':
      return 'Awaiting call'
    case 'confirmed':
      return 'Confirmed'
    case 'declined':
      return 'Declined'
    case 'cancelled':
      return 'Cancelled'
    case 'completed':
      return 'Completed'
  }
}
