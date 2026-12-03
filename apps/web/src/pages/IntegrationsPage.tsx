import { Check, Copy, KeyRound, RefreshCw, Send, Trash2, Webhook } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  SectionHeader,
  Select,
  Skeleton,
  TextInput,
} from '../components/ui'
import { ApiError, api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useAgentConfig, useAgentTasks, useApiMutation, useIntegrations } from '../lib/queries'

interface SecretDisclosure {
  title: string
  value: string
  envLine: string
  extraUrl?: string | null
}

export function IntegrationsPage() {
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const overviewQuery = useIntegrations()
  const configQuery = useAgentConfig()
  const agentTasksQuery = useAgentTasks()

  const [tokenType, setTokenType] = useState<'calendar_feed' | 'lms_api'>('calendar_feed')
  const [tokenName, setTokenName] = useState('')
  const [disclosure, setDisclosure] = useState<SecretDisclosure | null>(null)
  const [copiedToml, setCopiedToml] = useState(false)

  const [baseUrlDraft, setBaseUrlDraft] = useState<string | null>(null)
  const [apiToken, setApiToken] = useState('')
  const [pushEnabledDraft, setPushEnabledDraft] = useState<boolean | null>(null)
  const [pushError, setPushError] = useState<ApiError | null>(null)

  const connection = overviewQuery.data?.connection
  const baseUrl = baseUrlDraft ?? connection?.base_url ?? ''
  const pushEnabled = pushEnabledDraft ?? connection?.push_enabled ?? false

  const createToken = useApiMutation<
    { type: 'calendar_feed' | 'lms_api'; name: string },
    { data: { plaintext: string; feed_url: string | null; env_line: string } }
  >(
    (payload) => api.post('/integrations/tokens', payload),
    [keys.integrations, ['agent-config']],
  )

  const revokeToken = useApiMutation<string, void>(
    (id) => api.delete(`/integrations/tokens/${id}`),
    [keys.integrations],
  )

  const rotateWebhook = useApiMutation<
    void,
    { data: { secret: string; webhook_url: string; env_line: string } }
  >(
    () => api.post('/integrations/academic-agent/webhook'),
    [keys.integrations, ['agent-config']],
  )

  const savePush = useApiMutation<{ base_url: string; api_token?: string; push_enabled: boolean }, unknown>(
    (payload) => api.put('/integrations/academic-agent/push', payload),
    [keys.integrations],
  )

  const testPush = useApiMutation<void, { data: { ok: boolean; status?: number; error?: string } }>(
    () => api.post('/integrations/academic-agent/test'),
    [keys.integrations],
  )

  const syncNow = useApiMutation<void, { data: { queued: number } }>(
    () => api.post('/integrations/academic-agent/sync-now'),
    [keys.integrations],
  )

  const copyText = async (value: string) => {
    await navigator.clipboard.writeText(value)
    toast(t('action.copied'))
  }

  const handleGenerateToken = async (event: FormEvent) => {
    event.preventDefault()
    const res = await createToken.mutateAsync({
      type: tokenType,
      name: tokenName.trim() || (tokenType === 'calendar_feed' ? 'academic-agent feed' : 'academic-agent API'),
    })
    setTokenName('')
    setDisclosure({
      title: t('integrations.tokenOnceTitle'),
      value: res.data.plaintext,
      envLine: res.data.env_line,
      extraUrl: res.data.feed_url,
    })
  }

  const handleWebhook = async () => {
    const res = await rotateWebhook.mutateAsync()
    setDisclosure({
      title: t('integrations.tokenOnceTitle'),
      value: res.data.secret,
      envLine: res.data.env_line,
      extraUrl: res.data.webhook_url,
    })
  }

  const handleSavePush = async (event: FormEvent) => {
    event.preventDefault()
    setPushError(null)
    try {
      await savePush.mutateAsync({
        base_url: baseUrl.trim(),
        ...(apiToken.trim() ? { api_token: apiToken.trim() } : {}),
        push_enabled: pushEnabled,
      })
      setApiToken('')
      toast(t('integrations.pushSaved'))
    } catch (err) {
      if (err instanceof ApiError) setPushError(err)
      else toast(t('state.error'), 'error')
    }
  }

  if (overviewQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return <ErrorState error={overviewQuery.error} onRetry={() => void overviewQuery.refetch()} />
  }

  const overview = overviewQuery.data
  const tasks = agentTasksQuery.data?.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <SectionHeader as="h1" title={t('integrations.title')} />
        <p className="-mt-2 text-sm text-muted">{t('integrations.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Tokens */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <KeyRound className="h-4 w-4 text-slatebrand" aria-hidden />
            {t('integrations.tokensTitle')}
          </h2>

          <form onSubmit={handleGenerateToken} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t('integrations.tokenType')}>
              {(id) => (
                <Select
                  id={id}
                  value={tokenType}
                  onChange={(e) => setTokenType(e.target.value as 'calendar_feed' | 'lms_api')}
                >
                  <option value="calendar_feed">{t('integrations.typeFeed')}</option>
                  <option value="lms_api">{t('integrations.typeLms')}</option>
                </Select>
              )}
            </Field>
            <Field label={t('integrations.tokenName')}>
              {(id) => (
                <TextInput
                  id={id}
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  placeholder="Laptop academic-agent"
                />
              )}
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" loading={createToken.isPending}>
                {t('integrations.generateToken')}
              </Button>
            </div>
          </form>

          {overview.tokens.length === 0 ? (
            <p className="text-xs text-muted">{t('integrations.noTokens')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {overview.tokens.map((tok) => (
                <div key={tok.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-ink">{tok.name}</span>
                      <Badge tone="slate">{tok.type}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      <code>{tok.token_prefix}...</code> -{' '}
                      {tok.last_used_at ? formatDateTime(tok.last_used_at, timezone, locale) : '-'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await revokeToken.mutateAsync(tok.id)
                      toast(t('integrations.revoked'))
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    {t('integrations.revoke')}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Webhook + TOML */}
        <Card className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                <Webhook className="h-4 w-4 text-coralbrand" aria-hidden />
                {t('integrations.webhookTitle')}
              </h2>
              <p className="mt-1 text-xs text-muted">{t('integrations.webhookHint')}</p>
            </div>
            <Button size="sm" variant="secondary" loading={rotateWebhook.isPending} onClick={() => void handleWebhook()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              {t('integrations.generateWebhook')}
            </Button>
          </div>

          {overview.connection && (
            <div className="rounded-2xl bg-subtle p-3.5 text-xs">
              <p className="font-semibold text-ink">Webhook URL</p>
              <code className="mt-1 block break-all text-[11px] text-muted">{overview.connection.webhook_url}</code>
              {overview.connection.last_webhook_at && (
                <p className="mt-2 text-[11px] text-muted">
                  Last webhook: {formatDateTime(overview.connection.last_webhook_at, timezone, locale)} (
                  {overview.connection.last_webhook_status})
                </p>
              )}
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted">{t('integrations.tomlTitle')}</h3>
              {configQuery.data && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await copyText(configQuery.data.toml)
                    setCopiedToml(true)
                    window.setTimeout(() => setCopiedToml(false), 2000)
                  }}
                >
                  {copiedToml ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                  {copiedToml ? t('action.copied') : t('action.copy')}
                </Button>
              )}
            </div>
            <pre className="max-h-56 overflow-auto rounded-2xl bg-ink p-4 text-[11px] leading-relaxed text-slate-100">
              {configQuery.data?.toml ?? t('state.loading')}
            </pre>
          </div>
        </Card>
      </div>

      {/* Optional Push */}
      <Card>
        <h2 className="mb-4 text-base font-bold text-ink">{t('integrations.pushTitle')}</h2>
        <form onSubmit={handleSavePush} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={t('integrations.pushUrl')} error={pushError?.first('base_url')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                type="url"
                aria-describedby={describedBy}
                value={baseUrl}
                onChange={(e) => setBaseUrlDraft(e.target.value)}
                placeholder="https://agent.example.com"
                required
              />
            )}
          </Field>
          <Field label={t('integrations.pushToken')} error={pushError?.first('api_token')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                type="password"
                aria-describedby={describedBy}
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder={overview.connection?.has_api_token ? '••••••••••••' : ''}
              />
            )}
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={pushEnabled}
                onChange={(e) => setPushEnabledDraft(e.target.checked)}
                className="accent-slatebrand"
              />
              {t('integrations.pushEnabled')}
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                loading={testPush.isPending}
                onClick={async () => {
                  try {
                    const res = await testPush.mutateAsync()
                    toast(res.data.ok ? t('integrations.testOk') : t('integrations.testFail'), res.data.ok ? 'success' : 'error')
                  } catch (err) {
                    toast(err instanceof ApiError ? err.message : t('integrations.testFail'), 'error')
                  }
                }}
              >
                {t('integrations.testConn')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={syncNow.isPending}
                onClick={async () => {
                  try {
                    const res = await syncNow.mutateAsync()
                    toast(t('integrations.syncQueued', { count: res.data.queued }))
                  } catch (err) {
                    toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
                  }
                }}
              >
                <Send className="h-3.5 w-3.5" aria-hidden />
                {t('integrations.syncNow')}
              </Button>
              <Button size="sm" type="submit" loading={savePush.isPending}>
                {t('action.save')}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Agent Tasks */}
        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">{t('integrations.agentTasksTitle')}</h2>
          {tasks.length === 0 ? (
            <EmptyState title={t('integrations.noAgentTasks')} />
          ) : (
            <div className="space-y-2.5">
              {tasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-3 rounded-2xl bg-subtle p-3.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{task.title}</p>
                    <p className="mt-0.5 truncate text-muted">
                      {task.course} - {task.deadline_utc ? formatDateTime(task.deadline_utc, timezone, locale) : task.deadline_raw ?? '-'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone={task.origin === 'agent' ? 'coral' : 'slate'}>{task.origin}</Badge>
                    <Badge tone="gray">{task.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Events Log */}
        <Card>
          <h2 className="mb-4 text-base font-bold text-ink">{t('integrations.eventsTitle')}</h2>
          {overview.events.length === 0 ? (
            <EmptyState title={t('integrations.noEvents')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-muted">
                    <th className="py-2 pr-3">Channel</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Items</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.events.map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2.5 pr-3 font-semibold text-ink">{ev.channel}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={ev.status_code < 400 ? 'green' : 'coral'}>
                          {ev.status_code}
                          {ev.not_modified ? ' (304)' : ''}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-muted">{ev.items}</td>
                      <td className="py-2.5 text-muted">{formatDateTime(ev.created_at, timezone, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* One-time Secret Modal */}
      <Modal
        open={Boolean(disclosure)}
        onClose={() => setDisclosure(null)}
        title={disclosure?.title ?? ''}
        footer={
          <Button size="sm" onClick={() => setDisclosure(null)}>
            {t('action.close')}
          </Button>
        }
      >
        {disclosure && (
          <div className="space-y-4 text-xs">
            <p className="rounded-2xl bg-amber-50 p-3 font-semibold text-amber-900">{t('integrations.tokenOnceHint')}</p>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="font-bold text-ink">Token / Secret</span>
                <Button size="sm" variant="ghost" onClick={() => void copyText(disclosure.value)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                  {t('action.copy')}
                </Button>
              </div>
              <code className="block break-all rounded-xl bg-subtle p-3 text-ink">{disclosure.value}</code>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="font-bold text-ink">.env</span>
                <Button size="sm" variant="ghost" onClick={() => void copyText(disclosure.envLine)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                  {t('action.copy')}
                </Button>
              </div>
              <code className="block break-all rounded-xl bg-subtle p-3 text-ink">{disclosure.envLine}</code>
            </div>

            {disclosure.extraUrl && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-bold text-ink">URL</span>
                  <Button size="sm" variant="ghost" onClick={() => void copyText(disclosure.extraUrl!)}>
                    <Copy className="h-3.5 w-3.5" aria-hidden />
                    {t('action.copy')}
                  </Button>
                </div>
                <code className="block break-all rounded-xl bg-subtle p-3 text-ink">{disclosure.extraUrl}</code>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
