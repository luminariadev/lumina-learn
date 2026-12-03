import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ApiError, api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { useApiMutation, useHelpTickets } from '../lib/queries'
import { Modal } from './Modal'
import { useToast } from './Toast'
import { Badge, Button, Field, Spinner, TextArea, TextInput } from './ui'

interface HelpModalProps {
  open: boolean
  onClose: () => void
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  const { t, locale } = useI18n()
  const { timezone } = useAuth()
  const toast = useToast()
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState<ApiError | null>(null)

  const ticketsQuery = useHelpTickets()
  const createTicket = useApiMutation<{ subject: string; message: string }, unknown>(
    (payload) => api.post('/help-tickets', payload),
    [['help-tickets']],
  )

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    try {
      await createTicket.mutateAsync({ subject: subject.trim(), message: message.trim() })
      setSubject('')
      setMessage('')
      toast(t('help.sent'))
    } catch (err) {
      if (err instanceof ApiError) setError(err)
      else toast(t('state.error'), 'error')
    }
  }

  const tickets = ticketsQuery.data?.data ?? []

  return (
    <Modal open={open} onClose={onClose} title={t('help.title')} size="lg">
      <p className="mb-4 text-xs text-muted">{t('help.body')}</p>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Field label={t('help.subject')} error={error?.first('subject')}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          )}
        </Field>
        <Field label={t('help.message')} error={error?.first('message')}>
          {(id, describedBy) => (
            <TextArea
              id={id}
              rows={3}
              aria-describedby={describedBy}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          )}
        </Field>
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={createTicket.isPending}>
            {t('help.send')}
          </Button>
        </div>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted">{t('help.history')}</h3>
        {ticketsQuery.isLoading ? (
          <Spinner />
        ) : tickets.length === 0 ? (
          <p className="text-xs text-muted">{t('state.empty')}</p>
        ) : (
          <div className="space-y-2.5">
            {tickets.slice(0, 5).map((ticket) => (
              <div key={ticket.id} className="rounded-2xl bg-subtle p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-ink">{ticket.subject}</p>
                  <Badge tone={ticket.status === 'answered' ? 'green' : ticket.status === 'closed' ? 'gray' : 'coral'}>
                    {ticket.status}
                  </Badge>
                </div>
                <p className="mt-1 text-muted">{ticket.message}</p>
                {ticket.reply && (
                  <div className="mt-2 rounded-xl bg-white p-2.5 text-ink">
                    <p className="font-semibold">{ticket.reply}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{formatDateTime(ticket.replied_at, timezone, locale)}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
