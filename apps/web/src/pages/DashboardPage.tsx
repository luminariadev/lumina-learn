import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  GraduationCap,
  Shield,
  Users,
  Webhook,
} from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { WelcomeIllustration } from '../components/Brand'
import { CourseCard } from '../components/CourseCard'
import { useToast } from '../components/Toast'
import { Badge, Card, EmptyState, ErrorState, SectionHeader, Skeleton } from '../components/ui'
import { downloadFile } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { useDashboard } from '../lib/queries'

export function DashboardPage() {
  const { user, timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()
  const query = useDashboard()

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-44 w-full" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (query.isError || !query.data) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  }

  const data = query.data
  const role = data.role ?? user?.role ?? 'student'
  const { welcome, classes, lessons, upcoming_assignments, academic_agent } = data

  const handleDownload = async (url: string, title: string) => {
    try {
      await downloadFile(url, title)
      toast(t('action.download'))
    } catch {
      toast(t('state.error'), 'error')
    }
  }

  // ADMIN DASHBOARD
  if (role === 'admin') {
    const adminStats = data.admin_stats
    return (
      <div className="space-y-7">
        <section className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-xs sm:p-7">
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_200px]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-ink">
                <Shield className="h-3.5 w-3.5 text-slatebrand" aria-hidden />
                {t('role.admin')}
              </span>
              <h1 className="mt-3 text-[20px] font-bold text-ink sm:text-[22px]">{t('dashboard.adminTitle')}</h1>
              <p className="mt-2 text-sm text-muted">{t('dashboard.adminSubtitle')}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slatebrand px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slatebrand-dark"
                >
                  {t('dashboard.openAdmin')}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-1 text-xs font-bold text-coralbrand hover:underline"
                >
                  {t('dashboard.openStudio')}
                </Link>
              </div>
            </div>
            <div className="mx-auto w-44 md:w-full">
              <WelcomeIllustration />
            </div>
          </div>
        </section>

        {adminStats && (
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.totalStudents')}</p>
              <p className="mt-2 text-2xl font-bold text-ink">{adminStats.total_students}</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.totalInstructors')}</p>
              <p className="mt-2 text-2xl font-bold text-ink">{adminStats.total_instructors}</p>
            </Card>
            <Link to="/admin?tab=tickets" className="block">
              <Card className="transition-shadow hover:shadow-md">
                <p className="text-xs font-semibold text-muted">{t('dashboard.openTickets')}</p>
                <p className="mt-2 text-2xl font-bold text-coralbrand">{adminStats.open_tickets}</p>
              </Card>
            </Link>
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.syncErrors')}</p>
              <p className="mt-2 text-2xl font-bold text-ink">{adminStats.integration_errors}</p>
            </Card>
          </section>
        )}

        <section>
          <SectionHeader
            title={t('classes.title')}
            action={
              <Link to="/studio" className="text-xs font-bold text-coralbrand hover:underline">
                {t('classes.viewAll')}
              </Link>
            }
          />
          {classes.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {classes.map((course) => (
                <CourseCard key={course.id} course={course} to={`/studio/courses/${course.slug}`} />
              ))}
            </div>
          )}
        </section>
      </div>
    )
  }

  // INSTRUCTOR DASHBOARD
  if (role === 'instructor') {
    const istats = data.instructor_stats
    const pendingSubmissions = data.pending_submissions ?? []
    return (
      <div className="space-y-7">
        <section className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-xs sm:p-7">
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_200px]">
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-ink">
                  <GraduationCap className="h-3.5 w-3.5 text-slatebrand" aria-hidden />
                  {t('role.instructor')}
                </span>
                <Link
                  to="/integrations"
                  className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-ink hover:bg-slatebrand hover:text-white"
                >
                  <Webhook className="h-3.5 w-3.5" aria-hidden />
                  academic-agent:{' '}
                  {academic_agent.connected ? (
                    <span className="text-emerald-600">{t('status.done')}</span>
                  ) : (
                    <span className="text-coralbrand">{t('status.pending')}</span>
                  )}
                </Link>
              </div>
              <h1 className="text-[20px] font-bold text-ink sm:text-[22px]">
                {t('welcome.title', { name: welcome.name })}
              </h1>
              <p className="mt-2 text-sm text-muted">{t('dashboard.instructorSubtitle')}</p>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slatebrand px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slatebrand-dark"
                >
                  {t('dashboard.openStudio')}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
                <Link to="/live" className="text-xs font-bold text-coralbrand hover:underline">
                  {t('nav.live')}
                </Link>
              </div>
            </div>
            <div className="mx-auto w-44 md:w-full">
              <WelcomeIllustration />
            </div>
          </div>
        </section>

        {istats && (
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.managedCourses')}</p>
              <p className="mt-2 text-2xl font-bold text-ink">{istats.managed_courses}</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.pendingGrading')}</p>
              <p className="mt-2 text-2xl font-bold text-coralbrand">{istats.pending_grading}</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.pendingRequests')}</p>
              <p className="mt-2 text-2xl font-bold text-ink">{istats.pending_requests}</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold text-muted">{t('dashboard.upcomingLive')}</p>
              <p className="mt-2 text-2xl font-bold text-ink">{istats.upcoming_live}</p>
            </Card>
          </section>
        )}

        <section>
          <SectionHeader
            title={t('studio.coursesTitle')}
            action={
              <Link to="/studio" className="text-xs font-bold text-coralbrand hover:underline">
                {t('classes.viewAll')}
              </Link>
            }
          />
          {classes.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {classes.map((course) => (
                <CourseCard key={course.id} course={course} to={`/studio/courses/${course.slug}`} />
              ))}
            </div>
          )}
        </section>

        {pendingSubmissions.length > 0 && (
          <section>
            <SectionHeader title={t('dashboard.needsGrading')} />
            <div className="space-y-2.5">
              {pendingSubmissions.map((sub) => (
                <Link
                  key={sub.id}
                  to={sub.assignment?.course_slug ? `/studio/courses/${sub.assignment.course_slug}` : '/studio'}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-subtle text-slatebrand">
                      <ClipboardCheck className="h-4 w-4" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {sub.user?.name ?? '-'} - {sub.assignment?.title ?? '-'}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {sub.assignment?.course_title} - {formatDateTime(sub.submitted_at, timezone, locale)}
                      </p>
                    </div>
                  </div>
                  <Badge tone={sub.status === 'late' ? 'amber' : 'coral'}>{sub.status}</Badge>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    )
  }

  // STUDENT DASHBOARD
  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl bg-white p-6 shadow-xs sm:p-7">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_200px]">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {user?.nim && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-ink">
                  <Users className="h-3.5 w-3.5 text-slatebrand" aria-hidden />
                  NIM {user.nim}
                </span>
              )}
              <Link
                to="/integrations"
                className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-[11px] font-semibold text-ink hover:bg-slatebrand hover:text-white"
              >
                <Webhook className="h-3.5 w-3.5" aria-hidden />
                academic-agent:{' '}
                {academic_agent.connected ? (
                  <span className="text-emerald-600">{t('status.done')}</span>
                ) : (
                  <span className="text-coralbrand">{t('status.pending')}</span>
                )}
              </Link>
            </div>

            <h1 className="text-[20px] font-bold text-ink sm:text-[22px]">
              {t('welcome.title', { name: welcome.name })}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {t('welcome.pending', { count: welcome.pending_assignments })}{' '}
              {welcome.next_live_lesson && (
                <span>
                  {t('welcome.nextLive', {
                    title: welcome.next_live_lesson.title,
                    time: formatDateTime(welcome.next_live_lesson.scheduled_at, timezone, locale),
                  })}
                </span>
              )}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Link
                to="/classroom"
                className="inline-flex items-center gap-1.5 rounded-full bg-slatebrand px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slatebrand-dark"
              >
                {t('welcome.learnMore')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              <Link to="/assignments" className="text-xs font-bold text-coralbrand hover:underline">
                {t('nav.assignments')}
              </Link>
            </div>
          </div>

          <div className="mx-auto w-44 md:w-full">
            <WelcomeIllustration />
          </div>
        </div>
      </section>

      <section>
        <SectionHeader
          title={t('classes.title')}
          action={
            <Link to="/classroom" className="text-xs font-bold text-coralbrand hover:underline">
              {t('classes.viewAll')}
            </Link>
          }
        />
        {classes.length === 0 ? (
          <EmptyState title={t('classroom.empty')} />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {classes.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeader
          title={t('lessons.title')}
          action={
            <Link to="/live" className="text-xs font-bold text-slatebrand hover:underline">
              {t('nav.live')}
            </Link>
          }
        />
        {lessons.length === 0 ? (
          <EmptyState />
        ) : (
          <Card className="p-0 sm:p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold text-muted">
                    <th className="px-5 py-3.5">{t('table.class')}</th>
                    <th className="px-4 py-3.5">{t('table.teacher')}</th>
                    <th className="px-4 py-3.5">{t('table.members')}</th>
                    <th className="px-4 py-3.5">{t('table.starting')}</th>
                    <th className="px-4 py-3.5">{t('table.material')}</th>
                    <th className="px-5 py-3.5 text-right">{t('table.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lessons.map((row) => (
                    <tr key={row.id} className="hover:bg-subtle/50">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/courses/${row.course.slug}`}
                          className="font-semibold text-ink hover:text-slatebrand"
                        >
                          {row.course.title}
                        </Link>
                        <p className="text-xs text-muted">{row.title}</p>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-ink">{row.teacher ?? '-'}</td>
                      <td className="px-4 py-3.5 text-muted">{row.members}</td>
                      <td className="px-4 py-3.5 text-muted">{formatDateTime(row.starting, timezone, locale)}</td>
                      <td className="px-4 py-3.5">
                        {row.material ? (
                          <button
                            type="button"
                            onClick={() => void handleDownload(row.material!.download_url, row.material!.title)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-ink hover:bg-slatebrand hover:text-white"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden />
                            {t('action.download')}
                          </button>
                        ) : (
                          <span className="text-xs text-muted">-</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {row.status === 'done' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slatebrand">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                            {t('status.done')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-coralbrand">
                            <Clock className="h-3.5 w-3.5" aria-hidden />
                            {t('status.pending')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      {upcoming_assignments.length > 0 && (
        <section>
          <SectionHeader
            title={t('nav.assignments')}
            action={
              <Link to="/assignments" className="text-xs font-bold text-coralbrand hover:underline">
                {t('classes.viewAll')}
              </Link>
            }
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {upcoming_assignments.slice(0, 4).map((a) => (
              <Link
                key={a.id}
                to={`/assignments/${a.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{a.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {a.course?.title} - {a.due_at ? formatDateTime(a.due_at, timezone, locale) : t('assignments.noDue')}
                  </p>
                </div>
                <Badge tone={a.priority === 'high' ? 'coral' : a.priority === 'medium' ? 'amber' : 'slate'}>
                  {a.kind_label}
                </Badge>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
