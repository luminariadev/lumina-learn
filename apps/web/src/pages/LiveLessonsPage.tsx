import { CalendarClock, CheckCircle2, ExternalLink, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import { Badge, Button, Card, EmptyState, ErrorState, Pagination, SectionHeader, Skeleton, Tabs, themeClass } from '../components/ui'
import { ApiError, api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useLessons } from '../lib/queries'
import type { Lesson } from '../lib/types'

export function LiveLessonsPage() {
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming')
  const [page, setPage] = useState(1)

  const query = useLessons({ type: 'live', scope, page })
  const joinMutation = useApiMutation<string, { data: { meeting_url: string } }>(
    (id) => api.post(`/lessons/${id}/join`),
    [keys.lessons({ type: 'live', scope, page }), keys.dashboard],
  )

  const handleJoin = async (lesson: Lesson) => {
    try {
      const res = await joinMutation.mutateAsync(lesson.id)
      window.open(res.data.meeting_url, '_blank', 'noopener,noreferrer')
      toast(t('live.joined'))
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const opensAt = (err.data as { opens_at?: string } | null)?.opens_at
        toast(
          opensAt
            ? t('live.notOpen', { time: formatDateTime(opensAt, timezone, locale) })
            : err.message,
          'info',
        )
        return
      }
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader as="h1" title={t('live.title')} />

      <Tabs
        value={scope}
        onChange={(next) => {
          setScope(next)
          setPage(1)
        }}
        items={[
          { value: 'upcoming', label: t('live.upcoming') },
          { value: 'past', label: t('live.past') },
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
        <EmptyState title={t('live.empty')} />
      ) : (
        <>
          <div className="space-y-3">
            {query.data!.data.map((lesson) => (
              <Card key={lesson.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {lesson.course && (
                      <Link
                        to={`/courses/${lesson.course.slug}`}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${themeClass(lesson.course.theme)}`}
                      >
                        {lesson.course.title}
                      </Link>
                    )}
                    {lesson.attended && (
                      <Badge tone="green">
                        <CheckCircle2 className="h-3 w-3" aria-hidden />
                        {t('live.joined')}
                      </Badge>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-ink">{lesson.title}</h2>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                      {formatDateTime(lesson.scheduled_at, timezone, locale)} ({lesson.duration_minutes}m)
                    </span>
                    {lesson.course?.members_count !== null && lesson.course?.members_count !== undefined && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        {lesson.course.members_count}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {scope === 'upcoming' ? (
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <Button
                        size="sm"
                        variant={lesson.is_joinable ? 'coral' : 'primary'}
                        onClick={() => void handleJoin(lesson)}
                        loading={joinMutation.isPending}
                      >
                        {t('live.join')}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                      {!lesson.is_joinable && lesson.join_opens_at && (
                        <span className="text-[11px] text-muted">
                          {t('live.opensAt', { time: formatDateTime(lesson.join_opens_at, timezone, locale) })}
                        </span>
                      )}
                    </div>
                  ) : (
                    <Badge tone="gray">{t('live.ended')}</Badge>
                  )}
                </div>
              </Card>
            ))}
          </div>
          <Pagination page={query.data!.meta.current_page} lastPage={query.data!.meta.last_page} onPage={setPage} />
        </>
      )}
    </div>
  )
}
