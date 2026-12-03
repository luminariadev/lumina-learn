import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { I18nProvider } from '../lib/i18n'
import { LoginPage } from './LoginPage'

describe('LoginPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('signs in with NIM and redirects to dashboard on valid credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            token: 'test-token',
            user: {
              id: 'u1',
              nim: '20260001',
              name: 'Stella Walton',
              email: 'stella@lumina.test',
              role: 'student',
              is_active: true,
              avatar_url: null,
              headline: 'Student',
              timezone: 'Asia/Jakarta',
              locale: 'id',
              created_at: null,
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const user = userEvent.setup()

    render(
      <QueryClientProvider client={client}>
        <I18nProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/login']}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/" element={<div>Dashboard Home</div>} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>,
    )

    expect(screen.queryByText('Buat akun')).not.toBeInTheDocument()
    expect(screen.queryByText(/Demo:/)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Email atau NIM'), '20260001')
    await user.type(screen.getByLabelText('Kata sandi'), 'password')
    await user.click(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => {
      expect(screen.getByText('Dashboard Home')).toBeInTheDocument()
    })
    expect(localStorage.getItem('lumina.token')).toBe('test-token')
  })
})
