// Shapes returned by lumina-api Resources (snake_case, ISO 8601 UTC timestamps).

export type Role = 'admin' | 'instructor' | 'student'
export type Theme = 'indigo' | 'dusk' | 'sunset'
export type AssignmentKind = 'assignment' | 'quiz' | 'exam' | 'syllabus' | 'announcement' | 'general'
export type Priority = 'high' | 'medium' | 'low'
export type AgentStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'ARCHIVED'

export interface User {
  id: string
  nim?: string | null
  name: string
  email?: string
  role: Role
  is_active?: boolean
  avatar_url: string | null
  headline: string | null
  timezone?: string
  locale?: 'id' | 'en'
  created_at: string | null
}

export interface PageMeta {
  current_page: number
  last_page: number
  per_page?: number
  total: number
}

export interface Paginated<T> {
  data: T[]
  meta: PageMeta
}

export interface CourseRef {
  id: string
  slug: string
  title: string
  theme?: Theme
  code?: string
}

export interface Module {
  id: number
  title: string
  position: number
  lessons?: Lesson[]
}

export interface Course {
  id: string
  slug: string
  code: string
  title: string
  unit_label: string | null
  description: string | null
  category: string
  level: 'beginner' | 'intermediate' | 'advanced'
  theme: Theme
  cover_url: string | null
  price_cents: number
  enrollment_mode: 'open' | 'request'
  status: 'draft' | 'published' | 'archived'
  starts_on: string | null
  ends_on: string | null
  instructor?: User
  members_count?: number
  lessons_count?: number
  assignments_count?: number
  modules?: Module[]
  is_enrolled?: boolean
  progress_percent?: number | null
  pending_request?: boolean
  can_manage: boolean
  created_at: string | null
}

export interface CourseEnrollment {
  id: number
  status: 'active' | 'completed' | 'dropped'
  progress_percent: number
  enrolled_at: string | null
  completed_at: string | null
  user?: User
}

export interface Material {
  id: string
  title: string
  original_name: string
  mime: string
  size_bytes: number
  download_count: number
  download_url: string
  created_at: string | null
}

export interface Lesson {
  id: string
  title: string
  description: string | null
  type: 'live' | 'recorded' | 'reading'
  status: 'scheduled' | 'live' | 'completed' | 'cancelled'
  scheduled_at: string | null
  ends_at: string | null
  join_opens_at?: string | null
  is_joinable?: boolean
  duration_minutes: number
  video_url?: string | null
  thumbnail_url: string | null
  position: number
  module_id: number | null
  published_at: string | null
  course?: CourseRef & { instructor: string | null; members_count: number | null }
  materials_count?: number
  materials?: Material[]
  attended?: boolean
  my_progress?: { watched_seconds: number; completed_at: string | null } | null
}

export interface Video {
  id: string
  title: string
  description: string | null
  category: string
  duration_seconds: number
  video_url: string
  thumbnail_url: string | null
  published_at: string | null
  course?: CourseRef | null
}

export interface Submission {
  id: string
  status: 'draft' | 'submitted' | 'late' | 'graded' | 'returned'
  body: string | null
  original_name: string | null
  has_file: boolean
  download_url: string | null
  submitted_at: string | null
  score: number | null
  feedback: string | null
  graded_at: string | null
  user?: User
  assignment?: { id: string; title: string; max_score: number; course_slug?: string | null; course_title?: string | null }
}

export interface Assignment {
  id: string
  title: string
  kind: AssignmentKind
  kind_label: string
  priority: Priority
  summary: string | null
  instructions: string | null
  due_at: string | null
  is_overdue: boolean
  estimated_hours: number
  max_score: number
  allow_late: boolean
  subtasks: string[]
  deliverables: string[]
  status: 'draft' | 'published' | 'closed'
  source: 'manual' | 'ai_extraction'
  extractor: string
  published_at: string | null
  created_at: string | null
  course?: CourseRef & { code: string }
  submissions_count?: number
  my_submission?: Submission | null
  agent_status?: AgentStatus
}

export interface Reminder {
  id: string
  title: string
  note: string | null
  remind_at: string
  done_at: string | null
  is_done: boolean
}

export interface DashboardLessonRow {
  id: string
  title: string
  type: Lesson['type']
  course: CourseRef & { theme: Theme }
  teacher: string | null
  members: number
  starting: string | null
  material: { id: string; title: string; download_url: string } | null
  status: 'done' | 'pending'
}

export interface Dashboard {
  role?: Role
  welcome: {
    name: string
    headline: string | null
    pending_assignments: number
    next_live_lesson: { id: string; title: string; scheduled_at: string | null } | null
  }
  stats: { courses: number; pending_assignments: number; completed_lessons: number; average_score: number | null }
  instructor_stats?: {
    managed_courses: number
    pending_grading: number
    pending_requests: number
    upcoming_live: number
  }
  pending_submissions?: Submission[]
  admin_stats?: {
    total_users: number
    total_students: number
    total_instructors: number
    total_courses: number
    pending_requests: number
    open_tickets: number
    integration_errors: number
  }
  classes: Course[]
  lessons: DashboardLessonRow[]
  upcoming_assignments: Assignment[]
  reminders: Reminder[]
  academic_agent: { connected: boolean; last_sync_at: string | null }
}

export interface CalendarEvent {
  type: 'assignment' | 'lesson' | 'reminder' | 'agent_task'
  id: string
  title: string
  at: string
  course?: string
  theme?: Theme
  kind?: string
  priority?: string
  done?: boolean
}

export interface CalendarMonth {
  month: string
  timezone: string
  events: CalendarEvent[]
}

export interface SearchResults {
  courses: { id: string; slug: string; code: string; title: string; theme: Theme }[]
  lessons: { id: string; title: string; type: string; course: string; course_slug: string }[]
  assignments: { id: string; title: string; kind: string; course: string }[]
  videos: { id: string; title: string; category: string }[]
}

export interface AppNotification {
  id: string
  type: string
  title: string | null
  body: string | null
  url: string | null
  read_at: string | null
  created_at: string | null
}

export interface EnrollmentRequest {
  id: string
  package: 'single' | 'bundle' | 'full'
  note: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string | null
  decided_at: string | null
  course?: { id: string; slug: string; title: string }
  user?: User
}

export interface SyllabusExtraction {
  is_academic: boolean
  kind: string
  course: string
  title: string
  deadline: string | null
  estimated_hours: number
  priority: string
  summary: string
  subtasks: string[]
  deliverables: string[]
  extractor: string
}

export interface SyllabusImport {
  id: string
  original_name: string
  mime: string
  size_bytes: number
  content_hash: string
  status: 'queued' | 'processing' | 'extracted' | 'failed' | 'published'
  extraction: SyllabusExtraction | null
  document: { word_count?: number; char_count?: number; extension?: string } | null
  error: string | null
  attempts: number
  processed_at: string | null
  created_at: string | null
  course?: { id: string; slug: string; title: string }
  assignment_id?: string | null
}

export interface IntegrationToken {
  id: string
  name: string
  type: 'calendar_feed' | 'lms_api'
  token_prefix: string
  is_active: boolean
  last_used_at: string | null
  last_used_ip: string | null
  expires_at: string | null
  revoked_at: string | null
  created_at: string | null
}

export interface AgentConnection {
  id: string
  label: string
  webhook_url: string
  base_url: string | null
  has_api_token: boolean
  push_enabled: boolean
  last_webhook_at: string | null
  last_webhook_status: number | null
  last_push_at: string | null
  last_push_status: string | null
  verified_at: string | null
  created_at: string | null
}

export interface IntegrationEvent {
  id: number
  channel: 'ics_feed' | 'canvas_api' | 'moodle_api' | 'webhook' | 'extract'
  status_code: number
  items: number
  not_modified: boolean
  ip: string | null
  user_agent: string | null
  error: string | null
  created_at: string | null
  user?: User
}

export interface IntegrationOverview {
  engine_url: string
  feed_url_template: string
  canvas_base_url: string
  moodle_base_url: string
  tokens: IntegrationToken[]
  connection: AgentConnection | null
  events: IntegrationEvent[]
}

export interface AgentTask {
  id: string
  external_id: number
  origin: 'agent' | 'lumina'
  title: string
  course: string
  kind: string
  priority: string
  status: string
  deadline_raw: string | null
  deadline_utc: string | null
  summary: string | null
  subtasks: string[]
  subtasks_done: number[]
  deliverables: string[]
  google_calendar_url: string | null
  extractor: string | null
  received_at: string | null
}

export interface HelpTicket {
  id: string
  subject: string
  message: string
  status: 'open' | 'answered' | 'closed'
  reply: string | null
  replied_at: string | null
  created_at: string | null
  user?: User
}

export interface Announcement {
  id: string
  title: string
  body: string
  pinned: boolean
  published_at: string | null
  author: string | null
}
