import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/Toast'
import { I18nProvider } from '../lib/i18n'
import { DashboardPage } from './DashboardPage'

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders welcome card, 3 gradient classes, and lessons table from API', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/dashboard')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: {
                welcome: {
                  name: 'Stella Walton',
                  headline: 'Informatics student',
                  pending_assignments: 2,
                  next_live_lesson: {
                    id: 'l1',
                    title: 'Live Q&A Session',
                    scheduled_at: '2026-12-10T09:00:00Z',
                  },
                },
                stats: { courses: 3, pending_assignments: 2, completed_lessons: 3, average_score: 90 },
                classes: [
                  {
                    id: 'c1',
                    slug: 'english-unit-iii',
                    code: 'ENG-301',
                    title: 'English UNIT III',
                    unit_label: 'UNIT III',
                    description: null,
                    category: 'English',
                    level: 'advanced',
                    theme: 'indigo',
                    cover_url: null,
                    price_cents: 0,
                    enrollment_mode: 'open',
                    status: 'published',
                    starts_on: null,
                    ends_on: null,
                    instructor: { id: 'i1', name: 'Nadia Prameswari', role: 'instructor', avatar_url: null, headline: null, created_at: null },
                    lessons_count: 4,
                    members_count: 8,
                    is_enrolled: true,
                    progress_percent: 72,
                    can_manage: false,
                    created_at: null,
                  },
                ],
                lessons: [
                  {
                    id: 'l1',
                    title: 'Speaking Practice',
                    type: 'live',
                    course: { id: 'c1', slug: 'english-unit-iii', title: 'English UNIT III', theme: 'indigo' },
                    teacher: 'Nadia Prameswari',
                    members: 8,
                    starting: '2026-12-10T09:00:00Z',
                    material: { id: 'm1', title: 'Notes.pdf', download_url: '/api/v1/materials/m1/download' },
                    status: 'done',
                  },
                ],
                upcoming_assignments: [],
                reminders: [],
                academic_agent: { connected: true, last_sync_at: '2026-12-10T08:00:00Z' },
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      return Promise.resolve(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }))
    })
    vi.stubGlobal('fetch', fetchMock)

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={client}>
        <I18nProvider>
          <AuthProvider>
            <ToastProvider>
              <MemoryRouter initialEntries={['/']}>
                <Routes>
                  <Route element={<Outlet context={{ openProfileModal: vi.fn(), openHelpModal: vi.fn() }} />}>
                    <Route path="/" element={<DashboardPage />} />
                  </Route>
                </Routes>
              </MemoryRouter>
            </ToastProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('Selamat datang kembali, Stella Walton!')).toBeInTheDocument()
    })
    expect(screen.getAllByText('English UNIT III').length).toBeGreaterThan(0)
    expect(screen.getByText('Speaking Practice')).toBeInTheDocument()
    expect(screen.getAllByText('Selesai')).toHaveLength(2)
  })
})
