import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Spinner } from '../components/ui'
import { api, tokenStore } from '../lib/api'
import { DEFAULT_TZ } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Role, User } from '../lib/types'

type Status = 'loading' | 'authenticated' | 'guest'

interface AuthValue {
  user: User | null
  status: Status
  timezone: string
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setUser: (user: User) => void
}

const AuthContext = createContext<AuthValue | null>(null)

interface TokenResponse {
  data: { token: string; user: User }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  const [status, setStatus] = useState<Status>(() => (tokenStore.get() ? 'loading' : 'guest'))
  const queryClient = useQueryClient()
  const { setLocale } = useI18n()

  const setUser = useCallback(
    (next: User) => {
      setUserState(next)
      if (next.locale) setLocale(next.locale)
    },
    [setLocale],
  )

  useEffect(() => {
    if (!tokenStore.get()) return
    let cancelled = false
    api
      .get<{ data: User }>('/me')
      .then((res) => {
        if (cancelled) return
        setUser(res.data)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        tokenStore.set(null)
        setStatus('guest')
      })
    return () => {
      cancelled = true
    }
  }, [setUser])

  useEffect(() => {
    const onUnauthorized = () => {
      setUserState(null)
      setStatus('guest')
      queryClient.clear()
    }
    window.addEventListener('lumina:unauthorized', onUnauthorized)
    return () => window.removeEventListener('lumina:unauthorized', onUnauthorized)
  }, [queryClient])

  const accept = useCallback(
    (res: TokenResponse) => {
      tokenStore.set(res.data.token)
      setUser(res.data.user)
      setStatus('authenticated')
    },
    [setUser],
  )

  const login = useCallback(
    async (identifier: string, password: string) => {
      accept(await api.post<TokenResponse>('/auth/login', { identifier, password, device_name: 'lumina-web' }))
    },
    [accept],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // The token may already be invalid; logging out locally is enough.
    }
    tokenStore.set(null)
    setUserState(null)
    setStatus('guest')
    queryClient.clear()
  }, [queryClient])

  const value = useMemo<AuthValue>(
    () => ({ user, status, timezone: user?.timezone || DEFAULT_TZ, login, logout, setUser }),
    [user, status, login, logout, setUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <Spinner label="Lumina Learn" />
      </div>
    )
  }

  if (status === 'guest') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth()
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />
  return <>{children}</>
}
