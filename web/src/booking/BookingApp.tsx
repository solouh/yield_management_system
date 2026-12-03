import { Navigate, Route, Routes } from 'react-router-dom'
import { BookingAuthProvider } from './BookingContext'
import { BookingCalendarScreen } from './BookingCalendarScreen'
import { BookingDetailScreen } from './BookingDetailScreen'
import { BookingHomeScreen } from './BookingHomeScreen'
import { BookingLoginScreen } from './BookingLoginScreen'
import { BookingProfileScreen } from './BookingProfileScreen'
import { BookingShell } from './BookingShell'
import { BookingSignupScreen } from './BookingSignupScreen'
import { BookingsScreen } from './BookingsScreen'
import { useForceLightTheme } from '../lib/useForceLightTheme'

export function BookingApp() {
  useForceLightTheme()

  return (
    <BookingAuthProvider>
      <BookingShell>
        <Routes>
          <Route index element={<BookingHomeScreen />} />
          <Route path="login" element={<BookingLoginScreen />} />
          <Route path="signup" element={<BookingSignupScreen />} />
          <Route path="calendar" element={<BookingCalendarScreen />} />
          <Route path="bookings" element={<BookingsScreen />} />
          <Route path="bookings/:bookingId" element={<BookingDetailScreen />} />
          <Route path="profile" element={<BookingProfileScreen />} />
          <Route path="*" element={<Navigate replace to="/book" />} />
        </Routes>
      </BookingShell>
    </BookingAuthProvider>
  )
}
