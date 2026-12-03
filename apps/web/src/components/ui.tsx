import clsx from 'clsx'
import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'
import { initials } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Theme } from '../lib/types'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'coral'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md'
  loading?: boolean
}

const variants: Record<Variant, string> = {
  primary: 'bg-slatebrand text-white hover:bg-slatebrand-dark shadow-xs',
  secondary: 'bg-white text-ink hover:bg-slatebrand hover:text-white shadow-xs',
  ghost: 'bg-transparent text-ink hover:bg-subtle',
  danger: 'bg-white text-red-600 border border-red-200 hover:bg-red-50',
  coral: 'bg-coralbrand text-white hover:brightness-95 shadow-xs',
}

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        size === 'sm' ? 'px-3.5 py-1.5 text-xs' : 'px-6 py-2.5 text-sm',
        variants[variant],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={clsx('rounded-3xl bg-white p-5 shadow-xs sm:p-6', className)}>{children}</section>
}

export function SectionHeader({ title, action, as: Tag = 'h2' }: { title: ReactNode; action?: ReactNode; as?: 'h1' | 'h2' | 'h3' }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <Tag className={clsx('font-bold text-ink', Tag === 'h1' ? 'text-xl sm:text-2xl' : 'text-base')}>{title}</Tag>
      {action}
    </div>
  )
}

const tones = {
  slate: 'bg-slatebrand/15 text-[#4c5b86]',
  coral: 'bg-coralbrand/15 text-[#b8384b]',
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-800',
  gray: 'bg-subtle text-muted',
  ink: 'bg-ink text-white',
} as const

export function Badge({ tone = 'gray', children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold', tones[tone], className)}>
      {children}
    </span>
  )
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n()
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-muted">
      <Loader2 className="h-5 w-5 animate-spin text-slatebrand" aria-hidden />
      <span>{label ?? t('state.loading')}</span>
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('animate-pulse rounded-2xl bg-white/70', className)} />
}

export function EmptyState({ title, children, icon }: { title?: string; children?: ReactNode; icon?: ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-white px-6 py-12 text-center shadow-xs">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-subtle text-slatebrand">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden />}
      </div>
      <p className="text-sm font-semibold text-ink">{title ?? t('state.empty')}</p>
      {children && <div className="mt-1 max-w-sm text-xs text-muted">{children}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const { t } = useI18n()
  const message = error instanceof Error ? error.message : t('state.error')
  return (
    <div role="alert" className="flex flex-col items-center rounded-3xl bg-white px-6 py-10 text-center shadow-xs">
      <AlertCircle className="mb-2 h-7 w-7 text-coralbrand" aria-hidden />
      <p className="text-sm font-semibold text-ink">{t('state.error')}</p>
      <p className="mt-1 text-xs text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          {t('action.retry')}
        </Button>
      )}
    </div>
  )
}

const avatarGradients = ['card-grad-indigo', 'card-grad-dusk', 'card-grad-sunset']

export function Avatar({ name, src, size = 'md', className }: { name: string; src?: string | null; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const sizes = { sm: 'h-7 w-7 text-[10px]', md: 'h-9 w-9 text-xs', lg: 'h-12 w-12 text-sm', xl: 'h-full w-full text-2xl' }
  const gradient = avatarGradients[(name.charCodeAt(0) || 0) % avatarGradients.length]
  if (src) {
    return <img src={src} alt={name} className={clsx('rounded-full object-cover', sizes[size], className)} />
  }
  return (
    <span aria-label={name} role="img" className={clsx('inline-grid place-items-center rounded-full font-bold text-white', gradient, sizes[size], className)}>
      {initials(name)}
    </span>
  )
}

export function themeClass(theme: Theme | undefined): string {
  return `card-grad-${theme ?? 'indigo'}`
}

export function ProgressBar({ value, light }: { value: number; light?: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div
      className={clsx('h-1.5 w-full overflow-hidden rounded-full', light ? 'bg-white/30' : 'bg-subtle')}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={clsx('h-full rounded-full', light ? 'bg-white' : 'bg-slatebrand')} style={{ width: `${pct}%` }} />
    </div>
  )
}

interface FieldProps {
  label: string
  error?: string
  hint?: ReactNode
  children: (id: string, describedBy: string | undefined) => ReactNode
}

export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-ink">
        {label}
      </label>
      {children(id, describedBy)}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-[11px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-[11px] font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-slatebrand focus:outline-none focus:ring-2 focus:ring-slatebrand/30'

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(inputClass, props.className)} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} {...props} className={clsx(inputClass, 'resize-y', props.className)} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={clsx(inputClass, 'pr-8', props.className)} />
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[] }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-xs">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          onClick={() => onChange(item.value)}
          className={clsx(
            'shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
            value === item.value ? 'bg-slatebrand text-white' : 'text-muted hover:bg-subtle hover:text-ink',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function Pagination({ page, lastPage, onPage }: { page: number; lastPage: number; onPage: (p: number) => void }) {
  if (lastPage <= 1) return null
  return (
    <nav className="mt-5 flex items-center justify-center gap-2 text-xs" aria-label="Pagination">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        &lsaquo;
      </Button>
      <span className="font-semibold text-muted">
        {page} / {lastPage}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
        &rsaquo;
      </Button>
    </nav>
  )
}
