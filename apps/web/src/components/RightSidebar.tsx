import clsx from 'clsx'
import { Bell, Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import {
  dayKey,
  formatDateTime,
  localInputToIso,
  monthLabel,
  monthMatrix,
  shiftMonth,
} from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useCalendar, useReminders } from '../lib/queries'
import { useToast } from './Toast'
import { Avatar, Button, Field, TextInput } from './ui'

interface RightSidebarProps {
  onOpenProfile: () => void
}

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function RightSidebar({ onOpenProfile }: RightSidebarProps) {
  const { user, timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [todayStr] = useState(() => dayKey(new Date(), timezone))
  const [month, setMonth] = useState(() => todayStr.slice(0, 7))
  const [selectedDay, setSelectedDay] = useState(todayStr)
  const [addingReminder, setAddingReminder] = useState(false)
  const [remTitle, setRemTitle] = useState('')
  const [remWhen, setRemWhen] = useState('')

  const calendarQuery = useCalendar(month)
  const remindersQuery = useReminders()

  const createReminder = useApiMutation<{ title: string; remind_at: string }, unknown>(
    (payload) => api.post('/reminders', payload),
    [keys.reminders, keys.dashboard, ['calendar']],
  )

  const toggleReminder = useApiMutation<{ id: string; done: boolean }, unknown>(
    ({ id, done }) => api.patch(`/reminders/${id}`, { done }),
    [keys.reminders, keys.dashboard, ['calendar']],
  )

  const deleteReminder = useApiMutation<string, void>(
    (id) => api.delete(`/reminders/${id}`),
    [keys.reminders, keys.dashboard, ['calendar']],
  )

  const eventsByDay = useMemo(() => {
    const map = new Map<string, number>()
    for (const ev of calendarQuery.data?.events ?? []) {
      const key = dayKey(ev.at, timezone)
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return map
  }, [calendarQuery.data, timezone])

  const selectedDayEvents = useMemo(
    () => (calendarQuery.data?.events ?? []).filter((ev) => dayKey(ev.at, timezone) === selectedDay),
    [calendarQuery.data, selectedDay, timezone],
  )

  const [yearNum, monthNum] = month.split('-').map(Number)
  const cells = useMemo(() => monthMatrix(yearNum, monthNum), [yearNum, monthNum])
  const weekdays = locale === 'id' ? WEEKDAYS_ID : WEEKDAYS_EN
  const reminders = (remindersQuery.data ?? []).slice(0, 5)

  const handleAddReminder = async (event: FormEvent) => {
    event.preventDefault()
    if (!remTitle.trim() || !remWhen) return
    await createReminder.mutateAsync({
      title: remTitle.trim(),
      remind_at: localInputToIso(remWhen, timezone),
    })
    setRemTitle('')
    setRemWhen('')
    setAddingReminder(false)
    toast(t('reminders.created'))
  }

  return (
    <aside className="flex w-full shrink-0 flex-col gap-7 border-t border-slate-100 bg-white p-6 xl:w-[300px] xl:border-l xl:border-t-0">
      {/* Profile Widget */}
      {user && (
        <div className="flex flex-col items-center pt-1 text-center">
          <div className="mb-3 h-20 w-20 rounded-full bg-gradient-to-tr from-slatebrand/30 to-coralbrand/30 p-1">
            <Avatar name={user.name} src={user.avatar_url} size="xl" />
          </div>
          <h3 className="text-base font-bold text-ink">{user.name}</h3>
          <p className="mt-0.5 mb-3 text-xs text-muted">{user.headline || t(`role.${user.role}`)}</p>
          <Button size="sm" onClick={onOpenProfile} className="px-6 py-2">
            {t('profile.button')}
          </Button>
        </div>
      )}

      {/* Interactive Calendar Widget */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            aria-label={t('calendar.prev')}
            className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          </button>
          <Link to="/calendar" className="text-sm font-bold text-ink hover:text-slatebrand">
            {monthLabel(month, locale)}
          </Link>
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            aria-label={t('calendar.next')}
            className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
          {weekdays.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {cells.map((cell) => {
            const count = eventsByDay.get(cell.key) ?? 0
            const isSelected = cell.key === selectedDay
            const isToday = cell.key === todayStr
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDay(cell.key)}
                className={clsx(
                  'relative grid h-8 w-full place-items-center rounded-xl text-xs font-medium transition-colors',
                  isSelected
                    ? 'bg-coralbrand font-bold text-white'
                    : isToday
                      ? 'bg-slatebrand/15 font-bold text-ink'
                      : cell.inMonth
                        ? 'text-ink hover:bg-subtle'
                        : 'text-muted/45 hover:bg-subtle/60',
                )}
              >
                <span>{cell.day}</span>
                {count > 0 && (
                  <span
                    className={clsx(
                      'absolute bottom-1 h-1 w-1 rounded-full',
                      isSelected ? 'bg-white' : 'bg-coralbrand',
                    )}
                  />
                )}
              </button>
            )
          })}
        </div>

        {selectedDayEvents.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-2xl bg-subtle p-3">
            {selectedDayEvents.slice(0, 3).map((ev) => (
              <div key={`${ev.type}-${ev.id}`} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate font-semibold text-ink">{ev.title}</span>
                <span className="shrink-0 text-muted">{ev.course ?? t(`calendar.type.${ev.type}`)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reminders Widget */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-bold text-ink">{t('reminders.title')}</h4>
          <button
            type="button"
            onClick={() => setAddingReminder((v) => !v)}
            aria-label={t('reminders.add')}
            className="grid h-7 w-7 place-items-center rounded-lg bg-subtle text-ink transition-colors hover:bg-slatebrand hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        {addingReminder && (
          <form onSubmit={handleAddReminder} className="mb-3 space-y-2 rounded-2xl bg-subtle p-3">
            <Field label={t('reminders.what')}>
              {(id) => (
                <TextInput
                  id={id}
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  className="py-1.5 text-xs"
                  required
                />
              )}
            </Field>
            <Field label={t('reminders.when')}>
              {(id) => (
                <TextInput
                  id={id}
                  type="datetime-local"
                  value={remWhen}
                  onChange={(e) => setRemWhen(e.target.value)}
                  className="py-1.5 text-xs"
                  required
                />
              )}
            </Field>
            <div className="flex justify-end gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => setAddingReminder(false)}>
                {t('action.cancel')}
              </Button>
              <Button size="sm" type="submit" loading={createReminder.isPending}>
                {t('action.add')}
              </Button>
            </div>
          </form>
        )}

        {reminders.length === 0 ? (
          <p className="text-xs text-muted">{t('reminders.empty')}</p>
        ) : (
          <div className="space-y-3">
            {reminders.map((rem) => (
              <div key={rem.id} className="group flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void toggleReminder.mutateAsync({ id: rem.id, done: !rem.is_done })}
                  aria-label={t('reminders.markDone')}
                  className={clsx(
                    'grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors',
                    rem.is_done
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-subtle text-ink group-hover:bg-slatebrand group-hover:text-white',
                  )}
                >
                  {rem.is_done ? <Check className="h-4 w-4" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={clsx('truncate text-xs font-bold text-ink', rem.is_done && 'line-through opacity-60')}>
                    {rem.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(rem.remind_at, timezone, locale)}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteReminder.mutateAsync(rem.id)
                    toast(t('reminders.deleted'))
                  }}
                  aria-label={t('action.delete')}
                  className="rounded-lg p-1 text-muted opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
