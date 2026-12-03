import clsx from 'clsx'
import { Bell, Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  SectionHeader,
  Skeleton,
  TextArea,
  TextInput,
} from '../components/ui'
import { api } from '../lib/api'
import {
  dayKey,
  formatDate,
  formatDateTime,
  formatTime,
  localInputToIso,
  monthLabel,
  monthMatrix,
  shiftMonth,
} from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useCalendar, useReminders } from '../lib/queries'
import type { CalendarEvent } from '../lib/types'

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function CalendarPage() {
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [todayStr] = useState(() => dayKey(new Date(), timezone))
  const [month, setMonth] = useState(() => todayStr.slice(0, 7))
  const [selectedDay, setSelectedDay] = useState(todayStr)
  const [typeFilter, setTypeFilter] = useState<'all' | CalendarEvent['type']>('all')

  const [title, setTitle] = useState('')
  const [remindAt, setRemindAt] = useState('')
  const [note, setNote] = useState('')

  const calendarQuery = useCalendar(month)
  const remindersQuery = useReminders()

  const createReminder = useApiMutation<{ title: string; remind_at: string; note: string | null }, unknown>(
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

  const filteredEvents = useMemo(() => {
    const all = calendarQuery.data?.events ?? []
    return typeFilter === 'all' ? all : all.filter((e) => e.type === typeFilter)
  }, [calendarQuery.data, typeFilter])

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const ev of filteredEvents) {
      const k = dayKey(ev.at, timezone)
      const list = map.get(k) ?? []
      list.push(ev)
      map.set(k, list)
    }
    return map
  }, [filteredEvents, timezone])

  const [yearNum, monthNum] = month.split('-').map(Number)
  const cells = useMemo(() => monthMatrix(yearNum, monthNum), [yearNum, monthNum])
  const weekdays = locale === 'id' ? WEEKDAYS_ID : WEEKDAYS_EN
  const dayEvents = eventsByDay.get(selectedDay) ?? []

  const handleAddReminder = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !remindAt) return
    await createReminder.mutateAsync({
      title: title.trim(),
      remind_at: localInputToIso(remindAt, timezone),
      note: note.trim() || null,
    })
    setTitle('')
    setRemindAt('')
    setNote('')
    toast(t('reminders.created'))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader as="h1" title={t('calendar.title')} />
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'assignment', 'lesson', 'reminder', 'agent_task'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setTypeFilter(kind)}
              className={clsx(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                typeFilter === kind ? 'bg-slatebrand text-white' : 'bg-white text-muted hover:text-ink',
              )}
            >
              {t(`calendar.type.${kind}`)}
            </button>
          ))}
        </div>
      </div>

      {calendarQuery.isLoading ? (
        <Skeleton className="h-96" />
      ) : calendarQuery.isError ? (
        <ErrorState error={calendarQuery.error} onRetry={() => void calendarQuery.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                aria-label={t('calendar.prev')}
                className="grid h-8 w-8 place-items-center rounded-xl border border-slate-200 text-muted hover:bg-subtle hover:text-ink"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              <h2 className="text-base font-bold text-ink">{monthLabel(month, locale)}</h2>
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                aria-label={t('calendar.next')}
                className="grid h-8 w-8 place-items-center rounded-xl border border-slate-200 text-muted hover:bg-subtle hover:text-ink"
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
              {weekdays.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((cell) => {
                const items = eventsByDay.get(cell.key) ?? []
                const isSelected = cell.key === selectedDay
                const isToday = cell.key === todayStr
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDay(cell.key)}
                    className={clsx(
                      'flex min-h-[56px] flex-col items-start justify-between rounded-2xl p-2 text-left text-xs transition-colors',
                      isSelected
                        ? 'bg-coralbrand text-white'
                        : isToday
                          ? 'bg-slatebrand/15 text-ink'
                          : cell.inMonth
                            ? 'bg-subtle/60 text-ink hover:bg-subtle'
                            : 'bg-transparent text-muted/45 hover:bg-subtle/40',
                    )}
                  >
                    <span className="font-bold">{cell.day}</span>
                    {items.length > 0 && (
                      <span
                        className={clsx(
                          'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                          isSelected ? 'bg-white/25 text-white' : 'bg-coralbrand/15 text-coralbrand',
                        )}
                      >
                        {items.length}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </Card>

          <div className="space-y-5">
            <Card>
              <h2 className="mb-3 text-sm font-bold text-ink">
                {t('calendar.eventsOnDay', { date: formatDate(`${selectedDay}T12:00:00Z`, timezone, locale) })}
              </h2>
              {dayEvents.length === 0 ? (
                <p className="py-4 text-xs text-muted">{t('calendar.empty')}</p>
              ) : (
                <div className="space-y-2.5">
                  {dayEvents.map((ev) => (
                    <div key={`${ev.type}-${ev.id}`} className="rounded-2xl bg-subtle p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={ev.type === 'assignment' ? 'coral' : ev.type === 'agent_task' ? 'green' : 'slate'}>
                          {t(`calendar.type.${ev.type}`)}
                        </Badge>
                        <span className="text-muted">{formatTime(ev.at, timezone, locale)}</span>
                      </div>
                      {ev.type === 'assignment' ? (
                        <Link
                          to={`/assignments/${ev.id}`}
                          className="mt-1.5 block font-bold text-ink hover:text-slatebrand"
                        >
                          {ev.title}
                        </Link>
                      ) : (
                        <p className="mt-1.5 font-bold text-ink">{ev.title}</p>
                      )}
                      {ev.course && <p className="mt-0.5 text-muted">{ev.course}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                <Plus className="h-4 w-4 text-slatebrand" aria-hidden />
                {t('reminders.add')}
              </h2>
              <form onSubmit={handleAddReminder} className="space-y-3">
                <Field label={t('reminders.what')}>
                  {(id) => <TextInput id={id} value={title} onChange={(e) => setTitle(e.target.value)} required />}
                </Field>
                <Field label={t('reminders.when')}>
                  {(id) => (
                    <TextInput
                      id={id}
                      type="datetime-local"
                      value={remindAt}
                      onChange={(e) => setRemindAt(e.target.value)}
                      required
                    />
                  )}
                </Field>
                <Field label={t('buy.note')}>
                  {(id) => <TextArea id={id} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
                </Field>
                <Button type="submit" size="sm" loading={createReminder.isPending}>
                  {t('reminders.add')}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* Personal Reminders list */}
      <Card>
        <h2 className="mb-4 text-base font-bold text-ink">{t('reminders.title')}</h2>
        {(remindersQuery.data ?? []).length === 0 ? (
          <EmptyState title={t('reminders.empty')} />
        ) : (
          <div className="divide-y divide-slate-100">
            {remindersQuery.data!.map((rem) => (
              <div key={rem.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleReminder.mutateAsync({ id: rem.id, done: !rem.is_done })}
                    aria-label={t('reminders.markDone')}
                    className={clsx(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                      rem.is_done ? 'bg-emerald-100 text-emerald-700' : 'bg-subtle text-ink hover:bg-slatebrand hover:text-white',
                    )}
                  >
                    {rem.is_done ? <Check className="h-4 w-4" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />}
                  </button>
                  <div className="min-w-0">
                    <p className={clsx('truncate text-sm font-bold text-ink', rem.is_done && 'line-through opacity-60')}>
                      {rem.title}
                    </p>
                    <p className="text-xs text-muted">{formatDateTime(rem.remind_at, timezone, locale)}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await deleteReminder.mutateAsync(rem.id)
                    toast(t('reminders.deleted'))
                  }}
                >
                  <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
