import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ApiError, api } from '../lib/api'
import type { Locale } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation } from '../lib/queries'
import type { User } from '../lib/types'
import { Modal } from './Modal'
import { useToast } from './Toast'
import { Avatar, Badge, Button, Field, Select, Tabs, TextInput } from './ui'

interface ProfileModalProps {
  open: boolean
  onClose: () => void
}

const TIMEZONES = [
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Tokyo',
  'UTC',
  'Europe/London',
  'America/New_York',
]

function ProfileModalContent({ user, onClose }: { user: User; onClose: () => void }) {
  const { setUser } = useAuth()
  const { t, locale: currentLocale } = useI18n()
  const toast = useToast()

  const [tab, setTab] = useState<'general' | 'password'>('general')
  const [name, setName] = useState(user.name)
  const [headline, setHeadline] = useState(user.headline ?? '')
  const [timezone, setTimezone] = useState(user.timezone ?? 'Asia/Jakarta')
  const [locale, setLocale] = useState<Locale>(user.locale ?? currentLocale)
  const [avatarUrl, setAvatarUrl] = useState(user.avatar_url ?? '')
  const [profileErr, setProfileErr] = useState<ApiError | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [pwErr, setPwErr] = useState<ApiError | null>(null)

  const updateProfile = useApiMutation<Record<string, unknown>, { data: User }>(
    (payload) => api.patch('/me', payload),
    [keys.dashboard],
  )

  const updatePassword = useApiMutation<Record<string, unknown>, void>((payload) => api.put('/me/password', payload))

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault()
    setProfileErr(null)
    try {
      const res = await updateProfile.mutateAsync({
        name: name.trim(),
        headline: headline.trim() || null,
        timezone,
        locale,
        avatar_url: avatarUrl.trim() || null,
      })
      setUser(res.data)
      toast(t('profile.saved'))
      onClose()
    } catch (err) {
      if (err instanceof ApiError) setProfileErr(err)
      else toast(t('state.error'), 'error')
    }
  }

  const handleSavePassword = async (event: FormEvent) => {
    event.preventDefault()
    setPwErr(null)
    try {
      await updatePassword.mutateAsync({
        current_password: currentPassword,
        password,
        password_confirmation: passwordConfirm,
      })
      setCurrentPassword('')
      setPassword('')
      setPasswordConfirm('')
      toast(t('profile.passwordSaved'))
      onClose()
    } catch (err) {
      if (err instanceof ApiError) setPwErr(err)
      else toast(t('state.error'), 'error')
    }
  }

  return (
    <>
      <div className="mb-4 flex items-center gap-3.5">
        <Avatar name={user.name} src={user.avatar_url} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{user.name}</p>
          <p className="truncate text-xs text-muted">
            {user.nim ? `${user.nim} - ` : ''}
            {user.email}
          </p>
          <Badge tone="slate" className="mt-1">
            {t(`role.${user.role}`)}
          </Badge>
        </div>
      </div>

      {user.role === 'admin' && (
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'general', label: t('profile.generalTab') },
            { value: 'password', label: t('profile.passwordTab') },
          ]}
        />
      )}

      {tab === 'general' || user.role !== 'admin' ? (
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <Field label={t('profile.name')} error={profileErr?.first('name')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label={t('profile.headline')} error={profileErr?.first('headline')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
              />
            )}
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t('profile.timezone')} error={profileErr?.first('timezone')}>
              {(id, describedBy) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                  {!TIMEZONES.includes(timezone) && <option value={timezone}>{timezone}</option>}
                </Select>
              )}
            </Field>
            <Field label={t('profile.language')} error={profileErr?.first('locale')}>
              {(id, describedBy) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                >
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                </Select>
              )}
            </Field>
          </div>
          <Field label={t('profile.avatar')} error={profileErr?.first('avatar_url')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                type="url"
                aria-describedby={describedBy}
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
              />
            )}
          </Field>
          {profileErr && !Object.keys(profileErr.errors).length && (
            <p className="text-xs font-medium text-red-600">{profileErr.message}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" size="sm" loading={updateProfile.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSavePassword} className="space-y-3.5">
          <Field label={t('profile.currentPassword')} error={pwErr?.first('current_password')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                type="password"
                aria-describedby={describedBy}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label={t('profile.newPassword')} error={pwErr?.first('password')}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                type="password"
                aria-describedby={describedBy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            )}
          </Field>
          <Field label={t('profile.confirmPassword')}>
            {(id) => (
              <TextInput
                id={id}
                type="password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                minLength={8}
                required
              />
            )}
          </Field>
          {pwErr && !Object.keys(pwErr.errors).length && (
            <p className="text-xs font-medium text-red-600">{pwErr.message}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" size="sm" loading={updatePassword.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      )}
    </>
  )
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { user } = useAuth()
  const { t } = useI18n()

  if (!user) return null

  return (
    <Modal open={open} onClose={onClose} title={t('profile.title')}>
      <ProfileModalContent key={`${user.id}-${open ? '1' : '0'}`} user={user} onClose={onClose} />
    </Modal>
  )
}
