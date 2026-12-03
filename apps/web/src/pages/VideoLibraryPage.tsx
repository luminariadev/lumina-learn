import clsx from 'clsx'
import { CheckCircle2, Clock, Play } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'
import { VideoPlayerModal } from '../components/VideoPlayerModal'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  ProgressBar,
  SectionHeader,
  Skeleton,
  Tabs,
  TextInput,
  themeClass,
} from '../components/ui'
import { api } from '../lib/api'
import { formatDate, formatDuration } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { keys, useApiMutation, useLessons, useVideoCategories, useVideos } from '../lib/queries'
import type { Lesson, Video } from '../lib/types'

export function VideoLibraryPage({ initialTab = 'recorded' }: { initialTab?: 'recorded' | 'library' }) {
  const { timezone } = useAuth()
  const { t, locale } = useI18n()
  const toast = useToast()

  const [tab, setTab] = useState<'recorded' | 'library'>(initialTab)
  const [recordedPage, setRecordedPage] = useState(1)
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null)

  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const [libraryPage, setLibraryPage] = useState(1)
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null)

  const lessonsQuery = useLessons({ type: 'recorded', page: recordedPage })
  const progressMutation = useApiMutation<{ id: string; watched_seconds: number; completed: boolean }, unknown>(
    ({ id, watched_seconds, completed }) => api.post(`/lessons/${id}/progress`, { watched_seconds, completed }),
    [keys.lessons({ type: 'recorded', page: recordedPage }), keys.dashboard, keys.classroom],
  )

  const categoriesQuery = useVideoCategories()
  const videosQuery = useVideos({ category: category || undefined, q: q || undefined, page: libraryPage })
  const categories = categoriesQuery.data ?? []

  return (
    <div className="space-y-5">
      <SectionHeader as="h1" title={t('nav.videos')} />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'recorded', label: t('videos.tabRecorded') },
          { value: 'library', label: t('videos.tabLibrary') },
        ]}
      />

      {tab === 'recorded' ? (
        lessonsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : lessonsQuery.isError ? (
          <ErrorState error={lessonsQuery.error} onRetry={() => void lessonsQuery.refetch()} />
        ) : (lessonsQuery.data?.data ?? []).length === 0 ? (
          <EmptyState title={t('recorded.empty')} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {lessonsQuery.data!.data.map((lesson) => {
                const totalSec = Math.max(1, lesson.duration_minutes * 60)
                const watched = lesson.my_progress?.watched_seconds ?? 0
                const pct = lesson.my_progress?.completed_at ? 100 : Math.min(95, Math.round((watched / totalSec) * 100))

                return (
                  <Card key={lesson.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        {lesson.course && (
                          <Link
                            to={`/courses/${lesson.course.slug}`}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${themeClass(lesson.course.theme)}`}
                          >
                            {lesson.course.title}
                          </Link>
                        )}
                        {lesson.my_progress?.completed_at ? (
                          <Badge tone="green">
                            <CheckCircle2 className="h-3 w-3" aria-hidden />
                            {t('course.completed')}
                          </Badge>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <Clock className="h-3.5 w-3.5" aria-hidden />
                            {t('recorded.duration', { minutes: lesson.duration_minutes })}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-3 text-base font-bold text-ink">{lesson.title}</h2>
                      {lesson.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{lesson.description}</p>}
                    </div>

                    <div className="space-y-3">
                      <ProgressBar value={pct} />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted">
                          {formatDate(lesson.published_at, timezone, locale)}
                        </span>
                        {lesson.video_url && (
                          <Button size="sm" onClick={() => setSelectedLesson(lesson)}>
                            <Play className="h-3.5 w-3.5" aria-hidden />
                            {t('recorded.watch')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
            <Pagination
              page={lessonsQuery.data!.meta.current_page}
              lastPage={lessonsQuery.data!.meta.last_page}
              onPage={setRecordedPage}
            />
          </>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCategory('')
                  setLibraryPage(1)
                }}
                className={clsx(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  category === '' ? 'bg-slatebrand text-white' : 'bg-white text-muted hover:text-ink',
                )}
              >
                {t('videos.allCategories')}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat)
                    setLibraryPage(1)
                  }}
                  className={clsx(
                    'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    category === cat ? 'bg-slatebrand text-white' : 'bg-white text-muted hover:text-ink',
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-64">
              <TextInput
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setLibraryPage(1)
                }}
                placeholder={t('videos.searchPlaceholder')}
                aria-label={t('videos.searchPlaceholder')}
              />
            </div>
          </div>

          {videosQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Skeleton className="h-56" />
              <Skeleton className="h-56" />
              <Skeleton className="h-56" />
            </div>
          ) : videosQuery.isError ? (
            <ErrorState error={videosQuery.error} onRetry={() => void videosQuery.refetch()} />
          ) : (videosQuery.data?.data ?? []).length === 0 ? (
            <EmptyState title={t('videos.empty')} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {videosQuery.data!.data.map((video) => (
                  <Card key={video.id} className="flex flex-col justify-between overflow-hidden p-0 sm:p-0">
                    <button
                      type="button"
                      onClick={() => setSelectedVideo(video)}
                      className="group relative block aspect-video w-full overflow-hidden bg-ink text-left"
                    >
                      {video.thumbnail_url ? (
                        <img
                          src={video.thumbnail_url}
                          alt={video.title}
                          className="h-full w-full object-cover opacity-90 transition-transform group-hover:scale-105"
                        />
                      ) : (
                        <div className="card-grad-indigo h-full w-full opacity-90" />
                      )}
                      <div className="absolute inset-0 grid place-items-center bg-ink/20 transition-colors group-hover:bg-ink/35">
                        <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-ink shadow-md">
                          <Play className="ml-0.5 h-5 w-5" aria-hidden />
                        </span>
                      </div>
                      <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-white">
                        {formatDuration(video.duration_seconds)}
                      </span>
                    </button>

                    <div className="space-y-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="slate">{video.category}</Badge>
                        {video.course && (
                          <Link
                            to={`/courses/${video.course.slug}`}
                            className="truncate text-[11px] font-semibold text-coralbrand hover:underline"
                          >
                            {video.course.title}
                          </Link>
                        )}
                      </div>
                      <h2 className="line-clamp-2 text-sm font-bold text-ink">{video.title}</h2>
                      {video.description && <p className="line-clamp-2 text-xs text-muted">{video.description}</p>}
                    </div>
                  </Card>
                ))}
              </div>
              <Pagination
                page={videosQuery.data!.meta.current_page}
                lastPage={videosQuery.data!.meta.last_page}
                onPage={setLibraryPage}
              />
            </>
          )}
        </div>
      )}

      {selectedLesson && selectedLesson.video_url && (
        <VideoPlayerModal
          open={Boolean(selectedLesson)}
          onClose={() => setSelectedLesson(null)}
          title={selectedLesson.title}
          videoUrl={selectedLesson.video_url}
          description={selectedLesson.description}
          initialSeconds={selectedLesson.my_progress?.watched_seconds ?? 0}
          completed={Boolean(selectedLesson.my_progress?.completed_at)}
          onSaveProgress={async (watched_seconds, completed) => {
            await progressMutation.mutateAsync({ id: selectedLesson.id, watched_seconds, completed })
            if (completed) toast(t('recorded.progressSaved'))
          }}
        />
      )}

      {selectedVideo && (
        <VideoPlayerModal
          open={Boolean(selectedVideo)}
          onClose={() => setSelectedVideo(null)}
          title={selectedVideo.title}
          videoUrl={selectedVideo.video_url}
          description={selectedVideo.description}
        />
      )}
    </div>
  )
}
