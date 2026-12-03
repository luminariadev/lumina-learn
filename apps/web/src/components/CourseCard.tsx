import { BookOpen, Users } from 'lucide-react'
import { Link } from 'react-router'
import { useI18n } from '../lib/i18n'
import type { Course } from '../lib/types'
import { ProgressBar, themeClass } from './ui'

interface CourseCardProps {
  course: Course
  to?: string
}

export function CourseCard({ course, to }: CourseCardProps) {
  const { t } = useI18n()
  const progress = course.progress_percent ?? 0

  return (
    <Link
      to={to ?? `/courses/${course.slug}`}
      className={`group flex flex-col justify-between rounded-3xl p-5 text-white shadow-sm transition-transform duration-150 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-slatebrand ${themeClass(course.theme)}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">
            {course.unit_label || course.code}
          </span>
          <span className="text-[11px] font-medium text-white/85">{course.category}</span>
        </div>

        <h3 className="mt-4 text-[15px] font-bold leading-snug">{course.title}</h3>
        <p className="mt-1 text-xs text-white/85">
          {t('classes.teacher', { name: course.instructor?.name ?? '-' })}
        </p>
      </div>

      <div className="mt-5 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-white/90">
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" aria-hidden />
            {t('classes.files', { count: course.lessons_count ?? 0 })}
          </span>
          {course.members_count !== undefined && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden />
              {course.members_count}
            </span>
          )}
        </div>

        {course.is_enrolled && (
          <div className="space-y-1">
            <ProgressBar value={progress} light />
            <p className="text-right text-[10px] font-semibold text-white/90">
              {t('classes.progress', { percent: Math.round(progress) })}
            </p>
          </div>
        )}
      </div>
    </Link>
  )
}
