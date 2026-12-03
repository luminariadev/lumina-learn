import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { api, qs } from './api'
import type {
  AgentTask,
  Announcement,
  AppNotification,
  Assignment,
  CalendarMonth,
  Course,
  CourseEnrollment,
  Dashboard,
  EnrollmentRequest,
  HelpTicket,
  IntegrationEvent,
  IntegrationOverview,
  Lesson,
  Material,
  Module,
  PageMeta,
  Paginated,
  Reminder,
  SearchResults,
  Submission,
  SyllabusImport,
  User,
  Video,
} from './types'

type Data<T> = { data: T }

export const keys = {
  dashboard: ['dashboard'] as const,
  classroom: ['classroom'] as const,
  courses: (params: object) => ['courses', params] as const,
  course: (slug: string) => ['course', slug] as const,
  lessons: (params: object) => ['lessons', params] as const,
  lesson: (id: string) => ['lesson', id] as const,
  videos: (params: object) => ['videos', params] as const,
  assignments: (params: object) => ['assignments', params] as const,
  assignment: (id: string) => ['assignment', id] as const,
  calendar: (month: string) => ['calendar', month] as const,
  reminders: ['reminders'] as const,
  notifications: ['notifications'] as const,
  integrations: ['integrations'] as const,
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Data<Dashboard>>('/dashboard').then((r) => r.data) })
}

export function useClassroom() {
  return useQuery({ queryKey: keys.classroom, queryFn: () => api.get<Data<Course[]>>('/classroom').then((r) => r.data) })
}

export function useCourses(params: { q?: string; category?: string; mine?: boolean; page?: number } = {}) {
  return useQuery({
    queryKey: keys.courses(params),
    queryFn: () => api.get<Paginated<Course>>(`/courses${qs({ ...params, mine: params.mine ? 1 : undefined })}`),
  })
}

export function useCourse(slug: string) {
  return useQuery({ queryKey: keys.course(slug), queryFn: () => api.get<Data<Course>>(`/courses/${slug}`).then((r) => r.data) })
}

export function useCourseMaterials(slug: string, enabled = true) {
  return useQuery({
    queryKey: ['materials', slug],
    enabled,
    queryFn: () => api.get<Data<Material[]>>(`/courses/${slug}/materials`).then((r) => r.data),
  })
}

export function useCourseAnnouncements(slug: string, enabled = true) {
  return useQuery({
    queryKey: ['announcements', slug],
    enabled,
    queryFn: () => api.get<Data<Announcement[]>>(`/courses/${slug}/announcements`).then((r) => r.data),
  })
}

export function useCourseModules(slug: string, enabled = true) {
  return useQuery({
    queryKey: ['modules', slug],
    enabled,
    queryFn: () => api.get<Data<Module[]>>(`/courses/${slug}/modules`).then((r) => r.data),
  })
}

export function useCourseRoster(slug: string, enabled = true) {
  return useQuery({
    queryKey: ['roster', slug],
    enabled,
    queryFn: () => api.get<Data<CourseEnrollment[]>>(`/courses/${slug}/enrollments`).then((r) => r.data),
  })
}

export function useLessons(params: { type?: string; scope?: 'upcoming' | 'past'; course?: string; page?: number }) {
  return useQuery({ queryKey: keys.lessons(params), queryFn: () => api.get<Paginated<Lesson>>(`/lessons${qs(params)}`) })
}

export function useLesson(id: string | null) {
  return useQuery({
    queryKey: keys.lesson(id ?? ''),
    enabled: Boolean(id),
    queryFn: () => api.get<Data<Lesson>>(`/lessons/${id}`).then((r) => r.data),
  })
}

export function useVideos(params: { category?: string; q?: string; page?: number }) {
  return useQuery({ queryKey: keys.videos(params), queryFn: () => api.get<Paginated<Video>>(`/videos${qs(params)}`) })
}

export function useVideoCategories() {
  return useQuery({ queryKey: ['video-categories'], queryFn: () => api.get<Data<string[]>>('/videos/categories').then((r) => r.data) })
}

export function useAssignments(params: { due?: string; course?: string; status?: string; page?: number }) {
  return useQuery({ queryKey: keys.assignments(params), queryFn: () => api.get<Paginated<Assignment>>(`/assignments${qs(params)}`) })
}

export function useAssignment(id: string) {
  return useQuery({ queryKey: keys.assignment(id), queryFn: () => api.get<Data<Assignment>>(`/assignments/${id}`).then((r) => r.data) })
}

export function useSubmissions(assignmentId: string | null) {
  return useQuery({
    queryKey: ['submissions', assignmentId],
    enabled: Boolean(assignmentId),
    queryFn: () =>
      api.get<{ data: Submission[]; meta: { enrolled: number; handed_in: number } }>(`/assignments/${assignmentId}/submissions`),
  })
}

export function useCalendar(month: string) {
  return useQuery({ queryKey: keys.calendar(month), queryFn: () => api.get<Data<CalendarMonth>>(`/calendar${qs({ month })}`).then((r) => r.data) })
}

export function useReminders() {
  return useQuery({ queryKey: keys.reminders, queryFn: () => api.get<Paginated<Reminder>>('/reminders').then((r) => r.data) })
}

export function useNotifications() {
  return useQuery({
    queryKey: keys.notifications,
    refetchInterval: 60_000,
    queryFn: () => api.get<{ data: AppNotification[]; meta: PageMeta & { unread_count: number } }>('/notifications'),
  })
}

export function useSearch(q: string) {
  return useQuery({
    queryKey: ['search', q],
    enabled: q.trim().length >= 2,
    queryFn: () => api.get<Data<SearchResults>>(`/search${qs({ q })}`).then((r) => r.data),
  })
}

export function useIntegrations() {
  return useQuery({ queryKey: keys.integrations, queryFn: () => api.get<Data<IntegrationOverview>>('/integrations').then((r) => r.data) })
}

export function useAgentConfig() {
  return useQuery({
    queryKey: ['agent-config'],
    queryFn: () => api.get<Data<{ engine_url: string; toml: string }>>('/integrations/academic-agent/config').then((r) => r.data),
  })
}

export function useAgentTasks() {
  return useQuery({ queryKey: ['agent-tasks'], queryFn: () => api.get<Paginated<AgentTask>>('/agent-tasks') })
}

export function useHelpTickets(status?: string) {
  return useQuery({ queryKey: ['help-tickets', status], queryFn: () => api.get<Paginated<HelpTicket>>(`/help-tickets${qs({ status })}`) })
}

export function useSyllabusImports(course?: string) {
  return useQuery({
    queryKey: ['syllabus-imports', course],
    queryFn: () => api.get<Paginated<SyllabusImport>>(`/syllabus-imports${qs({ course })}`),
    refetchInterval: (query) =>
      query.state.data?.data.some((i) => i.status === 'queued' || i.status === 'processing') ? 2000 : false,
  })
}

export function useEnrollmentRequests(status: string) {
  return useQuery({
    queryKey: ['enrollment-requests', status],
    queryFn: () => api.get<Paginated<EnrollmentRequest>>(`/enrollment-requests${qs({ status })}`),
  })
}

export function useAdminUsers(params: { q?: string; role?: string; page?: number }) {
  return useQuery({ queryKey: ['admin-users', params], queryFn: () => api.get<Paginated<User>>(`/admin/users${qs(params)}`) })
}

export function useAdminEvents(channel?: string) {
  return useQuery({
    queryKey: ['admin-events', channel],
    queryFn: () => api.get<Paginated<IntegrationEvent>>(`/admin/integration-events${qs({ channel })}`),
  })
}

/** Mutation that invalidates the given query keys on success. */
export function useApiMutation<TVars, TResult = unknown>(fn: (vars: TVars) => Promise<TResult>, invalidate: QueryKey[] = []) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(invalidate.map((key) => client.invalidateQueries({ queryKey: key })))
    },
  })
}
