import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CourseCard } from '../components/CourseCard'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Pagination,
  SectionHeader,
  Skeleton,
  Tabs,
  TextArea,
  TextInput,
  themeClass,
} from '../components/ui'
import { ApiError, api } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useClassroom, useCourses } from '../lib/queries'
import type { Course } from '../lib/types'

export function ClassroomPage() {
  const { t } = useI18n()
  const toast = useToast()
  const [tab, setTab] = useState<'my' | 'catalog'>('my')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [requestTarget, setRequestTarget] = useState<Course | null>(null)
  const [requestNote, setRequestNote] = useState('')

  const classroomQuery = useClassroom()
  const catalogQuery = useCourses({ q: search || undefined, page })

  const enrollMutation = useApiMutation<string, unknown>(
    (slug) => api.post(`/courses/${slug}/enroll`),
    [keys.dashboard, keys.classroom, ['courses']],
  )

  const requestMutation = useApiMutation<{ slug: string; note: string }, unknown>(
    ({ slug, note }) => api.post(`/courses/${slug}/enrollment-requests`, { note: note.trim() || null }),
    [keys.dashboard, keys.classroom, ['courses']],
  )

  const handleOpenEnroll = async (course: Course) => {
    try {
      await enrollMutation.mutateAsync(course.slug)
      toast(t('buy.enrolled'))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  const handleRequestSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!requestTarget) return
    try {
      await requestMutation.mutateAsync({ slug: requestTarget.slug, note: requestNote })
      setRequestTarget(null)
      setRequestNote('')
      toast(t('buy.requested'))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader as="h1" title={t('nav.classroom')} />

      <Tabs
        value={tab}
        onChange={(next) => setTab(next)}
        items={[
          { value: 'my', label: t('classroom.my') },
          { value: 'catalog', label: t('classroom.catalog') },
        ]}
      />

      {tab === 'my' ? (
        classroomQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : classroomQuery.isError ? (
          <ErrorState error={classroomQuery.error} onRetry={() => void classroomQuery.refetch()} />
        ) : (classroomQuery.data ?? []).length === 0 ? (
          <EmptyState title={t('classroom.empty')} />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {classroomQuery.data!.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="max-w-sm">
            <TextInput
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={t('search.placeholder')}
              aria-label={t('search.placeholder')}
            />
          </div>

          {catalogQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Skeleton className="h-44" />
              <Skeleton className="h-44" />
            </div>
          ) : catalogQuery.isError ? (
            <ErrorState error={catalogQuery.error} onRetry={() => void catalogQuery.refetch()} />
          ) : (catalogQuery.data?.data ?? []).length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {catalogQuery.data!.data.map((course) => (
                  <Card key={course.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${themeClass(course.theme)}`}
                        >
                          {course.code}
                        </span>
                        <Badge tone={course.is_enrolled ? 'green' : course.pending_request ? 'amber' : 'slate'}>
                          {course.is_enrolled
                            ? t('classroom.enrolledBadge')
                            : course.pending_request
                              ? t('classroom.pendingApproval')
                              : course.enrollment_mode === 'open'
                                ? t('enroll.openLabel')
                                : t('enroll.approvalLabel')}
                        </Badge>
                      </div>
                      <h3 className="mt-3 text-base font-bold text-ink">{course.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted">{course.description}</p>
                      <p className="mt-2 text-xs font-medium text-ink">
                        {t('classes.teacher', { name: course.instructor?.name ?? '-' })}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <span className="text-xs text-muted">{course.level}</span>
                      {course.is_enrolled || course.can_manage ? (
                        <Link
                          to={`/courses/${course.slug}`}
                          className="rounded-full bg-subtle px-4 py-1.5 text-xs font-semibold text-ink hover:bg-slatebrand hover:text-white"
                        >
                          {t('classroom.openCourse')}
                        </Link>
                      ) : course.pending_request ? (
                        <span className="text-xs font-semibold text-amber-700">{t('classroom.pendingApproval')}</span>
                      ) : course.enrollment_mode === 'open' ? (
                        <Button
                          size="sm"
                          loading={enrollMutation.isPending}
                          onClick={() => void handleOpenEnroll(course)}
                        >
                          {t('enroll.join')}
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => setRequestTarget(course)}>
                          {t('enroll.request')}
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
              <Pagination
                page={catalogQuery.data!.meta.current_page}
                lastPage={catalogQuery.data!.meta.last_page}
                onPage={setPage}
              />
            </>
          )}
        </div>
      )}

      <Modal
        open={Boolean(requestTarget)}
        onClose={() => setRequestTarget(null)}
        title={requestTarget ? `${t('enroll.request')}: ${requestTarget.title}` : ''}
      >
        <form onSubmit={handleRequestSubmit} className="space-y-4">
          <Field label={t('enroll.note')}>
            {(id) => (
              <TextArea
                id={id}
                rows={3}
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder={t('enroll.note')}
              />
            )}
          </Field>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setRequestTarget(null)}>
              {t('action.cancel')}
            </Button>
            <Button size="sm" type="submit" loading={requestMutation.isPending}>
              {t('enroll.request')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
