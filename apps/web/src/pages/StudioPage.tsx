import { Check, GraduationCap, Plus, Trash2, Video as VideoIcon, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  SectionHeader,
  Select,
  Skeleton,
  TextArea,
  TextInput,
  themeClass,
} from '../components/ui'
import { ApiError, api } from '../lib/api'
import { formatDateTime, formatDuration } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useCourses, useEnrollmentRequests, useVideos } from '../lib/queries'
import type { Course, Theme } from '../lib/types'

export function StudioPage() {
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [courseModal, setCourseModal] = useState(false)
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [unitLabel, setUnitLabel] = useState('UNIT I')
  const [category, setCategory] = useState('English')
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner')
  const [theme, setTheme] = useState<Theme>('indigo')
  const [description, setDescription] = useState('')
  const [enrollmentMode, setEnrollmentMode] = useState<'open' | 'request'>('open')
  const [courseErr, setCourseErr] = useState<ApiError | null>(null)

  const [videoModal, setVideoModal] = useState(false)
  const [vTitle, setVTitle] = useState('')
  const [vCategory, setVCategory] = useState('English')
  const [vUrl, setVUrl] = useState('')
  const [vDuration, setVDuration] = useState('300')
  const [vDesc, setVDesc] = useState('')
  const [vErr, setVErr] = useState<ApiError | null>(null)

  const coursesQuery = useCourses({ mine: true })
  const requestsQuery = useEnrollmentRequests('pending')
  const videosQuery = useVideos({})

  const createCourse = useApiMutation<Record<string, unknown>, { data: Course }>(
    (payload) => api.post('/courses', payload),
    [['courses'], keys.classroom, keys.dashboard],
  )

  const decideRequest = useApiMutation<{ id: string; status: 'approved' | 'rejected' }, unknown>(
    ({ id, status }) => api.patch(`/enrollment-requests/${id}`, { status }),
    [['enrollment-requests'], ['courses'], keys.dashboard],
  )

  const createVideo = useApiMutation<Record<string, unknown>, unknown>(
    (payload) => api.post('/videos', payload),
    [['videos'], ['video-categories']],
  )

  const deleteVideo = useApiMutation<string, void>(
    (id) => api.delete(`/videos/${id}`),
    [['videos'], ['video-categories']],
  )

  const managedCourses = (coursesQuery.data?.data ?? []).filter((c) => c.can_manage)
  const requests = requestsQuery.data?.data ?? []
  const videos = videosQuery.data?.data ?? []

  const handleCreateCourse = async (event: FormEvent) => {
    event.preventDefault()
    setCourseErr(null)
    try {
      await createCourse.mutateAsync({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        unit_label: unitLabel.trim() || null,
        category: category.trim(),
        level,
        theme,
        description: description.trim() || null,
        price_cents: 0,
        enrollment_mode: enrollmentMode,
        status: 'published',
      })
      setCourseModal(false)
      setCode('')
      setTitle('')
      setDescription('')
      toast(t('action.save'))
    } catch (err) {
      if (err instanceof ApiError) setCourseErr(err)
      else toast(t('state.error'), 'error')
    }
  }

  const handleCreateVideo = async (event: FormEvent) => {
    event.preventDefault()
    setVErr(null)
    try {
      await createVideo.mutateAsync({
        title: vTitle.trim(),
        category: vCategory.trim(),
        video_url: vUrl.trim(),
        duration_seconds: Number(vDuration) || 0,
        description: vDesc.trim() || null,
        published: true,
      })
      setVideoModal(false)
      setVTitle('')
      setVUrl('')
      setVDesc('')
      toast(t('action.save'))
    } catch (err) {
      if (err instanceof ApiError) setVErr(err)
      else toast(t('state.error'), 'error')
    }
  }

  return (
    <div className="space-y-7">
      <SectionHeader
        as="h1"
        title={t('studio.title')}
        action={
          <Button size="sm" onClick={() => setCourseModal(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            {t('studio.createCourse')}
          </Button>
        }
      />

      {/* Managed Courses */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">{t('studio.coursesTitle')}</h2>
        {coursesQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        ) : coursesQuery.isError ? (
          <ErrorState error={coursesQuery.error} onRetry={() => void coursesQuery.refetch()} />
        ) : managedCourses.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {managedCourses.map((course) => (
              <Link
                key={course.id}
                to={`/studio/courses/${course.slug}`}
                className={`flex flex-col justify-between rounded-3xl p-5 text-white shadow-sm transition-transform hover:-translate-y-0.5 ${themeClass(course.theme)}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                      {course.code}
                    </span>
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                      {course.status}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold">{course.title}</h3>
                </div>
                <div className="mt-5 flex items-center justify-between text-xs text-white/90">
                  <span>{t('classes.files', { count: course.lessons_count ?? 0 })}</span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <GraduationCap className="h-4 w-4" aria-hidden />
                    {t('classroom.manage')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Pending Enrollment Requests */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">{t('studio.requestsTitle')}</h2>
        {requests.length === 0 ? (
          <EmptyState title={t('studio.noRequests')} />
        ) : (
          <Card className="divide-y divide-slate-100">
            {requests.map((req) => (
              <div key={req.id} className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">{req.user?.name}</span>
                    <Badge tone="slate">{req.package}</Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {req.course?.title} - {formatDateTime(req.created_at, timezone, locale)}
                  </p>
                  {req.note && <p className="mt-1 text-xs text-ink/80">{req.note}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await decideRequest.mutateAsync({ id: req.id, status: 'approved' })
                      toast(t('studio.approved'))
                    }}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden />
                    {t('studio.approve')}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await decideRequest.mutateAsync({ id: req.id, status: 'rejected' })
                      toast(t('studio.rejected'))
                    }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                    {t('studio.reject')}
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* Video Library Manager */}
      <section className="space-y-3">
        <SectionHeader
          title={t('studio.videosTitle')}
          action={
            <Button size="sm" variant="secondary" onClick={() => setVideoModal(true)}>
              <VideoIcon className="h-4 w-4" aria-hidden />
              {t('studio.addVideo')}
            </Button>
          }
        />
        {videos.length === 0 ? (
          <EmptyState />
        ) : (
          <Card className="divide-y divide-slate-100">
            {videos.slice(0, 8).map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{v.title}</p>
                  <p className="text-xs text-muted">
                    {v.category} - {formatDuration(v.duration_seconds)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await deleteVideo.mutateAsync(v.id)
                    toast(t('action.delete'))
                  }}
                >
                  <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                </Button>
              </div>
            ))}
          </Card>
        )}
      </section>

      {/* Create Course Modal */}
      <Modal open={courseModal} onClose={() => setCourseModal(false)} title={t('studio.createCourse')} size="lg">
        <form onSubmit={handleCreateCourse} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Code (e.g. ENG-401)" error={courseErr?.first('code')}>
              {(id, describedBy) => (
                <TextInput
                  id={id}
                  aria-describedby={describedBy}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              )}
            </Field>
            <Field label="Unit label" error={courseErr?.first('unit_label')}>
              {(id) => <TextInput id={id} value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)} />}
            </Field>
          </div>
          <Field label="Title" error={courseErr?.first('title')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            )}
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Category" error={courseErr?.first('category')}>
              {(id) => <TextInput id={id} value={category} onChange={(e) => setCategory(e.target.value)} required />}
            </Field>
            <Field label="Level">
              {(id) => (
                <Select
                  id={id}
                  value={level}
                  onChange={(e) => setLevel(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
                >
                  <option value="beginner">beginner</option>
                  <option value="intermediate">intermediate</option>
                  <option value="advanced">advanced</option>
                </Select>
              )}
            </Field>
            <Field label="Theme">
              {(id) => (
                <Select id={id} value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                  <option value="indigo">indigo</option>
                  <option value="dusk">dusk</option>
                  <option value="sunset">sunset</option>
                </Select>
              )}
            </Field>
          </div>
          <Field label="Enrollment mode">
            {(id) => (
              <Select
                id={id}
                value={enrollmentMode}
                onChange={(e) => setEnrollmentMode(e.target.value as 'open' | 'request')}
              >
                <option value="open">{t('enroll.openLabel')}</option>
                <option value="request">{t('enroll.approvalLabel')}</option>
              </Select>
            )}
          </Field>
          <Field label="Description">
            {(id) => <TextArea id={id} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setCourseModal(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" size="sm" loading={createCourse.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Video Modal */}
      <Modal open={videoModal} onClose={() => setVideoModal(false)} title={t('studio.addVideo')}>
        <form onSubmit={handleCreateVideo} className="space-y-3.5">
          <Field label="Title" error={vErr?.first('title')}>
            {(id, d) => <TextInput id={id} aria-describedby={d} value={vTitle} onChange={(e) => setVTitle(e.target.value)} required />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category" error={vErr?.first('category')}>
              {(id) => <TextInput id={id} value={vCategory} onChange={(e) => setVCategory(e.target.value)} required />}
            </Field>
            <Field label="Duration (sec)">
              {(id) => (
                <TextInput
                  id={id}
                  type="number"
                  min={0}
                  value={vDuration}
                  onChange={(e) => setVDuration(e.target.value)}
                />
              )}
            </Field>
          </div>
          <Field label="Video URL" error={vErr?.first('video_url')}>
            {(id, d) => (
              <TextInput
                id={id}
                type="url"
                aria-describedby={d}
                value={vUrl}
                onChange={(e) => setVUrl(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label="Description">
            {(id) => <TextArea id={id} rows={2} value={vDesc} onChange={(e) => setVDesc(e.target.value)} />}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setVideoModal(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" size="sm" loading={createVideo.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
