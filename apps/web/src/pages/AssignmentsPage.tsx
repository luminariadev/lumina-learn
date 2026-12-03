import { CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  SectionHeader,
  Select,
  Skeleton,
  Tabs,
  themeClass,
} from '../components/ui'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { useAssignments, useClassroom } from '../lib/queries'

export function AssignmentsPage() {
  const { timezone } = useAuth()
  const { t, locale } = useI18n()

  const [due, setDue] = useState<'upcoming' | 'overdue' | 'all'>('upcoming')
  const [course, setCourse] = useState('')
  const [page, setPage] = useState(1)

  const coursesQuery = useClassroom()
  const query = useAssignments({ due, course: course || undefined, page })

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <SectionHeader as="h1" title={t('assignments.title')} />
        <div className="w-full sm:w-56">
          <Select
            aria-label={t('table.class')}
            value={course}
            onChange={(e) => {
              setCourse(e.target.value)
              setPage(1)
            }}
          >
            <option value="">{t('videos.allCategories')}</option>
            {(coursesQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.slug}>
                {c.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Tabs
        value={due}
        onChange={(next) => {
          setDue(next)
          setPage(1)
        }}
        items={[
          { value: 'upcoming', label: t('assignments.upcoming') },
          { value: 'overdue', label: t('assignments.overdue') },
          { value: 'all', label: t('assignments.all') },
        ]}
      />

      {query.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (query.data?.data ?? []).length === 0 ? (
        <EmptyState title={t('assignments.empty')} />
      ) : (
        <>
          <div className="space-y-3">
            {query.data!.data.map((a) => {
              const sub = a.my_submission
              const subTone =
                sub?.status === 'graded' || sub?.status === 'returned'
                  ? 'green'
                  : sub?.status === 'submitted'
                    ? 'slate'
                    : sub?.status === 'late'
                      ? 'amber'
                      : 'coral'

              return (
                <Link key={a.id} to={`/assignments/${a.id}`} className="block">
                  <Card className="transition-shadow hover:shadow-md">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {a.course && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${themeClass(a.course.theme)}`}
                            >
                              {a.course.title}
                            </span>
                          )}
                          <Badge tone="slate">{a.kind_label}</Badge>
                          <Badge tone={a.priority === 'high' ? 'coral' : a.priority === 'medium' ? 'amber' : 'gray'}>
                            {a.priority}
                          </Badge>
                        </div>

                        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                          <ClipboardList className="h-4 w-4 shrink-0 text-slatebrand" aria-hidden />
                          <span className="truncate">{a.title}</span>
                        </h2>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                            {a.due_at
                              ? t('assignments.due', { time: formatDateTime(a.due_at, timezone, locale) })
                              : t('assignments.noDue')}
                          </span>
                          <span>{t('assignments.points', { score: a.max_score })}</span>
                          <span>{t('assignments.estHours', { hours: a.estimated_hours })}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                        <Badge tone={subTone}>
                          {sub ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden />
                              {sub.status}
                            </>
                          ) : (
                            t('assignments.notSubmitted')
                          )}
                        </Badge>
                        {sub?.score !== null && sub?.score !== undefined && (
                          <span className="text-xs font-bold text-emerald-700">
                            {t('assignments.gradeLabel', { score: sub.score, max: a.max_score })}
                          </span>
                        )}
                      </div>
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
          <Pagination page={query.data!.meta.current_page} lastPage={query.data!.meta.last_page} onPage={setPage} />
        </>
      )}
    </div>
  )
}
