import clsx from 'clsx'
import {
  Bell,
  Calendar as CalendarIcon,
  ClipboardList,
  FolderOpen,
  Globe,
  GraduationCap,
  Home,
  LifeBuoy,
  LogOut,
  Menu,
  MonitorPlay,
  Search,
  Shield,
  Users,
  Webhook,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { formatLongToday, relativeTime } from '../lib/format'
import { useI18n, type MessageKey } from '../lib/i18n'
import { keys, useApiMutation, useNotifications, useSearch } from '../lib/queries'
import type { Role } from '../lib/types'
import { Logo } from './Brand'
import { HelpModal } from './HelpModal'
import { ProfileModal } from './ProfileModal'
import { RightSidebar } from './RightSidebar'
import { Avatar, Button } from './ui'

interface NavItem {
  to: string
  key: MessageKey
  icon: typeof Home
  roles: Role[]
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', key: 'nav.dashboard', icon: Home, roles: ['student', 'instructor', 'admin'] },
  { to: '/classroom', key: 'nav.classroom', icon: Users, roles: ['student'] },
  { to: '/studio', key: 'nav.studio', icon: GraduationCap, roles: ['instructor', 'admin'] },
  { to: '/admin', key: 'nav.admin', icon: Shield, roles: ['admin'] },
  { to: '/live', key: 'nav.live', icon: MonitorPlay, roles: ['student', 'instructor'] },
  { to: '/videos', key: 'nav.videos', icon: FolderOpen, roles: ['student', 'instructor'] },
  { to: '/assignments', key: 'nav.assignments', icon: ClipboardList, roles: ['student'] },
  { to: '/calendar', key: 'nav.calendar', icon: CalendarIcon, roles: ['student', 'instructor', 'admin'] },
  { to: '/integrations', key: 'nav.integrations', icon: Webhook, roles: ['student', 'instructor'] },
]

export interface ShellContext {
  openProfileModal: () => void
  openHelpModal: () => void
}

export function AppShell() {
  const { user, timezone, logout } = useAuth()
  const { t, locale, setLocale } = useI18n()
  const navigate = useNavigate()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const searchResults = useSearch(searchQuery)
  const notificationsQuery = useNotifications()

  const readAllMutation = useApiMutation<void, unknown>(() => api.post('/notifications/read-all'), [keys.notifications])

  useEffect(() => {
    if (!drawerOpen && !notifOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false)
        setNotifOpen(false)
        setSearchFocused(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen, notifOpen])

  const unreadCount = notificationsQuery.data?.meta.unread_count ?? 0
  const notifications = notificationsQuery.data?.data ?? []
  const visibleNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role))

  const hasSearchHits =
    searchResults.data &&
    (searchResults.data.courses.length > 0 ||
      searchResults.data.lessons.length > 0 ||
      searchResults.data.assignments.length > 0 ||
      searchResults.data.videos.length > 0)

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        <div className="mb-8 flex items-center justify-between px-1">
          <Link to="/" onClick={() => setDrawerOpen(false)}>
            <Logo />
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label={t('nav.close')}
            className="rounded-lg p-1.5 text-muted hover:bg-subtle xl:hidden"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <nav className="space-y-1" aria-label={t('nav.workspace')}>
          {visibleNav.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors',
                    isActive
                      ? 'bg-subtle font-semibold text-ink'
                      : 'font-medium text-muted hover:bg-subtle/60 hover:text-ink',
                  )
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                <span className="truncate">{t(item.key)}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-3">
        {user?.role === 'admin' ? (
          <Link
            to="/admin?tab=tickets"
            onClick={() => setDrawerOpen(false)}
            className="group relative block w-full rounded-2xl bg-subtle p-4 pt-9 text-center transition-shadow hover:shadow-md"
          >
            <div className="relative mx-auto -mt-12 mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-xs">
              <LifeBuoy className="h-7 w-7 text-slatebrand" aria-hidden />
              <span className="absolute -right-2 -top-1 rounded-full bg-coralbrand px-1.5 py-0.5 text-[10px] font-bold text-white">
                24/7
              </span>
            </div>
            <p className="text-sm font-bold text-ink group-hover:text-slatebrand">{t('admin.tickets')}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('help.body')}</p>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false)
              setHelpOpen(true)
            }}
            className="group relative w-full rounded-2xl bg-subtle p-4 pt-9 text-center transition-shadow hover:shadow-md"
          >
            <div className="relative mx-auto -mt-12 mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-xs">
              <LifeBuoy className="h-7 w-7 text-slatebrand" aria-hidden />
              <span className="absolute -right-2 -top-1 rounded-full bg-coralbrand px-1.5 py-0.5 text-[10px] font-bold text-white">
                24/7
              </span>
            </div>
            <p className="text-sm font-bold text-ink group-hover:text-slatebrand">{t('help.title')}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('help.body')}</p>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => setLocale(locale === 'id' ? 'en' : 'id')}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden />
            {locale === 'id' ? 'ID' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted hover:bg-subtle hover:text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            {t('nav.logout')}
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen flex-col bg-canvas xl:flex-row">
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] xl:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={clsx(
          'fixed left-0 top-0 z-50 h-screen w-60 shrink-0 overflow-y-auto border-r border-slate-100 bg-white transition-transform duration-200 xl:sticky xl:translate-x-0',
          drawerOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {sidebarBody}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3 xl:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('nav.menu')}
              className="rounded-xl bg-subtle p-2 text-ink"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <Link to="/">
              <Logo />
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={t('notifications.title')}
              className="relative grid h-9 w-9 place-items-center rounded-xl bg-subtle text-ink"
            >
              <Bell className="h-4 w-4" aria-hidden />
              {unreadCount > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-coralbrand" />}
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label={t('profile.button')}
                className="rounded-full border-2 border-slatebrand/30"
              >
                <Avatar name={user.name} src={user.avatar_url} size="sm" />
              </button>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 p-5 sm:p-7 lg:p-8">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <div className="flex items-center rounded-2xl bg-white/85 p-1.5 shadow-xs focus-within:bg-white focus-within:ring-2 focus-within:ring-slatebrand/30">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#dce1ee] text-ink">
                  <Search className="h-4 w-4" aria-hidden />
                </div>
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('search.placeholder')}
                  aria-label={t('search.placeholder')}
                  className="w-full bg-transparent px-3 text-sm text-ink placeholder:text-muted focus:outline-none"
                />
              </div>

              {searchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl bg-white p-3 shadow-lg ring-1 ring-slate-100">
                  {searchResults.isLoading ? (
                    <p className="p-2 text-xs text-muted">{t('state.loading')}</p>
                  ) : !hasSearchHits ? (
                    <p className="p-2 text-xs text-muted">{t('search.empty')}</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.data?.courses.map((c) => (
                        <button
                          key={`c-${c.id}`}
                          type="button"
                          onMouseDown={() => {
                            setSearchQuery('')
                            navigate(user?.role === 'student' ? `/courses/${c.slug}` : `/studio/courses/${c.slug}`)
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-subtle"
                        >
                          <span className="font-semibold text-ink">{c.title}</span>
                          <span className="text-muted">{c.code}</span>
                        </button>
                      ))}
                      {searchResults.data?.lessons.map((l) => (
                        <button
                          key={`l-${l.id}`}
                          type="button"
                          onMouseDown={() => {
                            setSearchQuery('')
                            navigate(
                              user?.role === 'student' ? `/courses/${l.course_slug}` : `/studio/courses/${l.course_slug}`,
                            )
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-subtle"
                        >
                          <span className="font-semibold text-ink">{l.title}</span>
                          <span className="text-muted">{l.course}</span>
                        </button>
                      ))}
                      {searchResults.data?.assignments.map((a) => (
                        <button
                          key={`a-${a.id}`}
                          type="button"
                          onMouseDown={() => {
                            setSearchQuery('')
                            navigate(`/assignments/${a.id}`)
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-subtle"
                        >
                          <span className="font-semibold text-ink">{a.title}</span>
                          <span className="text-muted">{a.course}</span>
                        </button>
                      ))}
                      {searchResults.data?.videos.map((v) => (
                        <button
                          key={`v-${v.id}`}
                          type="button"
                          onMouseDown={() => {
                            setSearchQuery('')
                            navigate('/videos')
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-subtle"
                        >
                          <span className="font-semibold text-ink">{v.title}</span>
                          <span className="text-muted">{v.category}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-medium text-muted sm:text-sm">{formatLongToday(timezone, locale)}</span>

              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={t('notifications.title')}
                className="relative hidden h-10 w-10 place-items-center rounded-2xl bg-white text-ink shadow-xs hover:bg-subtle xl:grid"
              >
                <Bell className="h-4 w-4" aria-hidden />
                {unreadCount > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-coralbrand" />}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-3xl bg-white p-4 shadow-xl ring-1 ring-slate-100">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-ink">{t('notifications.title')}</h3>
                    {unreadCount > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void readAllMutation.mutateAsync()}
                        loading={readAllMutation.isPending}
                      >
                        {t('notifications.readAll')}
                      </Button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted">{t('notifications.empty')}</p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false)
                            if (n.url) navigate(n.url)
                          }}
                          className={clsx(
                            'w-full rounded-2xl p-3 text-left text-xs transition-colors hover:bg-subtle',
                            !n.read_at ? 'bg-slatebrand/10' : 'bg-subtle/50',
                          )}
                        >
                          <p className="font-bold text-ink">{n.title ?? n.type}</p>
                          {n.body && <p className="mt-0.5 text-muted">{n.body}</p>}
                          <p className="mt-1 text-[10px] text-muted">{relativeTime(n.created_at, locale)}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="fade-in">
            <Outlet
              context={
                { openProfileModal: () => setProfileOpen(true), openHelpModal: () => setHelpOpen(true) } satisfies ShellContext
              }
            />
          </div>
        </main>

        <RightSidebar onOpenProfile={() => setProfileOpen(true)} />
      </div>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
