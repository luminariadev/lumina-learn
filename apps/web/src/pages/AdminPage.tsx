import { Check, KeyRound, Plus, UserCheck, UserX, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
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
  Pagination,
  SectionHeader,
  Select,
  Skeleton,
  Tabs,
  TextArea,
  TextInput,
} from '../components/ui'
import { ApiError, api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import {
  useAdminEvents,
  useAdminUsers,
  useApiMutation,
  useEnrollmentRequests,
  useHelpTickets,
} from '../lib/queries'
import type { HelpTicket, Role, User } from '../lib/types'

export function AdminPage() {
  const { user: me, timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const tab: 'users' | 'requests' | 'tickets' | 'events' =
    rawTab === 'requests' || rawTab === 'tickets' || rawTab === 'events' ? rawTab : 'users'
  const setTab = (next: 'users' | 'requests' | 'tickets' | 'events') => {
    setSearchParams(next === 'users' ? {} : { tab: next }, { replace: true })
  }
  const [userSearch, setUserSearch] = useState('')
  const [userPage, setUserPage] = useState(1)
  const [reqStatus, setReqStatus] = useState<'pending' | 'approved' | 'rejected'>('pending')
  const [ticketStatus, setTicketStatus] = useState<'open' | 'answered' | 'closed'>('open')
  const [eventChannel, setEventChannel] = useState('')

  // Register new user modal
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newNim, setNewNim] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState<Role>('student')
  const [newPassword, setNewPassword] = useState('')
  const [newHeadline, setNewHeadline] = useState('')
  const [createErr, setCreateErr] = useState<ApiError | null>(null)

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<User | null>(null)
  const [resetPw, setResetPw] = useState('')
  const [resetErr, setResetErr] = useState<ApiError | null>(null)

  const [replyTarget, setReplyTarget] = useState<HelpTicket | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replyStatus, setReplyStatus] = useState<'answered' | 'closed'>('answered')

  const usersQuery = useAdminUsers({ q: userSearch || undefined, page: userPage })
  const requestsQuery = useEnrollmentRequests(reqStatus)
  const ticketsQuery = useHelpTickets(ticketStatus)
  const eventsQuery = useAdminEvents(eventChannel || undefined)

  const createUser = useApiMutation<Record<string, unknown>, unknown>(
    (payload) => api.post('/admin/users', payload),
    [['admin-users']],
  )

  const updateUser = useApiMutation<{ id: string; body: Record<string, unknown> }, unknown>(
    ({ id, body }) => api.patch(`/admin/users/${id}`, body),
    [['admin-users']],
  )

  const decideRequest = useApiMutation<{ id: string; status: 'approved' | 'rejected' }, unknown>(
    ({ id, status }) => api.patch(`/enrollment-requests/${id}`, { status }),
    [['enrollment-requests']],
  )

  const replyTicket = useApiMutation<{ id: string; reply: string; status: string }, unknown>(
    ({ id, reply, status }) => api.patch(`/help-tickets/${id}`, { reply, status }),
    [['help-tickets']],
  )

  const handleCreateUser = async (event: FormEvent) => {
    event.preventDefault()
    setCreateErr(null)
    try {
      await createUser.mutateAsync({
        name: newName.trim(),
        nim: newNim.trim() || null,
        email: newEmail.trim(),
        role: newRole,
        password: newPassword,
        headline: newHeadline.trim() || null,
      })
      setCreateOpen(false)
      setNewName('')
      setNewNim('')
      setNewEmail('')
      setNewPassword('')
      setNewHeadline('')
      toast(t('admin.userCreated'))
    } catch (err) {
      if (err instanceof ApiError) setCreateErr(err)
      else toast(t('state.error'), 'error')
    }
  }

  const handleResetPassword = async (event: FormEvent) => {
    event.preventDefault()
    if (!resetTarget) return
    setResetErr(null)
    try {
      await updateUser.mutateAsync({ id: resetTarget.id, body: { password: resetPw } })
      setResetTarget(null)
      setResetPw('')
      toast(t('admin.userUpdated'))
    } catch (err) {
      if (err instanceof ApiError) setResetErr(err)
      else toast(t('state.error'), 'error')
    }
  }

  const handleReplySubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!replyTarget) return
    await replyTicket.mutateAsync({
      id: replyTarget.id,
      reply: replyText.trim(),
      status: replyStatus,
    })
    setReplyTarget(null)
    setReplyText('')
    toast(t('admin.ticketUpdated'))
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        title={t('admin.title')}
        action={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            {t('admin.registerUser')}
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'users', label: t('admin.users') },
          { value: 'requests', label: t('admin.requests') },
          { value: 'tickets', label: t('admin.tickets') },
          { value: 'events', label: t('admin.events') },
        ]}
      />

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="max-w-sm">
            <TextInput
              type="search"
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value)
                setUserPage(1)
              }}
              placeholder={t('search.placeholder')}
              aria-label={t('search.placeholder')}
            />
          </div>

          {usersQuery.isLoading ? (
            <Skeleton className="h-56" />
          ) : usersQuery.isError ? (
            <ErrorState error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
          ) : (
            <>
              <Card className="overflow-x-auto p-0 sm:p-0">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-muted">
                      <th className="px-5 py-3.5">{t('admin.nim')}</th>
                      <th className="px-4 py-3.5">{t('auth.name')}</th>
                      <th className="px-4 py-3.5">{t('auth.email')}</th>
                      <th className="px-4 py-3.5">{t('admin.status')}</th>
                      <th className="px-4 py-3.5">Role</th>
                      <th className="px-5 py-3.5 text-right">{t('action.edit')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usersQuery.data!.data.map((u) => {
                      const active = u.is_active ?? true
                      return (
                        <tr key={u.id}>
                          <td className="px-5 py-3 font-mono text-ink">{u.nim ?? '-'}</td>
                          <td className="px-4 py-3 font-bold text-ink">{u.name}</td>
                          <td className="px-4 py-3 text-muted">{u.email}</td>
                          <td className="px-4 py-3">
                            <Badge tone={active ? 'green' : 'coral'}>
                              {active ? t('admin.active') : t('admin.inactive')}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Select
                              aria-label={`Role for ${u.name}`}
                              disabled={u.id === me?.id}
                              value={u.role}
                              onChange={async (e) => {
                                try {
                                  await updateUser.mutateAsync({
                                    id: u.id,
                                    body: { role: e.target.value as Role },
                                  })
                                  toast(t('admin.roleUpdated'))
                                } catch (err) {
                                  toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
                                }
                              }}
                              className="inline-block w-32 py-1.5 text-xs"
                            >
                              <option value="student">student</option>
                              <option value="instructor">instructor</option>
                              <option value="admin">admin</option>
                            </Select>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setResetTarget(u)
                                  setResetPw('')
                                  setResetErr(null)
                                }}
                                aria-label={`${t('admin.resetPassword')} ${u.name}`}
                              >
                                <KeyRound className="h-3.5 w-3.5" aria-hidden />
                              </Button>
                              {u.id !== me?.id && (
                                <Button
                                  size="sm"
                                  variant={active ? 'danger' : 'secondary'}
                                  onClick={async () => {
                                    try {
                                      await updateUser.mutateAsync({ id: u.id, body: { is_active: !active } })
                                      toast(t('admin.userUpdated'))
                                    } catch (err) {
                                      toast(err instanceof ApiError ? err.message : t('state.error'), 'error')
                                    }
                                  }}
                                >
                                  {active ? (
                                    <>
                                      <UserX className="h-3.5 w-3.5" aria-hidden />
                                      {t('admin.deactivate')}
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="h-3.5 w-3.5" aria-hidden />
                                      {t('admin.activate')}
                                    </>
                                  )}
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </Card>
              <Pagination
                page={usersQuery.data!.meta.current_page}
                lastPage={usersQuery.data!.meta.last_page}
                onPage={setUserPage}
              />
            </>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="space-y-4">
          <div className="w-48">
            <Select
              value={reqStatus}
              onChange={(e) => setReqStatus(e.target.value as 'pending' | 'approved' | 'rejected')}
            >
              <option value="pending">pending</option>
              <option value="approved">approved</option>
              <option value="rejected">rejected</option>
            </Select>
          </div>
          {(requestsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState title={t('studio.noRequests')} />
          ) : (
            <Card className="divide-y divide-slate-100">
              {requestsQuery.data!.data.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-bold text-ink">
                      {req.user?.name} {req.user?.nim ? `(${req.user.nim})` : ''} - {req.course?.title}
                    </p>
                    <p className="text-xs text-muted">{formatDateTime(req.created_at, timezone, locale)}</p>
                  </div>
                  {req.status === 'pending' ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={async () => {
                          await decideRequest.mutateAsync({ id: req.id, status: 'approved' })
                          toast(t('studio.approved'))
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        {t('studio.approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await decideRequest.mutateAsync({ id: req.id, status: 'rejected' })
                          toast(t('studio.rejected'))
                        }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                        {t('studio.reject')}
                      </Button>
                    </div>
                  ) : (
                    <Badge tone={req.status === 'approved' ? 'green' : 'coral'}>{req.status}</Badge>
                  )}
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-4">
          <div className="w-48">
            <Select
              value={ticketStatus}
              onChange={(e) => setTicketStatus(e.target.value as 'open' | 'answered' | 'closed')}
            >
              <option value="open">open</option>
              <option value="answered">answered</option>
              <option value="closed">closed</option>
            </Select>
          </div>
          {(ticketsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-3">
              {ticketsQuery.data!.data.map((ticket) => (
                <Card key={ticket.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-ink">{ticket.subject}</h3>
                        <Badge tone={ticket.status === 'answered' ? 'green' : ticket.status === 'closed' ? 'gray' : 'coral'}>
                          {ticket.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {ticket.user?.name} - {formatDateTime(ticket.created_at, timezone, locale)}
                      </p>
                      <p className="mt-2 text-xs text-ink">{ticket.message}</p>
                      {ticket.reply && <p className="mt-2 rounded-xl bg-subtle p-2.5 text-xs text-ink">{ticket.reply}</p>}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setReplyTarget(ticket)
                        setReplyText(ticket.reply ?? '')
                        setReplyStatus('answered')
                      }}
                    >
                      {t('admin.replyTicket')}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {replyTarget && (
            <Card>
              <form onSubmit={handleReplySubmit} className="space-y-3">
                <p className="text-xs font-bold text-ink">
                  {t('admin.replyTicket')}: {replyTarget.subject}
                </p>
                <Field label={t('admin.replyTicket')}>
                  {(id) => (
                    <TextArea id={id} rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} required />
                  )}
                </Field>
                <div className="flex items-center justify-between gap-3">
                  <Select
                    value={replyStatus}
                    onChange={(e) => setReplyStatus(e.target.value as 'answered' | 'closed')}
                    className="w-40"
                  >
                    <option value="answered">answered</option>
                    <option value="closed">closed</option>
                  </Select>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setReplyTarget(null)}>
                      {t('action.cancel')}
                    </Button>
                    <Button size="sm" type="submit" loading={replyTicket.isPending}>
                      {t('action.save')}
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          )}
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-4">
          <div className="w-52">
            <Select value={eventChannel} onChange={(e) => setEventChannel(e.target.value)}>
              <option value="">{t('videos.allCategories')}</option>
              <option value="ics_feed">ics_feed</option>
              <option value="canvas_api">canvas_api</option>
              <option value="moodle_api">moodle_api</option>
              <option value="webhook">webhook</option>
              <option value="extract">extract</option>
            </Select>
          </div>
          {(eventsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState title={t('integrations.noEvents')} />
          ) : (
            <Card className="overflow-x-auto p-0 sm:p-0">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-muted">
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-4 py-3.5">Channel</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Items</th>
                    <th className="px-5 py-3.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {eventsQuery.data!.data.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-5 py-3 font-semibold text-ink">{ev.user?.name ?? '-'}</td>
                      <td className="px-4 py-3 text-ink">{ev.channel}</td>
                      <td className="px-4 py-3">
                        <Badge tone={ev.status_code < 400 ? 'green' : 'coral'}>
                          {ev.status_code}
                          {ev.not_modified ? ' (304)' : ''}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted">{ev.items}</td>
                      <td className="px-5 py-3 text-muted">{formatDateTime(ev.created_at, timezone, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}

      {/* Register User Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t('admin.registerUser')}>
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t('auth.name')} error={createErr?.first('name')}>
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} value={newName} onChange={(e) => setNewName(e.target.value)} required />
              )}
            </Field>
            <Field label="Role" error={createErr?.first('role')}>
              {(id) => (
                <Select id={id} value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
                  <option value="student">student</option>
                  <option value="instructor">instructor</option>
                  <option value="admin">admin</option>
                </Select>
              )}
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t('admin.nim')} error={createErr?.first('nim')}>
              {(id, d) => (
                <TextInput
                  id={id}
                  aria-describedby={d}
                  value={newNim}
                  onChange={(e) => setNewNim(e.target.value)}
                  required={newRole === 'student'}
                />
              )}
            </Field>
            <Field label={t('auth.email')} error={createErr?.first('email')}>
              {(id, d) => (
                <TextInput
                  id={id}
                  type="email"
                  aria-describedby={d}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                />
              )}
            </Field>
          </div>
          <Field label={t('auth.password')} error={createErr?.first('password')}>
            {(id, d) => (
              <TextInput
                id={id}
                type="password"
                minLength={8}
                aria-describedby={d}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label={t('profile.headline')}>
            {(id) => <TextInput id={id} value={newHeadline} onChange={(e) => setNewHeadline(e.target.value)} />}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button size="sm" type="submit" loading={createUser.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={resetTarget ? `${t('admin.resetPassword')}: ${resetTarget.name}` : ''}
      >
        <form onSubmit={handleResetPassword} className="space-y-3.5">
          <Field label={t('profile.newPassword')} error={resetErr?.first('password')}>
            {(id, d) => (
              <TextInput
                id={id}
                type="password"
                minLength={8}
                aria-describedby={d}
                value={resetPw}
                onChange={(e) => setResetPw(e.target.value)}
                required
              />
            )}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button size="sm" variant="ghost" onClick={() => setResetTarget(null)}>
              {t('action.cancel')}
            </Button>
            <Button size="sm" type="submit" loading={updateUser.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
