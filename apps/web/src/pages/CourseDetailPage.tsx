import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Megaphone,
  Play,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import { VideoPlayerModal } from '../components/VideoPlayerModal'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  ProgressBar,
  Skeleton,
  Tabs,
  TextArea,
  TextInput,
  themeClass,
} from '../components/ui'
import { ApiError, api, downloadFile } from '../lib/api'
import { formatBytes, formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import {
  keys,
  useApiMutation,
  useAssignments,
  useCourse,
  useCourseAnnouncements,
  useCourseMaterials,
} from '../lib/queries'
import type { Lesson } from '../lib/types'

export function CourseDetailPage() {
  const { slug = '' } = useParams()
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [tab, setTab] = useState<'modules' | 'materials' | 'assignments' | 'announcements'>('modules')
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null)
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [annPinned, setAnnPinned] = useState(false)

  const courseQuery = useCourse(slug)
  const course = courseQuery.data
  const canViewContent = Boolean(course?.is_enrolled || course?.can_manage)

  const materialsQuery = useCourseMaterials(slug, canViewContent && tab === 'materials')
  const announcementsQuery = useCourseAnnouncements(slug, canViewContent && tab === 'announcements')
  const assignmentsQuery = useAssignments({ course: slug })

  const enrollMutation = useApiMutation<void, unknown>(
    () => api.post(`/courses/${slug}/enroll`),
    [keys.course(slug), keys.dashboard, keys.classroom, ['courses']],
  )

  const requestMutation = useApiMutation<void, unknown>(
    () => api.post(`/courses/${slug}/enrollment-requests`, {}),
    [keys.course(slug), ['courses']],
  )

  const joinMutation = useApiMutation<string, { data: { meeting_url: string } }>(
    (lessonId) => api.post(`/lessons/${lessonId}/join`),
    [keys.course(slug), keys.dashboard],
  )

  const progressMutation = useApiMutation<{ id: string; watched_seconds: number; completed: boolean }, unknown>(
    ({ id, watched_seconds, completed }) => api.post(`/lessons/${id}/progress`, { watched_seconds, completed }),
    [keys.course(slug), keys.dashboard, keys.classroom],
  )

  const announcementMutation = useApiMutation<{ title: string; body: string; pinned: boolean }, unknown>(
    (payload) => api.post(`/courses/${slug}/announcements`, payload),
    [['announcements', slug]],
  )

  if (courseQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (courseQuery.isError || !course) {
    return <ErrorState error={courseQuery.error} onRetry={() => void courseQuery.refetch()} />
  }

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

  const handleAnnouncement = async (event: FormEvent) => {
    event.preventDefault()
    if (!annTitle.trim() || !annBody.trim()) return
    await announcementMutation.mutateAsync({
      title: annTitle.trim(),
      body: annBody.trim(),
      pinned: annPinned,
    })
    setAnnTitle('')
    setAnnBody('')
    setAnnPinned(false)
    toast(t('action.save'))
  }

  const handleEnrollOrRequest = async () => {
    try {
      if (course.enrollment_mode === 'open') {
        await enrollMutation.mutateAsync()
        toast(t('buy.enrolled'))
      } else {
        await requestMutation.mutateAsync()
        toast(t('buy.requested'))
      }
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/classroom"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('action.back')}
        </Link>
        {course.can_manage && (
          <Link
            to={`/studio/courses/${course.slug}`}
            className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-ink shadow-xs hover:bg-slatebrand hover:text-white"
          >
            {t('classroom.manage')}
          </Link>
        )}
      </div>

      <section className={`rounded-3xl p-6 text-white shadow-sm sm:p-8 ${themeClass(course.theme)}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">{course.code}</span>
            <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">{course.level}</span>
          </div>
          {!canViewContent && (
            <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
              {course.enrollment_mode === 'open' ? t('enroll.openLabel') : t('enroll.approvalLabel')}
            </span>
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold">{course.title}</h1>
        {course.description && <p className="mt-2 max-w-2xl text-sm text-white/90">{course.description}</p>}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-white/90">
            {t('classes.teacher', { name: course.instructor?.name ?? '-' })} -{' '}
            {t('classes.files', { count: course.lessons_count ?? 0 })}
          </p>
          {course.is_enrolled ? (
            <div className="w-full max-w-xs space-y-1">
              <ProgressBar value={course.progress_percent ?? 0} light />
              <p className="text-right text-[11px] font-semibold">
                {t('classes.progress', { percent: Math.round(course.progress_percent ?? 0) })}
              </p>
            </div>
          ) : !course.can_manage ? (
            course.pending_request ? (
              <Badge tone="amber">{t('classroom.pendingApproval')}</Badge>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                loading={enrollMutation.isPending || requestMutation.isPending}
                onClick={() => void handleEnrollOrRequest()}
              >
                {course.enrollment_mode === 'open' ? t('enroll.join') : t('enroll.request')}
              </Button>
            )
          ) : null}
        </div>
      </section>

      {!canViewContent ? (
        <EmptyState title={course.enrollment_mode === 'open' ? t('enroll.join') : t('enroll.request')}>
          {!course.pending_request && (
            <Button
              size="sm"
              className="mt-4"
              loading={enrollMutation.isPending || requestMutation.isPending}
              onClick={() => void handleEnrollOrRequest()}
            >
              {course.enrollment_mode === 'open' ? t('enroll.join') : t('enroll.request')}
            </Button>
          )}
        </EmptyState>
      ) : (
        <>
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'modules', label: t('course.modules') },
              { value: 'materials', label: t('course.materials') },
              { value: 'assignments', label: t('course.assignments') },
              { value: 'announcements', label: t('course.announcements') },
            ]}
          />

          {tab === 'modules' && (
            <div className="space-y-4">
              {(course.modules ?? []).length === 0 ? (
                <EmptyState title={t('course.noModules')} />
              ) : (
                course.modules!.map((mod) => (
                  <Card key={mod.id}>
                    <h2 className="mb-3 text-base font-bold text-ink">{mod.title}</h2>
                    {(mod.lessons ?? []).length === 0 ? (
                      <p className="text-xs text-muted">{t('state.empty')}</p>
                    ) : (
                      <div className="space-y-2.5">
                        {mod.lessons!.map((lesson) => {
                          const completed = Boolean(lesson.my_progress?.completed_at || lesson.attended)
                          return (
                            <div
                              key={lesson.id}
                              className="flex flex-col justify-between gap-3 rounded-2xl bg-subtle p-4 sm:flex-row sm:items-center"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <Badge tone={lesson.type === 'live' ? 'coral' : 'slate'}>{lesson.type}</Badge>
                                  {completed && (
                                    <Badge tone="green">
                                      <CheckCircle2 className="h-3 w-3" aria-hidden />
                                      {t('course.completed')}
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-1.5 text-sm font-bold text-ink">{lesson.title}</p>
                                <p className="text-xs text-muted">
                                  {lesson.scheduled_at
                                    ? formatDateTime(lesson.scheduled_at, timezone, locale)
                                    : t('recorded.duration', { minutes: lesson.duration_minutes })}
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {lesson.type === 'live' && (
                                  <Button
                                    size="sm"
                                    onClick={() => void handleJoin(lesson)}
                                    loading={joinMutation.isPending}
                                  >
                                    {t('live.join')}
                                  </Button>
                                )}
                                {lesson.type === 'recorded' && lesson.video_url && (
                                  <Button size="sm" onClick={() => setActiveLesson(lesson)}>
                                    <Play className="h-3.5 w-3.5" aria-hidden />
                                    {t('recorded.watch')}
                                  </Button>
                                )}
                                {lesson.type === 'reading' && (
                                  <Button
                                    size="sm"
                                    variant={completed ? 'secondary' : 'primary'}
                                    onClick={() =>
                                      void progressMutation
                                        .mutateAsync({ id: lesson.id, watched_seconds: 60, completed: true })
                                        .then(() => toast(t('recorded.progressSaved')))
                                    }
                                  >
                                    <BookOpen className="h-3.5 w-3.5" aria-hidden />
                                    {completed ? t('course.completed') : t('course.markComplete')}
                                  </Button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'materials' && (
            <Card>
              {materialsQuery.isLoading ? (
                <Skeleton className="h-32" />
              ) : (materialsQuery.data ?? []).length === 0 ? (
                <EmptyState title={t('course.noMaterials')} />
              ) : (
                <div className="divide-y divide-slate-100">
                  {materialsQuery.data!.map((mat) => (
                    <div key={mat.id} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{mat.title}</p>
                        <p className="text-xs text-muted">
                          {mat.original_name} - {formatBytes(mat.size_bytes)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await downloadFile(mat.download_url, mat.original_name)
                          toast(t('action.download'))
                        }}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                        {t('action.download')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'assignments' && (
            <div className="space-y-3">
              {(assignmentsQuery.data?.data ?? []).length === 0 ? (
                <EmptyState title={t('assignments.empty')} />
              ) : (
                assignmentsQuery.data!.data.map((a) => (
                  <Link
                    key={a.id}
                    to={`/assignments/${a.id}`}
                    className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-xs transition-shadow hover:shadow-md"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-subtle text-slatebrand">
                        <ClipboardList className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{a.title}</p>
                        <p className="text-xs text-muted">
                          {a.due_at ? formatDateTime(a.due_at, timezone, locale) : t('assignments.noDue')}
                        </p>
                      </div>
                    </div>
                    <Badge tone={a.my_submission ? 'green' : 'coral'}>
                      {a.my_submission ? a.my_submission.status : t('assignments.notSubmitted')}
                    </Badge>
                  </Link>
                ))
              )}
            </div>
          )}

          {tab === 'announcements' && (
            <div className="space-y-4">
              {course.can_manage && (
                <Card>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                    <Megaphone className="h-4 w-4 text-slatebrand" aria-hidden />
                    {t('course.postAnnouncement')}
                  </h2>
                  <form onSubmit={handleAnnouncement} className="space-y-3">
                    <Field label={t('course.announcementTitle')}>
                      {(id) => (
                        <TextInput id={id} value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required />
                      )}
                    </Field>
                    <Field label={t('course.announcementBody')}>
                      {(id) => (
                        <TextArea
                          id={id}
                          rows={3}
                          value={annBody}
                          onChange={(e) => setAnnBody(e.target.value)}
                          required
                        />
                      )}
                    </Field>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={annPinned}
                          onChange={(e) => setAnnPinned(e.target.checked)}
                          className="accent-slatebrand"
                        />
                        {t('course.pinned')}
                      </label>
                      <Button size="sm" type="submit" loading={announcementMutation.isPending}>
                        {t('course.postAnnouncement')}
                      </Button>
                    </div>
                  </form>
                </Card>
              )}

              {announcementsQuery.isLoading ? (
                <Skeleton className="h-32" />
              ) : (announcementsQuery.data ?? []).length === 0 ? (
                <EmptyState title={t('course.noAnnouncements')} />
              ) : (
                announcementsQuery.data!.map((ann) => (
                  <Card key={ann.id}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-ink">{ann.title}</h3>
                      {ann.pinned && <Badge tone="coral">{t('course.pinned')}</Badge>}
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm text-ink/90">{ann.body}</p>
                    <p className="mt-3 text-xs text-muted">
                      {ann.author ?? '-'} - {formatDateTime(ann.published_at, timezone, locale)}
                    </p>
                  </Card>
                ))
              )}
            </div>
          )}
        </>
      )}

      {activeLesson && activeLesson.video_url && (
        <VideoPlayerModal
          open={Boolean(activeLesson)}
          onClose={() => setActiveLesson(null)}
          title={activeLesson.title}
          videoUrl={activeLesson.video_url}
          description={activeLesson.description}
          initialSeconds={activeLesson.my_progress?.watched_seconds ?? 0}
          completed={Boolean(activeLesson.my_progress?.completed_at)}
          onSaveProgress={async (watched_seconds, completed) => {
            await progressMutation.mutateAsync({ id: activeLesson.id, watched_seconds, completed })
            if (completed) toast(t('recorded.progressSaved'))
          }}
        />
      )}
    </div>
  )
}
