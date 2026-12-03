import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/Toast'
import { I18nProvider } from '../lib/i18n'
import { StudioCoursePage } from './StudioCoursePage'

describe('StudioCoursePage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('opens extracted syllabus review modal and publishes an assignment', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (url.endsWith('/courses/english-unit-iii') && method === 'GET') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: {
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
                modules: [],
                can_manage: true,
                created_at: null,
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      if (url.includes('/syllabus-imports') && method === 'GET') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: 'imp1',
                  original_name: 'rps-week-3.pdf',
                  mime: 'application/pdf',
                  size_bytes: 12000,
                  content_hash: 'abc',
                  status: 'extracted',
                  extraction: {
                    is_academic: true,
                    kind: 'assignment',
                    course: 'English UNIT III',
                    title: 'Analytical Essay Draft',
                    deadline: '2026-12-20 23:59',
                    estimated_hours: 4,
                    priority: 'HIGH',
                    summary: 'Write an 800 word essay.',
                    subtasks: ['Outline', 'Draft'],
                    deliverables: ['PDF'],
                    extractor: 'heuristic',
                  },
                  document: { word_count: 420 },
                  error: null,
                  attempts: 1,
                  processed_at: null,
                  created_at: null,
                },
              ],
              meta: { current_page: 1, last_page: 1, total: 1 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      if (url.endsWith('/syllabus-imports/imp1/publish') && method === 'POST') {
        return Promise.resolve(
          new Response(JSON.stringify({ data: { id: 'a1', title: 'Analytical Essay Draft' } }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          }),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const user = userEvent.setup()

    render(
      <QueryClientProvider client={client}>
        <I18nProvider>
          <AuthProvider>
            <ToastProvider>
              <MemoryRouter initialEntries={['/studio/courses/english-unit-iii']}>
                <Routes>
                  <Route path="/studio/courses/:slug" element={<StudioCoursePage />} />
                </Routes>
              </MemoryRouter>
            </ToastProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('ENG-301 - English UNIT III')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('tab', { name: 'Impor Silabus AI' }))

    await waitFor(() => {
      expect(screen.getByText('rps-week-3.pdf')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Tinjau & Terbitkan Tugas' }))

    await waitFor(() => {
      expect(screen.getByDisplayValue('Analytical Essay Draft')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Terbitkan sebagai Tugas' }))

    await waitFor(() => {
      expect(screen.getByText('Tugas diterbitkan dari silabus!')).toBeInTheDocument()
    })
  })
})
