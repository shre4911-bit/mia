import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext } from './auth'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isOwner, setIsOwner] = useState(false)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState('')

  const verifyOwner = useCallback(async (nextUser) => {
    setUser(nextUser)
    setIsOwner(false)
    setError('')
    if (!nextUser || !supabase) {
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error: ownerError } = await supabase.rpc('is_site_owner')
    if (ownerError) {
      setError(ownerError.message)
      setLoading(false)
      return
    }
    setIsOwner(data === true)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(sessionError.message)
      verifyOwner(data.session?.user ?? null)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) window.setTimeout(() => {
        if (active) verifyOwner(session?.user ?? null)
      }, 0)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [verifyOwner])

  const value = useMemo(() => ({ user, isOwner, loading, error, verifyOwner }), [user, isOwner, loading, error, verifyOwner])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
