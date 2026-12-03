import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { ToastProvider } from '../components/Toast'
import { I18nProvider } from '../lib/i18n'
import { IntegrationsPage } from './IntegrationsPage'

describe('IntegrationsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('generates a feed token and displays the one-time plaintext modal', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (url.endsWith('/integrations') && method === 'GET') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: {
                engine_url: 'http://127.0.0.1:8090',
                feed_url_template: 'http://127.0.0.1:8090/feeds/calendar.ics?token={token}',
                canvas_base_url: 'http://127.0.0.1:8090',
                moodle_base_url: 'http://127.0.0.1:8090',
                tokens: [],
                connection: null,
                events: [],
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      if (url.endsWith('/integrations/academic-agent/config')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ data: { engine_url: 'http://127.0.0.1:8090', toml: '[lms]\nenabled = true' } }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      if (url.endsWith('/agent-tasks')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      if (url.endsWith('/integrations/tokens') && method === 'POST') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: {
                token: {
                  id: 'tok1',
                  name: 'Laptop',
                  type: 'calendar_feed',
                  token_prefix: 'll_feed_abc1',
                  is_active: true,
                  last_used_at: null,
                  last_used_ip: null,
                  expires_at: null,
                  revoked_at: null,
                  created_at: null,
                },
                plaintext: 'll_feed_secret_plaintext_123456',
                feed_url: 'http://127.0.0.1:8090/feeds/calendar.ics?token=ll_feed_secret_plaintext_123456',
                env_line: 'LUMINA_FEED_TOKEN=ll_feed_secret_plaintext_123456',
              },
            }),
            { status: 201, headers: { 'content-type': 'application/json' } },
          ),
        )
      }
      return Promise.resolve(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }))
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
                <IntegrationsPage />
              </MemoryRouter>
            </ToastProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText('Integrasi academic-agent')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Buat token' }))

    await waitFor(() => {
      expect(screen.getByText('ll_feed_secret_plaintext_123456')).toBeInTheDocument()
    })
    expect(screen.getByText('LUMINA_FEED_TOKEN=ll_feed_secret_plaintext_123456')).toBeInTheDocument()
  })
})
