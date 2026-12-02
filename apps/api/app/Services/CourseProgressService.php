<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\EnrollmentStatus;
use App\Models\Course;
use App\Models\CourseEnrollment;
use App\Models\Lesson;
use App\Models\LessonAttendance;
use App\Models\LessonProgress;
use App\Models\User;

/**
 * Progress = completed recorded lessons + attended live lessons, divided by published lessons.
 */
final class CourseProgressService
{
    public function recalculate(Course $course, User $user): int
    {
        $lessonIds = Lesson::query()
            ->where('course_id', $course->id)
            ->whereNotNull('published_at')
            ->pluck('id');

        if ($lessonIds->isEmpty()) {
            return 0;
        }

        $completed = LessonProgress::query()
            ->where('user_id', $user->id)
            ->whereIn('lesson_id', $lessonIds)
            ->whereNotNull('completed_at')
            ->pluck('lesson_id');

        $attended = LessonAttendance::query()
            ->where('user_id', $user->id)
            ->whereIn('lesson_id', $lessonIds)
            ->pluck('lesson_id');

        $done = $completed->merge($attended)->unique()->count();
        $percent = (int) round(min(100, $done / $lessonIds->count() * 100));

        CourseEnrollment::query()
            ->where('course_id', $course->id)
            ->where('user_id', $user->id)
            ->update([
                'progress_percent' => $percent,
                'status' => $percent >= 100 ? EnrollmentStatus::Completed->value : EnrollmentStatus::Active->value,
                'completed_at' => $percent >= 100 ? now() : null,
                'updated_at' => now(),
            ]);

        return $percent;
    }
}
