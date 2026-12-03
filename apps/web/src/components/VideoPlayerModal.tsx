import { CheckCircle2 } from 'lucide-react'
import { useRef } from 'react'
import { useI18n } from '../lib/i18n'
import { Modal } from './Modal'
import { Button } from './ui'

interface VideoPlayerModalProps {
  open: boolean
  onClose: () => void
  title: string
  videoUrl: string
  description?: string | null
  initialSeconds?: number
  completed?: boolean
  onSaveProgress?: (watchedSeconds: number, completed: boolean) => Promise<void> | void
}

export function VideoPlayerModal({
  open,
  onClose,
  title,
  videoUrl,
  description,
  initialSeconds = 0,
  completed = false,
  onSaveProgress,
}: VideoPlayerModalProps) {
  const { t } = useI18n()
  const videoRef = useRef<HTMLVideoElement>(null)
  const lastSaved = useRef(0)

  const handleClose = () => {
    if (onSaveProgress && videoRef.current) {
      const current = Math.floor(videoRef.current.currentTime || 0)
      if (current > 0) {
        void onSaveProgress(current, completed)
      }
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title}
      size="lg"
      footer={
        onSaveProgress ? (
          <Button
            size="sm"
            variant={completed ? 'secondary' : 'primary'}
            onClick={() => {
              const seconds = Math.floor(videoRef.current?.currentTime || initialSeconds || 0)
              void onSaveProgress(seconds, true)
            }}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            {completed ? t('course.completed') : t('course.markComplete')}
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-3">
        <div className="overflow-hidden rounded-2xl bg-ink">
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            className="aspect-video w-full"
            onLoadedMetadata={() => {
              if (videoRef.current && initialSeconds > 0 && initialSeconds < videoRef.current.duration) {
                videoRef.current.currentTime = initialSeconds
              }
            }}
            onTimeUpdate={() => {
              if (!onSaveProgress || !videoRef.current) return
              const now = Math.floor(videoRef.current.currentTime)
              if (now - lastSaved.current >= 15) {
                lastSaved.current = now
                void onSaveProgress(now, completed)
              }
            }}
            onEnded={() => {
              if (!onSaveProgress || !videoRef.current) return
              const total = Math.floor(videoRef.current.duration || videoRef.current.currentTime || 0)
              void onSaveProgress(total, true)
            }}
          />
        </div>
        {description && <p className="text-sm leading-relaxed text-muted">{description}</p>}
      </div>
    </Modal>
  )
}
