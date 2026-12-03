import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileUp,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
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
  Spinner,
  Tabs,
  TextArea,
  TextInput,
} from '../components/ui'
import { ApiError, api, downloadFile } from '../lib/api'
import { formatBytes, formatDateTime, isoToLocalInput, localInputToIso } from '../lib/format'
import { useI18n } from '../lib/i18n'
import {
  keys,
  useApiMutation,
  useAssignments,
  useCourse,
  useCourseMaterials,
  useCourseRoster,
  useSubmissions,
  useSyllabusImports,
} from '../lib/queries'
import type { AssignmentKind, Priority, Submission, SyllabusImport } from '../lib/types'

export function StudioCoursePage() {
  const { slug = '' } = useParams()
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [tab, setTab] = useState<'overview' | 'materials' | 'assignments' | 'syllabus' | 'roster'>('overview')
  const [rosterIdentifier, setRosterIdentifier] = useState('')
  const [rosterErr, setRosterErr] = useState<ApiError | null>(null)

  // Module & lesson creation
  const [moduleTitle, setModuleTitle] = useState('')
  const [lessonModal, setLessonModal] = useState(false)
  const [lTitle, setLTitle] = useState('')
  const [lType, setLType] = useState<'live' | 'recorded' | 'reading'>('live')
  const [lModuleId, setLModuleId] = useState('')
  const [lWhen, setLWhen] = useState('')
  const [lDuration, setLDuration] = useState('60')
  const [lMeetingUrl, setLMeetingUrl] = useState('https://meet.jit.si/lumina-session')
  const [lVideoUrl, setLVideoUrl] = useState('')

  // Material upload
  const [matTitle, setMatTitle] = useState('')
  const [matFile, setMatFile] = useState<File | null>(null)

  // Assignment creation & grading
  const [assignModal, setAssignModal] = useState(false)
  const [aTitle, setATitle] = useState('')
  const [aKind, setAKind] = useState<AssignmentKind>('assignment')
  const [aPriority, setAPriority] = useState<Priority>('medium')
  const [aDue, setADue] = useState('')
  const [aMaxScore, setAMaxScore] = useState('100')
  const [aSummary, setASummary] = useState('')
  const [aInstructions, setAInstructions] = useState('')
  const [gradingAssignmentId, setGradingAssignmentId] = useState<string | null>(null)
  const [gradingSubmission, setGradingSubmission] = useState<Submission | null>(null)
  const [gradeScore, setGradeScore] = useState('')
  const [gradeFeedback, setGradeFeedback] = useState('')

  // Syllabus AI review & publish
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null)
  const [reviewImport, setReviewImport] = useState<SyllabusImport | null>(null)
  const [rTitle, setRTitle] = useState('')
  const [rKind, setRKind] = useState<AssignmentKind>('assignment')
  const [rPriority, setRPriority] = useState<Priority>('medium')
  const [rDue, setRDue] = useState('')
  const [rHours, setRHours] = useState('2')
  const [rSummary, setRSummary] = useState('')
  const [rSubtasks, setRSubtasks] = useState('')
  const [rDeliverables, setRDeliverables] = useState('')

  const courseQuery = useCourse(slug)
  const materialsQuery = useCourseMaterials(slug, tab === 'materials')
  const rosterQuery = useCourseRoster(slug, tab === 'roster')
  const assignmentsQuery = useAssignments({ course: slug })
  const importsQuery = useSyllabusImports(slug)
  const submissionsQuery = useSubmissions(gradingAssignmentId)

  const addModule = useApiMutation<{ title: string }, unknown>(
    (payload) => api.post(`/courses/${slug}/modules`, payload),
    [keys.course(slug)],
  )

  const addLesson = useApiMutation<Record<string, unknown>, unknown>(
    (payload) => api.post(`/courses/${slug}/lessons`, payload),
    [keys.course(slug), keys.dashboard],
  )

  const deleteLesson = useApiMutation<string, void>(
    (id) => api.delete(`/lessons/${id}`),
    [keys.course(slug), keys.dashboard],
  )

  const uploadMaterial = useApiMutation<FormData, unknown>(
    (fd) => api.post(`/courses/${slug}/materials`, fd),
    [['materials', slug]],
  )

  const deleteMaterial = useApiMutation<string, void>(
    (id) => api.delete(`/materials/${id}`),
    [['materials', slug]],
  )

  const createAssignment = useApiMutation<Record<string, unknown>, unknown>(
    (payload) => api.post(`/courses/${slug}/assignments`, payload),
    [['assignments']],
  )

  const publishAssignment = useApiMutation<string, unknown>(
    (id) => api.post(`/assignments/${id}/publish`),
    [['assignments'], keys.dashboard],
  )

  const closeAssignment = useApiMutation<string, unknown>(
    (id) => api.post(`/assignments/${id}/close`),
    [['assignments'], keys.dashboard],
  )

  const gradeSubmission = useApiMutation<{ id: string; score: number; feedback: string }, unknown>(
    ({ id, score, feedback }) =>
      api.patch(`/submissions/${id}/grade`, { score, feedback: feedback.trim() || null, status: 'graded' }),
    [['submissions', gradingAssignmentId], ['assignments']],
  )

  const uploadSyllabus = useApiMutation<FormData, { data: SyllabusImport; meta?: { duplicate?: boolean } }>(
    (fd) => api.post(`/courses/${slug}/syllabus-imports`, fd),
    [['syllabus-imports', slug]],
  )

  const retryImport = useApiMutation<string, unknown>(
    (id) => api.post(`/syllabus-imports/${id}/retry`),
    [['syllabus-imports', slug]],
  )

  const publishImport = useApiMutation<{ id: string; body: Record<string, unknown> }, unknown>(
    ({ id, body }) => api.post(`/syllabus-imports/${id}/publish`, body),
    [['syllabus-imports', slug], ['assignments'], keys.dashboard],
  )

  const addStudent = useApiMutation<{ identifier: string }, unknown>(
    (payload) => api.post(`/courses/${slug}/enrollments`, payload),
    [['roster', slug], keys.course(slug), keys.dashboard],
  )

  const removeStudent = useApiMutation<string, void>(
    (userUuid) => api.delete(`/courses/${slug}/enrollments/${userUuid}`),
    [['roster', slug], keys.course(slug), keys.dashboard],
  )

  if (courseQuery.isLoading) return <Skeleton className="h-64" />
  if (courseQuery.isError || !courseQuery.data) {
    return <ErrorState error={courseQuery.error} onRetry={() => void courseQuery.refetch()} />
  }

  const course = courseQuery.data

  const handleAddModule = async (event: FormEvent) => {
    event.preventDefault()
    if (!moduleTitle.trim()) return
    await addModule.mutateAsync({ title: moduleTitle.trim() })
    setModuleTitle('')
    toast(t('action.save'))
  }

  const handleAddLesson = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await addLesson.mutateAsync({
        title: lTitle.trim(),
        type: lType,
        module_id: lModuleId ? Number(lModuleId) : null,
        scheduled_at: lWhen ? localInputToIso(lWhen, timezone) : null,
        duration_minutes: Number(lDuration) || 60,
        meeting_url: lType === 'live' ? lMeetingUrl.trim() : null,
        video_url: lType === 'recorded' ? lVideoUrl.trim() : null,
        publish: true,
      })
      setLessonModal(false)
      setLTitle('')
      toast(t('action.save'))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  const handleUploadMaterial = async (event: FormEvent) => {
    event.preventDefault()
    if (!matTitle.trim() || !matFile) return
    const fd = new FormData()
    fd.append('title', matTitle.trim())
    fd.append('file', matFile)
    try {
      await uploadMaterial.mutateAsync(fd)
      setMatTitle('')
      setMatFile(null)
      toast(t('action.save'))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  const handleCreateAssignment = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await createAssignment.mutateAsync({
        title: aTitle.trim(),
        kind: aKind,
        priority: aPriority,
        due_at: aDue ? localInputToIso(aDue, timezone) : null,
        max_score: Number(aMaxScore) || 100,
        summary: aSummary.trim() || null,
        instructions: aInstructions.trim() || null,
        status: 'published',
      })
      setAssignModal(false)
      setATitle('')
      setASummary('')
      setAInstructions('')
      toast(t('action.save'))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  const handleUploadSyllabus = async (event: FormEvent) => {
    event.preventDefault()
    if (!syllabusFile) return
    const fd = new FormData()
    fd.append('file', syllabusFile)
    try {
      await uploadSyllabus.mutateAsync(fd)
      setSyllabusFile(null)
      toast(t('studio.syllabusExtracting'), 'info')
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  const openReview = (imp: SyllabusImport) => {
    const ext = imp.extraction
    setReviewImport(imp)
    setRTitle(ext?.title || imp.original_name)
    const validKinds: AssignmentKind[] = ['assignment', 'quiz', 'exam', 'syllabus', 'announcement', 'general']
    setRKind(validKinds.includes(ext?.kind as AssignmentKind) ? (ext?.kind as AssignmentKind) : 'assignment')
    const prio = (ext?.priority ?? 'medium').toLowerCase()
    setRPriority(prio === 'high' || prio === 'low' ? prio : 'medium')
    setRDue(ext?.deadline ? isoToLocalInput(ext.deadline.includes('T') ? ext.deadline : `${ext.deadline.replace(' ', 'T')}:00Z`, timezone) : '')
    setRHours(String(ext?.estimated_hours || 2))
    setRSummary(ext?.summary ?? '')
    setRSubtasks((ext?.subtasks ?? []).join('\n'))
    setRDeliverables((ext?.deliverables ?? []).join('\n'))
  }

  const handlePublishImport = async (event: FormEvent) => {
    event.preventDefault()
    if (!reviewImport) return
    try {
      await publishImport.mutateAsync({
        id: reviewImport.id,
        body: {
          title: rTitle.trim(),
          kind: rKind,
          priority: rPriority,
          due_at: rDue ? localInputToIso(rDue, timezone) : null,
          estimated_hours: Math.max(1, Number(rHours) || 2),
          summary: rSummary.trim() || null,
          subtasks: rSubtasks.split('\n').map((s) => s.trim()).filter(Boolean),
          deliverables: rDeliverables.split('\n').map((s) => s.trim()).filter(Boolean),
          status: 'published',
        },
      })
      setReviewImport(null)
      toast(t('studio.syllabusPublished'))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/studio"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('action.back')}
        </Link>
        <Link
          to={`/courses/${course.slug}`}
          className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-ink shadow-xs hover:bg-slatebrand hover:text-white"
        >
          {t('classroom.openCourse')}
        </Link>
      </div>

      <SectionHeader as="h1" title={`${course.code} - ${course.title}`} />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'overview', label: t('studio.tab.overview') },
          { value: 'materials', label: t('studio.tab.materials') },
          { value: 'assignments', label: t('studio.tab.assignments') },
          { value: 'syllabus', label: t('studio.tab.syllabus') },
          { value: 'roster', label: t('studio.tab.roster') },
        ]}
      />

      {tab === 'overview' && (
        <div className="space-y-5">
          <Card>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <form onSubmit={handleAddModule} className="flex flex-1 flex-wrap items-end gap-3">
                <div className="min-w-[200px] flex-1">
                  <Field label={t('studio.addModule')}>
                    {(id) => (
                      <TextInput
                        id={id}
                        value={moduleTitle}
                        onChange={(e) => setModuleTitle(e.target.value)}
                        placeholder="Module 3: Speaking"
                      />
                    )}
                  </Field>
                </div>
                <Button size="sm" type="submit" loading={addModule.isPending}>
                  <Plus className="h-4 w-4" aria-hidden />
                  {t('studio.addModule')}
                </Button>
              </form>
              <Button size="sm" variant="secondary" onClick={() => setLessonModal(true)}>
                <Plus className="h-4 w-4" aria-hidden />
                {t('studio.addLesson')}
              </Button>
            </div>
          </Card>

          {(course.modules ?? []).map((mod) => (
            <Card key={mod.id}>
              <h2 className="mb-3 text-base font-bold text-ink">{mod.title}</h2>
              {(mod.lessons ?? []).length === 0 ? (
                <p className="text-xs text-muted">{t('state.empty')}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {mod.lessons!.map((lesson) => (
                    <div key={lesson.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge tone="slate">{lesson.type}</Badge>
                          <span className="text-sm font-bold text-ink">{lesson.title}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatDateTime(lesson.scheduled_at, timezone, locale)} - {lesson.duration_minutes}m
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await deleteLesson.mutateAsync(lesson.id)
                          toast(t('action.delete'))
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" aria-hidden />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === 'materials' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleUploadMaterial} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
              <Field label="Title">
                {(id) => <TextInput id={id} value={matTitle} onChange={(e) => setMatTitle(e.target.value)} required />}
              </Field>
              <Field label={t('studio.uploadMaterial')}>
                {(id) => (
                  <input
                    id={id}
                    type="file"
                    onChange={(e) => setMatFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-subtle file:px-3 file:py-2 file:text-xs file:font-semibold file:text-ink"
                    required
                  />
                )}
              </Field>
              <div>
                <Button size="sm" type="submit" loading={uploadMaterial.isPending}>
                  <FileUp className="h-4 w-4" aria-hidden />
                  {t('studio.uploadMaterial')}
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            {(materialsQuery.data ?? []).length === 0 ? (
              <EmptyState title={t('course.noMaterials')} />
            ) : (
              <div className="divide-y divide-slate-100">
                {materialsQuery.data!.map((mat) => (
                  <div key={mat.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="text-sm font-bold text-ink">{mat.title}</p>
                      <p className="text-xs text-muted">
                        {mat.original_name} - {formatBytes(mat.size_bytes)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await deleteMaterial.mutateAsync(mat.id)
                        toast(t('action.delete'))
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
      )}

      {tab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setAssignModal(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              {t('studio.createAssignment')}
            </Button>
          </div>

          {(assignmentsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState title={t('assignments.empty')} />
          ) : (
            <div className="space-y-3">
              {assignmentsQuery.data!.data.map((a) => (
                <Card key={a.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.status === 'published' ? 'green' : a.status === 'closed' ? 'gray' : 'amber'}>
                        {a.status}
                      </Badge>
                      <Badge tone="slate">{a.kind_label}</Badge>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-ink">{a.title}</h3>
                    <p className="text-xs text-muted">
                      {a.due_at ? formatDateTime(a.due_at, timezone, locale) : t('assignments.noDue')} -{' '}
                      {a.submissions_count ?? 0} {t('studio.submissions')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.status === 'draft' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void publishAssignment.mutateAsync(a.id).then(() => toast(t('studio.publish')))}
                      >
                        {t('studio.publish')}
                      </Button>
                    )}
                    {a.status === 'published' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void closeAssignment.mutateAsync(a.id).then(() => toast(t('studio.close')))}
                      >
                        {t('studio.close')}
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setGradingAssignmentId(a.id)}>
                      {t('studio.submissions')}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'syllabus' && (
        <div className="space-y-4">
          <Card>
            <form onSubmit={handleUploadSyllabus} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Field label={t('studio.syllabusUpload')}>
                  {(id) => (
                    <input
                      id={id}
                      type="file"
                      accept=".pdf,.docx,.txt,.md"
                      onChange={(e) => setSyllabusFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-subtle file:px-3 file:py-2 file:text-xs file:font-semibold file:text-ink"
                      required
                    />
                  )}
                </Field>
              </div>
              <Button size="sm" type="submit" loading={uploadSyllabus.isPending}>
                <Sparkles className="h-4 w-4" aria-hidden />
                {t('studio.syllabusUpload')}
              </Button>
            </form>
          </Card>

          {(importsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-3">
              {importsQuery.data!.data.map((imp) => (
                <Card key={imp.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={
                          imp.status === 'published'
                            ? 'green'
                            : imp.status === 'extracted'
                              ? 'slate'
                              : imp.status === 'failed'
                                ? 'coral'
                                : 'amber'
                        }
                      >
                        {imp.status}
                      </Badge>
                      {(imp.status === 'queued' || imp.status === 'processing') && <Spinner />}
                    </div>
                    <p className="mt-1.5 truncate text-sm font-bold text-ink">{imp.original_name}</p>
                    {imp.extraction && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {imp.extraction.title} ({imp.extraction.extractor})
                      </p>
                    )}
                    {imp.error && <p className="mt-1 text-xs text-red-600">{imp.error}</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {(imp.status === 'failed' || imp.status === 'extracted') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void retryImport.mutateAsync(imp.id)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                        {t('action.retry')}
                      </Button>
                    )}
                    {imp.status === 'extracted' && (
                      <Button size="sm" onClick={() => openReview(imp)}>
                        {t('studio.syllabusReview')}
                      </Button>
                    )}
                    {imp.status === 'published' && imp.assignment_id && (
                      <Link
                        to={`/assignments/${imp.assignment_id}`}
                        className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slatebrand hover:text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                        {t('course.assignments')}
                      </Link>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'roster' && (
        <div className="space-y-4">
          <Card>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                setRosterErr(null)
                try {
                  await addStudent.mutateAsync({ identifier: rosterIdentifier.trim() })
                  setRosterIdentifier('')
                  toast(t('studio.roster.added'))
                } catch (err) {
                  if (err instanceof ApiError) setRosterErr(err)
                  else toast(t('state.error'), 'error')
                }
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Field label={t('studio.roster.add')} error={rosterErr?.first('identifier')}>
                  {(id, d) => (
                    <TextInput
                      id={id}
                      aria-describedby={d}
                      value={rosterIdentifier}
                      onChange={(e) => setRosterIdentifier(e.target.value)}
                      placeholder={t('studio.roster.identifier')}
                      required
                    />
                  )}
                </Field>
              </div>
              <Button size="sm" type="submit" loading={addStudent.isPending}>
                <Plus className="h-4 w-4" aria-hidden />
                {t('action.add')}
              </Button>
            </form>
            {rosterErr && !Object.keys(rosterErr.errors).length && (
              <p className="mt-2 text-xs font-medium text-red-600">{rosterErr.message}</p>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-bold text-ink">{t('studio.roster.title')}</h2>
            {rosterQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : (rosterQuery.data ?? []).length === 0 ? (
              <EmptyState title={t('studio.roster.empty')} />
            ) : (
              <div className="divide-y divide-slate-100">
                {rosterQuery.data!.map((enr) => (
                  <div key={enr.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {enr.user?.name ?? '-'}{' '}
                        {enr.user?.nim && (
                          <span className="ml-1 font-mono text-xs font-normal text-muted">({enr.user.nim})</span>
                        )}
                      </p>
                      <p className="text-xs text-muted">
                        {enr.user?.email} - {t('classes.progress', { percent: Math.round(enr.progress_percent) })}
                      </p>
                    </div>
                    {enr.user && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await removeStudent.mutateAsync(enr.user!.id)
                          toast(t('studio.roster.removed'))
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        {t('studio.roster.remove')}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Add Lesson Modal */}
      <Modal open={lessonModal} onClose={() => setLessonModal(false)} title={t('studio.addLesson')}>
        <form onSubmit={handleAddLesson} className="space-y-3.5">
          <Field label="Title">
            {(id) => <TextInput id={id} value={lTitle} onChange={(e) => setLTitle(e.target.value)} required />}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              {(id) => (
                <Select
                  id={id}
                  value={lType}
                  onChange={(e) => setLType(e.target.value as 'live' | 'recorded' | 'reading')}
                >
                  <option value="live">live</option>
                  <option value="recorded">recorded</option>
                  <option value="reading">reading</option>
                </Select>
              )}
            </Field>
            <Field label="Module">
              {(id) => (
                <Select id={id} value={lModuleId} onChange={(e) => setLModuleId(e.target.value)}>
                  <option value="">-</option>
                  {(course.modules ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Scheduled at">
              {(id) => (
                <TextInput
                  id={id}
                  type="datetime-local"
                  value={lWhen}
                  onChange={(e) => setLWhen(e.target.value)}
                  required={lType === 'live'}
                />
              )}
            </Field>
            <Field label="Duration (min)">
              {(id) => (
                <TextInput
                  id={id}
                  type="number"
                  min={1}
                  value={lDuration}
                  onChange={(e) => setLDuration(e.target.value)}
                />
              )}
            </Field>
          </div>
          {lType === 'live' && (
            <Field label="Meeting URL">
              {(id) => (
                <TextInput
                  id={id}
                  type="url"
                  value={lMeetingUrl}
                  onChange={(e) => setLMeetingUrl(e.target.value)}
                  required
                />
              )}
            </Field>
          )}
          {lType === 'recorded' && (
            <Field label="Video URL">
              {(id) => (
                <TextInput
                  id={id}
                  type="url"
                  value={lVideoUrl}
                  onChange={(e) => setLVideoUrl(e.target.value)}
                  required
                />
              )}
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setLessonModal(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" size="sm" loading={addLesson.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Assignment Modal */}
      <Modal open={assignModal} onClose={() => setAssignModal(false)} title={t('studio.createAssignment')} size="lg">
        <form onSubmit={handleCreateAssignment} className="space-y-3.5">
          <Field label="Title">
            {(id) => <TextInput id={id} value={aTitle} onChange={(e) => setATitle(e.target.value)} required />}
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Kind">
              {(id) => (
                <Select id={id} value={aKind} onChange={(e) => setAKind(e.target.value as AssignmentKind)}>
                  <option value="assignment">assignment</option>
                  <option value="quiz">quiz</option>
                  <option value="exam">exam</option>
                  <option value="syllabus">syllabus</option>
                  <option value="general">general</option>
                </Select>
              )}
            </Field>
            <Field label="Priority">
              {(id) => (
                <Select id={id} value={aPriority} onChange={(e) => setAPriority(e.target.value as Priority)}>
                  <option value="high">high</option>
                  <option value="medium">medium</option>
                  <option value="low">low</option>
                </Select>
              )}
            </Field>
            <Field label="Due at">
              {(id) => <TextInput id={id} type="datetime-local" value={aDue} onChange={(e) => setADue(e.target.value)} />}
            </Field>
            <Field label="Max score">
              {(id) => (
                <TextInput
                  id={id}
                  type="number"
                  min={0}
                  value={aMaxScore}
                  onChange={(e) => setAMaxScore(e.target.value)}
                />
              )}
            </Field>
          </div>
          <Field label="Summary">
            {(id) => <TextArea id={id} rows={2} value={aSummary} onChange={(e) => setASummary(e.target.value)} />}
          </Field>
          <Field label={t('assignments.instructions')}>
            {(id) => (
              <TextArea id={id} rows={3} value={aInstructions} onChange={(e) => setAInstructions(e.target.value)} />
            )}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setAssignModal(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" size="sm" loading={createAssignment.isPending}>
              {t('studio.publish')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submissions & Grading Modal */}
      <Modal
        open={Boolean(gradingAssignmentId)}
        onClose={() => {
          setGradingAssignmentId(null)
          setGradingSubmission(null)
        }}
        title={t('studio.submissions')}
        size="lg"
      >
        {submissionsQuery.isLoading ? (
          <Spinner />
        ) : (submissionsQuery.data?.data ?? []).length === 0 ? (
          <p className="py-4 text-xs text-muted">{t('state.empty')}</p>
        ) : (
          <div className="space-y-3">
            {submissionsQuery.data!.data.map((sub) => (
              <div key={sub.id} className="rounded-2xl bg-subtle p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-ink">{sub.user?.name ?? '-'}</p>
                    <p className="text-muted">{formatDateTime(sub.submitted_at, timezone, locale)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={sub.status === 'graded' ? 'green' : 'slate'}>{sub.status}</Badge>
                    {sub.score !== null && <span className="font-bold text-ink">{sub.score}</span>}
                    {sub.has_file && sub.download_url && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void downloadFile(sub.download_url!, sub.original_name ?? 'submission')}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        setGradingSubmission(sub)
                        setGradeScore(sub.score !== null ? String(sub.score) : '100')
                        setGradeFeedback(sub.feedback ?? '')
                      }}
                    >
                      {t('studio.grade')}
                    </Button>
                  </div>
                </div>
                {sub.body && <p className="mt-2 whitespace-pre-line text-ink">{sub.body}</p>}
              </div>
            ))}

            {gradingSubmission && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  await gradeSubmission.mutateAsync({
                    id: gradingSubmission.id,
                    score: Number(gradeScore) || 0,
                    feedback: gradeFeedback,
                  })
                  setGradingSubmission(null)
                  toast(t('action.save'))
                }}
                className="space-y-3 rounded-2xl border border-slatebrand/30 bg-white p-4"
              >
                <p className="text-xs font-bold text-ink">
                  {t('studio.grade')}: {gradingSubmission.user?.name}
                </p>
                <Field label="Score">
                  {(id) => (
                    <TextInput
                      id={id}
                      type="number"
                      min={0}
                      value={gradeScore}
                      onChange={(e) => setGradeScore(e.target.value)}
                      required
                    />
                  )}
                </Field>
                <Field label={t('assignments.feedback')}>
                  {(id) => (
                    <TextArea
                      id={id}
                      rows={2}
                      value={gradeFeedback}
                      onChange={(e) => setGradeFeedback(e.target.value)}
                    />
                  )}
                </Field>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setGradingSubmission(null)}>
                    {t('action.cancel')}
                  </Button>
                  <Button size="sm" type="submit" loading={gradeSubmission.isPending}>
                    {t('action.save')}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>

      {/* Review & Publish Syllabus Extraction Modal */}
      <Modal
        open={Boolean(reviewImport)}
        onClose={() => setReviewImport(null)}
        title={t('studio.syllabusReview')}
        size="lg"
      >
        <form onSubmit={handlePublishImport} className="space-y-3.5">
          <Field label="Title">
            {(id) => <TextInput id={id} value={rTitle} onChange={(e) => setRTitle(e.target.value)} required />}
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Kind">
              {(id) => (
                <Select id={id} value={rKind} onChange={(e) => setRKind(e.target.value as AssignmentKind)}>
                  <option value="assignment">assignment</option>
                  <option value="quiz">quiz</option>
                  <option value="exam">exam</option>
                  <option value="syllabus">syllabus</option>
                  <option value="general">general</option>
                </Select>
              )}
            </Field>
            <Field label="Priority">
              {(id) => (
                <Select id={id} value={rPriority} onChange={(e) => setRPriority(e.target.value as Priority)}>
                  <option value="high">high</option>
                  <option value="medium">medium</option>
                  <option value="low">low</option>
                </Select>
              )}
            </Field>
            <Field label="Due at">
              {(id) => <TextInput id={id} type="datetime-local" value={rDue} onChange={(e) => setRDue(e.target.value)} />}
            </Field>
            <Field label="Est. hours">
              {(id) => (
                <TextInput id={id} type="number" min={1} value={rHours} onChange={(e) => setRHours(e.target.value)} />
              )}
            </Field>
          </div>
          <Field label="Summary">
            {(id) => <TextArea id={id} rows={2} value={rSummary} onChange={(e) => setRSummary(e.target.value)} />}
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={`${t('assignments.subtasks')} (1 / line)`}>
              {(id) => <TextArea id={id} rows={3} value={rSubtasks} onChange={(e) => setRSubtasks(e.target.value)} />}
            </Field>
            <Field label={`${t('assignments.deliverables')} (1 / line)`}>
              {(id) => (
                <TextArea id={id} rows={3} value={rDeliverables} onChange={(e) => setRDeliverables(e.target.value)} />
              )}
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button size="sm" variant="ghost" onClick={() => setReviewImport(null)}>
              {t('action.cancel')}
            </Button>
            <Button size="sm" type="submit" loading={publishImport.isPending}>
              {t('studio.syllabusPublish')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
