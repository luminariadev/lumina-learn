import { ArrowLeft, CheckCircle2, Download, ListChecks, Sparkles, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Skeleton,
  TextArea,
  themeClass,
} from '../components/ui'
import { ApiError, api, downloadFile } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useAssignment } from '../lib/queries'

export function AssignmentDetailPage() {
  const { uuid = '' } = useParams()
  const { user, timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const query = useAssignment(uuid)
  const assignment = query.data

  const [bodyDraft, setBodyDraft] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<ApiError | null>(null)

  const body = bodyDraft ?? assignment?.my_submission?.body ?? ''

  const submitMutation = useApiMutation<{ body: string; file: File | null; final: boolean }, unknown>(
    ({ body: text, file: picked, final }) => {
      const formData = new FormData()
      if (text.trim()) formData.append('body', text.trim())
      if (picked) formData.append('file', picked)
      formData.append('final', final ? '1' : '0')
      return api.post(`/assignments/${uuid}/submissions`, formData)
    },
    [keys.assignment(uuid), keys.dashboard, ['assignments']],
  )

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (query.isError || !assignment) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  }

  const sub = assignment.my_submission
  const isGraded = sub?.status === 'graded' || sub?.status === 'returned'
  const isStudent = user?.role === 'student'
  const canSubmit = isStudent && assignment.status === 'published' && !isGraded && !(assignment.is_overdue && !assignment.allow_late)

  const handleSubmission = async (final: boolean, event?: FormEvent) => {
    event?.preventDefault()
    setError(null)
    try {
      await submitMutation.mutateAsync({ body, file, final })
      setFile(null)
      toast(final ? t('assignments.submittedOk') : t('assignments.draftSaved'))
    } catch (err) {
      if (err instanceof ApiError) setError(err)
      else toast(t('state.error'), 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/assignments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('action.back')}
        </Link>
        {user && user.role !== 'student' && assignment.course && (
          <Link
            to={`/studio/courses/${assignment.course.slug}`}
            className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-ink shadow-xs hover:bg-slatebrand hover:text-white"
          >
            {t('classroom.manage')}
          </Link>
        )}
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          {assignment.course && (
            <Link
              to={`/courses/${assignment.course.slug}`}
              className={`rounded-full px-3 py-0.5 text-xs font-bold text-white ${themeClass(assignment.course.theme)}`}
            >
              {assignment.course.title}
            </Link>
          )}
          <Badge tone="slate">{assignment.kind_label}</Badge>
          <Badge tone={assignment.priority === 'high' ? 'coral' : assignment.priority === 'medium' ? 'amber' : 'gray'}>
            {assignment.priority}
          </Badge>
          {assignment.source === 'ai_extraction' && (
            <Badge tone="slate">
              <Sparkles className="h-3 w-3" aria-hidden />
              {assignment.extractor}
            </Badge>
          )}
          {assignment.agent_status && (
            <Badge tone="green">{t('assignments.agentSynced')}: {assignment.agent_status}</Badge>
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold text-ink sm:text-2xl">{assignment.title}</h1>

        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
          <span>
            {assignment.due_at
              ? t('assignments.due', { time: formatDateTime(assignment.due_at, timezone, locale) })
              : t('assignments.noDue')}
          </span>
          <span>{t('assignments.points', { score: assignment.max_score })}</span>
          <span>{t('assignments.estHours', { hours: assignment.estimated_hours })}</span>
        </div>

        {assignment.summary && <p className="mt-4 text-sm leading-relaxed text-ink">{assignment.summary}</p>}

        {assignment.instructions && (
          <div className="mt-5 rounded-2xl bg-subtle p-4">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
              {t('assignments.instructions')}
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{assignment.instructions}</p>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {assignment.subtasks.length > 0 && (
            <div className="rounded-2xl border border-slate-100 p-4">
              <h2 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted">
                <ListChecks className="h-4 w-4 text-slatebrand" aria-hidden />
                {t('assignments.subtasks')}
              </h2>
              <ul className="space-y-1.5 text-xs text-ink">
                {assignment.subtasks.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slatebrand" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {assignment.deliverables.length > 0 && (
            <div className="rounded-2xl border border-slate-100 p-4">
              <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-muted">
                {t('assignments.deliverables')}
              </h2>
              <ul className="space-y-1.5 text-xs text-ink">
                {assignment.deliverables.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-coralbrand" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Card>

      {isStudent && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">{t('assignments.mySubmission')}</h2>
            {sub && (
              <Badge tone={isGraded ? 'green' : sub.status === 'late' ? 'amber' : 'slate'}>
                <CheckCircle2 className="h-3 w-3" aria-hidden />
                {sub.status}
              </Badge>
            )}
          </div>

          {sub && (sub.score !== null || sub.feedback) && (
            <div className="mb-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-950">
              {sub.score !== null && (
                <p className="font-bold">
                  {t('assignments.gradeLabel', { score: sub.score, max: assignment.max_score })}
                </p>
              )}
              {sub.feedback && (
                <p className="mt-1 text-xs">
                  <span className="font-semibold">{t('assignments.feedback')}: </span>
                  {sub.feedback}
                </p>
              )}
            </div>
          )}

          {sub?.has_file && sub.download_url && (
            <div className="mb-4 flex items-center justify-between rounded-2xl bg-subtle p-3.5 text-xs">
              <span className="font-semibold text-ink">{sub.original_name}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await downloadFile(sub.download_url!, sub.original_name ?? 'submission')
                  toast(t('action.download'))
                }}
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                {t('action.download')}
              </Button>
            </div>
          )}

          {!canSubmit ? (
            !isGraded && <p className="text-xs text-muted">{t('assignments.closed')}</p>
          ) : (
            <form onSubmit={(e) => void handleSubmission(true, e)} className="space-y-4">
              <Field label={t('assignments.answer')} error={error?.first('body')}>
                {(id, describedBy) => (
                  <TextArea
                    id={id}
                    rows={4}
                    aria-describedby={describedBy}
                    value={body}
                    onChange={(e) => setBodyDraft(e.target.value)}
                  />
                )}
              </Field>

              <Field label={t('assignments.attachFile')} error={error?.first('file')}>
                {(id) => (
                  <label
                    htmlFor={id}
                    className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-subtle/60 px-4 py-3 text-xs text-ink hover:border-slatebrand"
                  >
                    <Upload className="h-4 w-4 text-slatebrand" aria-hidden />
                    <span className="truncate">{file ? file.name : t('assignments.attachFile')}</span>
                    <input
                      id={id}
                      type="file"
                      className="sr-only"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                )}
              </Field>

              {error && !Object.keys(error.errors).length && (
                <p className="text-xs font-medium text-red-600">{error.message}</p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={submitMutation.isPending}
                  onClick={() => void handleSubmission(false)}
                >
                  {t('assignments.saveDraft')}
                </Button>
                <Button size="sm" type="submit" loading={submitMutation.isPending}>
                  {t('assignments.submit')}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  )
}
