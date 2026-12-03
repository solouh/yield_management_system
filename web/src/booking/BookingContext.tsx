import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface BookingAuth {
  session: Session | null
  user: User | null
  loading: boolean
}

const BookingAuthContext = createContext<BookingAuth>({
  session: null,
  user: null,
  loading: true,
})

export function BookingAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session)
        setLoading(false)
      }
    })

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) {
        setSession(next)
        setLoading(false)
      }
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  return (
    <BookingAuthContext.Provider value={{ session, user: session?.user ?? null, loading }}>
      {children}
    </BookingAuthContext.Provider>
  )
}

export function useBookingAuth(): BookingAuth {
  return useContext(BookingAuthContext)
}
