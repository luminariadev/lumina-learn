<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\LessonType;
use App\Http\Controllers\Controller;
use App\Http\Resources\AssignmentResource;
use App\Http\Resources\CourseResource;
use App\Http\Resources\ReminderResource;
use App\Models\Assignment;
use App\Models\Course;
use App\Models\IntegrationToken;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Submission;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Data for the Learnthru dashboard: welcome card, Classes grid, Lessons table and right sidebar.
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $courseIds = $user->memberCourseIds();
        $now = now();

        $classes = Course::query()
            ->whereIn('id', $courseIds)
            ->with(['instructor', 'enrollments' => fn ($q) => $q->where('user_id', $user->id)])
            ->withCount(['enrollments', 'lessons'])
            ->orderBy('title')
            ->limit(3)
            ->get();

        $lessons = Lesson::query()
            ->whereIn('course_id', $courseIds)
            ->whereNotNull('published_at')
            ->where('scheduled_at', '>=', $now->copy()->subDays(14))
            ->with([
                'course' => fn ($q) => $q->withCount('enrollments')->with('instructor'),
                'progress' => fn ($q) => $q->where('user_id', $user->id),
                'attendances' => fn ($q) => $q->where('user_id', $user->id),
                'materials' => fn ($q) => $q->orderBy('id'),
            ])
            ->orderBy('scheduled_at')
            ->limit(8)
            ->get();

        $upcoming = Assignment::query()
            ->whereIn('course_id', $courseIds)
            ->visible()
            ->where('due_at', '>=', $now)
            ->with('course')
            ->withMySubmission($user)
            ->orderBy('due_at')
            ->limit(5)
            ->get();

        $handedInIds = Submission::query()
            ->where('user_id', $user->id)
            ->where('status', '!=', 'draft')
            ->pluck('assignment_id');

        $pendingAssignments = Assignment::query()
            ->whereIn('course_id', $courseIds)
            ->visible()
            ->where('due_at', '>=', $now)
            ->whereNotIn('id', $handedInIds)
            ->count();

        $nextLive = Lesson::query()
            ->whereIn('course_id', $courseIds)
            ->whereNotNull('published_at')
            ->where('type', LessonType::Live->value)
            ->where('scheduled_at', '>=', $now->copy()->subHour())
            ->orderBy('scheduled_at')
            ->first(['uuid', 'title', 'scheduled_at']);

        $reminders = $user->reminders()
            ->whereNull('done_at')
            ->where('remind_at', '>=', $now->copy()->subDay())
            ->orderBy('remind_at')
            ->limit(5)
            ->get();

        $lastAgentSync = IntegrationToken::query()->where('user_id', $user->id)->max('last_used_at');

        return response()->json([
            'data' => [
                'welcome' => [
                    'name' => $user->name,
                    'headline' => $user->headline,
                    'pending_assignments' => $pendingAssignments,
                    'next_live_lesson' => $nextLive === null ? null : [
                        'id' => $nextLive->uuid,
                        'title' => $nextLive->title,
                        'scheduled_at' => $this->ts($nextLive->scheduled_at),
                    ],
                ],
                'stats' => [
                    'courses' => count($courseIds),
                    'pending_assignments' => $pendingAssignments,
                    'completed_lessons' => LessonProgress::query()->where('user_id', $user->id)->whereNotNull('completed_at')->count(),
                    'average_score' => ($avg = Submission::query()->where('user_id', $user->id)->whereNotNull('score')->avg('score')) === null ? null : round((float) $avg, 1),
                ],
                'classes' => CourseResource::collection($classes)->resolve($request),
                'lessons' => $lessons->map(fn (Lesson $lesson): array => $this->lessonRow($lesson, $user->id))->values(),
                'upcoming_assignments' => AssignmentResource::collection($upcoming)->resolve($request),
                'reminders' => ReminderResource::collection($reminders)->resolve($request),
                'academic_agent' => [
                    'connected' => $user->agentConnections()->exists() || $lastAgentSync !== null,
                    'last_sync_at' => $lastAgentSync === null ? null : $this->ts(CarbonImmutable::parse($lastAgentSync)),
                ],
            ],
        ]);
    }

    /**
     * Row for the "Lessons" table: class, teacher, members, starting, material, status.
     *
     * @return array<string, mixed>
     */
    private function lessonRow(Lesson $lesson, int $userId): array
    {
        $material = $lesson->materials->first();
        $done = $lesson->progress->contains(fn ($p) => $p->user_id === $userId && $p->completed_at !== null)
            || $lesson->attendances->contains('user_id', $userId);

        return [
            'id' => $lesson->uuid,
            'title' => $lesson->title,
            'type' => $lesson->type->value,
            'course' => [
                'id' => $lesson->course->uuid,
                'slug' => $lesson->course->slug,
                'title' => $lesson->course->title,
                'theme' => $lesson->course->theme->value,
            ],
            'teacher' => $lesson->course->instructor?->name,
            'members' => (int) $lesson->course->enrollments_count,
            'starting' => $this->ts($lesson->scheduled_at),
            'material' => $material === null ? null : [
                'id' => $material->uuid,
                'title' => $material->title,
                'download_url' => '/api/v1/materials/'.$material->uuid.'/download',
            ],
            'status' => $done ? 'done' : 'pending',
        ];
    }

    private function ts(?CarbonInterface $value): ?string
    {
        return $value?->copy()->utc()->toIso8601ZuluString();
    }
}
