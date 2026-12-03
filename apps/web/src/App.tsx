import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider, RequireAuth, RequireRole } from './auth/AuthContext'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/Toast'
import { I18nProvider } from './lib/i18n'
import { AdminPage } from './pages/AdminPage'
import { AssignmentDetailPage } from './pages/AssignmentDetailPage'
import { AssignmentsPage } from './pages/AssignmentsPage'
import { CalendarPage } from './pages/CalendarPage'
import { ClassroomPage } from './pages/ClassroomPage'
import { CourseDetailPage } from './pages/CourseDetailPage'
import { DashboardPage } from './pages/DashboardPage'
import { IntegrationsPage } from './pages/IntegrationsPage'
import { LiveLessonsPage } from './pages/LiveLessonsPage'
import { LoginPage } from './pages/LoginPage'
import { StudioCoursePage } from './pages/StudioCoursePage'
import { StudioPage } from './pages/StudioPage'
import { VideoLibraryPage } from './pages/VideoLibraryPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<Navigate to="/login" replace />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route
          path="/classroom"
          element={
            <RequireRole roles={['student']}>
              <ClassroomPage />
            </RequireRole>
          }
        />
        <Route path="/courses/:slug" element={<CourseDetailPage />} />
        <Route
          path="/live"
          element={
            <RequireRole roles={['student', 'instructor']}>
              <LiveLessonsPage />
            </RequireRole>
          }
        />
        <Route
          path="/recorded"
          element={
            <RequireRole roles={['student', 'instructor']}>
              <VideoLibraryPage initialTab="recorded" />
            </RequireRole>
          }
        />
        <Route
          path="/videos"
          element={
            <RequireRole roles={['student', 'instructor']}>
              <VideoLibraryPage />
            </RequireRole>
          }
        />
        <Route
          path="/assignments"
          element={
            <RequireRole roles={['student']}>
              <AssignmentsPage />
            </RequireRole>
          }
        />
        <Route path="/assignments/:uuid" element={<AssignmentDetailPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route
          path="/integrations"
          element={
            <RequireRole roles={['student', 'instructor']}>
              <IntegrationsPage />
            </RequireRole>
          }
        />
        <Route
          path="/studio"
          element={
            <RequireRole roles={['instructor', 'admin']}>
              <StudioPage />
            </RequireRole>
          }
        />
        <Route
          path="/studio/courses/:slug"
          element={
            <RequireRole roles={['instructor', 'admin']}>
              <StudioCoursePage />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole roles={['admin']}>
              <AdminPage />
            </RequireRole>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  )
}
