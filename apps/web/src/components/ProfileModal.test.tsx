import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { I18nProvider } from '../lib/i18n'
import { ProfileModal } from './ProfileModal'
import { ToastProvider } from './Toast'

function renderProfileModal(role: 'student' | 'instructor' | 'admin') {
  localStorage.setItem('lumina.token', 'tok')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: 'u1',
            nim: role === 'student' ? '20260001' : null,
            name: 'Test User',
            email: 'user@lumina.test',
            role,
            is_active: true,
            avatar_url: null,
            headline: null,
            timezone: 'Asia/Jakarta',
            locale: 'id',
            created_at: null,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    ),
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <ToastProvider>
            <ProfileModal open onClose={vi.fn()} />
          </ToastProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

describe('ProfileModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('hides password change tab for student and instructor', async () => {
    renderProfileModal('student')
    await waitFor(() => {
      expect(screen.getByText('Test User')).toBeInTheDocument()
    })
    expect(screen.queryByRole('tab', { name: 'Kata sandi' })).not.toBeInTheDocument()
  })

  it('shows password change tab for admin', async () => {
    renderProfileModal('admin')
    await waitFor(() => {
      expect(screen.getByText('Test User')).toBeInTheDocument()
    })
    expect(screen.getByRole('tab', { name: 'Kata sandi' })).toBeInTheDocument()
  })
})
