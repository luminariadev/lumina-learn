import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/Toast'
import { I18nProvider } from '../lib/i18n'
import { AdminPage } from './AdminPage'

describe('AdminPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('allows admin to register a student with NIM', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (url.includes('/admin/users') && method === 'GET') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: 'u1',
                  nim: '20260001',
                  name: 'Stella Walton',
                  email: 'stella@lumina.test',
                  role: 'student',
                  is_active: true,
                  avatar_url: null,
                  headline: null,
                  created_at: null,
                },
              ],
              meta: { current_page: 1, last_page: 1, total: 1 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      if (url.endsWith('/admin/users') && method === 'POST') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: {
                id: 'u2',
                nim: '20260099',
                name: 'Budi Santoso',
                email: 'budi@lumina.test',
                role: 'student',
                is_active: true,
                avatar_url: null,
                headline: null,
                created_at: null,
              },
            }),
            { status: 201, headers: { 'content-type': 'application/json' } },
          ),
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
              <MemoryRouter>
                <AdminPage />
              </MemoryRouter>
            </ToastProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('20260001')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Daftarkan pengguna' }))
    await user.type(screen.getByLabelText('Nama lengkap'), 'Budi Santoso')
    await user.type(screen.getByLabelText('NIM / ID Kampus'), '20260099')
    await user.type(screen.getByLabelText('Email'), 'budi@lumina.test')
    await user.type(screen.getByLabelText('Kata sandi'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => {
      expect(screen.getByText('Pengguna berhasil didaftarkan.')).toBeInTheDocument()
    })
  })
})
