import { Eye, EyeOff, Globe } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { LoginIllustration, Logo } from '../components/Brand'
import { Button } from '../components/ui'
import { ApiError } from '../lib/api'
import { useI18n } from '../lib/i18n'

const DEMO_ACCOUNTS = [
  { label: 'Mahasiswa (20260001)', id: '20260001' },
  { label: 'Dosen (nadia)', id: 'nadia@lumina.test' },
  { label: 'Admin', id: 'admin@lumina.test' },
]

export function LoginPage() {
  const { status, login } = useAuth()
  const { t, locale, setLocale } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)

  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(identifier.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(500, t('state.error')))
    } finally {
      setSubmitting(false)
    }
  }

  const idError = error?.first('identifier') ?? error?.first('email')
  const pwError = error?.first('password')

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-canvas p-4 sm:p-6 lg:p-10">
      {/* Decorative Organic Blobs (Outside Card) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <svg
          className="absolute -right-24 -top-24 h-auto w-[420px] opacity-60 sm:w-[600px]"
          viewBox="0 0 600 600"
          fill="none"
        >
          <defs>
            <linearGradient id="luminaBlobTop" x1="0" y1="0" x2="600" y2="600" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#b8c3e0" />
              <stop offset="100%" stopColor="#637cb8" />
            </linearGradient>
          </defs>
          <path
            d="M480.5 32.5C562.5 85.5 612 195 588 296C564 397 466.5 489.5 362 511.5C257.5 533.5 146 485 88.5 397.5C31 310 27.5 183.5 92.5 98.5C157.5 13.5 398.5 -20.5 480.5 32.5Z"
            fill="url(#luminaBlobTop)"
          />
        </svg>

        <svg
          className="absolute -bottom-32 -left-24 h-auto w-[400px] opacity-70 sm:w-[580px]"
          viewBox="0 0 600 600"
          fill="none"
        >
          <defs>
            <linearGradient id="luminaBlobBottom" x1="0" y1="600" x2="550" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7c8cb8" />
              <stop offset="100%" stopColor="#f27c8c" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path
            d="M120 120C210 60 350 90 430 180C510 270 530 420 450 510C370 600 190 630 90 550C-10 470 -30 280 20 190C45 145 80 146 120 120Z"
            fill="url(#luminaBlobBottom)"
          />
        </svg>

        <div className="absolute left-[20%] top-14 hidden h-24 w-24 rounded-full bg-slatebrand/25 blur-sm md:block" />
      </div>

      {/* Main Framed Card Container */}
      <main className="bg-grain relative z-10 w-full max-w-[1160px] overflow-hidden rounded-[28px] border-[3px] border-[#425a9c] bg-white shadow-2xl shadow-[#425a9c]/10 sm:rounded-[34px] sm:border-[3.5px]">
        <header className="flex items-center justify-between px-7 pt-7 sm:px-12 sm:pt-10 lg:px-16">
          <Logo />
          <button
            type="button"
            onClick={() => setLocale(locale === 'id' ? 'en' : 'id')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-subtle px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-slatebrand hover:text-white"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden />
            {locale === 'id' ? 'ID' : 'EN'}
          </button>
        </header>

        <div className="grid grid-cols-1 items-center gap-10 px-7 pb-12 pt-8 sm:px-12 sm:pb-16 sm:pt-10 lg:grid-cols-12 lg:gap-4 lg:px-16 lg:py-14">
          {/* Left Column: Form */}
          <div className="mx-auto w-full max-w-md lg:col-span-5 lg:mx-0 lg:pl-6">
            <div className="mb-8 sm:mb-10">
              <h1 className="mb-2.5 text-3xl font-bold tracking-tight text-ink sm:text-[36px]">{t('auth.login')}</h1>
              <p className="max-w-[300px] text-xs leading-relaxed text-muted sm:text-[13px]">{t('auth.subtitle')}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="login-identifier" className="mb-2 block text-xs font-semibold text-muted">
                  {t('auth.identifier')}
                </label>
                <div className="input-underline border-b border-slate-200 pb-2">
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    placeholder={t('auth.identifier')}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-300 focus:outline-none"
                  />
                </div>
                {idError && <p className="mt-1.5 text-[11px] font-medium text-red-600">{idError}</p>}
              </div>

              <div>
                <label htmlFor="login-password" className="mb-2 block text-xs font-semibold text-muted">
                  {t('auth.password')}
                </label>
                <div className="input-underline flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t('auth.password')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-slate-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                    className="p-1 text-slate-400 transition-colors hover:text-[#425a9c] focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
                {pwError && <p className="mt-1.5 text-[11px] font-medium text-red-600">{pwError}</p>}
              </div>

              {error && !Object.keys(error.errors).length && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                  {error.message}
                </p>
              )}

              <div className="pt-2">
                <Button
                  type="submit"
                  loading={submitting}
                  className="h-11 w-40 rounded-[6px] bg-[#425a9c] text-xs font-semibold uppercase tracking-wider text-white shadow-md shadow-[#425a9c]/30 hover:bg-[#364b85]"
                >
                  {t('auth.login')}
                </Button>
              </div>
            </form>

            <p className="mt-6 text-[11px] text-muted">{t('auth.campusManaged')}</p>

            <div className="mt-3 rounded-2xl bg-subtle p-3 text-[11px] text-muted">
              <p className="font-semibold text-ink/80">{t('auth.demo')}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setIdentifier(acc.id)
                      setPassword('password')
                    }}
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-ink shadow-2xs transition-colors hover:bg-slatebrand hover:text-white"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Vector Illustration */}
          <div className="relative flex items-center justify-center lg:col-span-7">
            <LoginIllustration />
          </div>
        </div>
      </main>
    </div>
  )
}
