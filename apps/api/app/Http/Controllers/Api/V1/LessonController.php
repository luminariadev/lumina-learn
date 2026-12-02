<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\LessonType;
use App\Http\Controllers\Controller;
use App\Http\Requests\LessonProgressRequest;
use App\Http\Requests\LessonRequest;
use App\Http\Resources\LessonResource;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonAttendance;
use App\Models\LessonProgress;
use App\Services\CourseProgressService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class LessonController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'type' => ['nullable', 'string', 'max:40'],
            'scope' => ['nullable', 'in:upcoming,past'],
            'course' => ['nullable', 'string', 'max:160'],
        ]);
        $user = $request->user();
        $types = array_filter(explode(',', (string) ($filters['type'] ?? '')));

        foreach ($types as $type) {
            if (LessonType::tryFrom($type) === null) {
                throw ValidationException::withMessages(['type' => "Unknown lesson type '{$type}'."]);
            }
        }

        $taughtIds = $user->isAdmin() ? null : $user->taughtCourses()->pluck('id')->all();

        $query = Lesson::query()
            ->whereIn('course_id', $user->memberCourseIds())
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $p) => $p->whereNotNull('published_at')->where('published_at', '<=', now()))
                ->when($taughtIds !== null, fn (Builder $t) => $t->orWhereIn('course_id', $taughtIds)))
            ->when($types !== [], fn (Builder $q) => $q->whereIn('type', $types))
            ->when($filters['course'] ?? null, fn (Builder $q, string $slug) => $q->whereHas('course', fn ($c) => $c->where('slug', $slug)))
            ->with([
                'course' => fn ($q) => $q->withCount('enrollments')->with('instructor'),
                'progress' => fn ($q) => $q->where('user_id', $user->id),
                'attendances' => fn ($q) => $q->where('user_id', $user->id),
            ])
            ->withCount('materials');

        $endExpression = "scheduled_at + (duration_minutes * interval '1 minute')";
        match ($filters['scope'] ?? null) {
            'upcoming' => $query->whereRaw("{$endExpression} >= ?", [now()])->orderBy('scheduled_at'),
            'past' => $query->whereRaw("{$endExpression} < ?", [now()])->orderByDesc('scheduled_at'),
            default => $query->orderByDesc('scheduled_at'),
        };

        return LessonResource::collection($query->paginate(20)->withQueryString());
    }

    public function store(LessonRequest $request, Course $course): JsonResponse
    {
        Gate::authorize('manage', $course);
        $data = $request->validated();
        $this->assertModuleBelongs($course, $data['module_id'] ?? null);

        $lesson = $course->lessons()->create([
            ...collect($data)->except('publish')->all(),
            'published_at' => ($data['publish'] ?? true) ? now() : null,
        ]);

        return LessonResource::make($lesson->load('course'))->response()->setStatusCode(201);
    }

    public function show(Request $request, Lesson $lesson): LessonResource
    {
        $lesson->load(['course' => fn ($q) => $q->withCount('enrollments')->with('instructor')]);
        Gate::authorize('learn', $lesson->course);

        if ($lesson->published_at === null && Gate::denies('manage', $lesson->course)) {
            abort(404);
        }

        $userId = $request->user()->id;

        return LessonResource::make($lesson->load([
            'materials',
            'progress' => fn ($q) => $q->where('user_id', $userId),
            'attendances' => fn ($q) => $q->where('user_id', $userId),
        ]));
    }

    public function update(LessonRequest $request, Lesson $lesson): LessonResource
    {
        $course = $lesson->loadMissing('course')->course;
        Gate::authorize('manage', $course);
        $data = $request->validated();

        if (array_key_exists('module_id', $data)) {
            $this->assertModuleBelongs($course, $data['module_id']);
        }

        if (array_key_exists('publish', $data)) {
            $lesson->published_at = $data['publish'] ? ($lesson->published_at ?? now()) : null;
        }

        $lesson->fill(collect($data)->except('publish')->all())->save();

        return LessonResource::make($lesson);
    }

    public function destroy(Lesson $lesson): Response
    {
        Gate::authorize('manage', $lesson->loadMissing('course')->course);

        $lesson->delete();

        return response()->noContent();
    }

    /**
     * Returns the meeting URL only inside the join window (PRD F5).
     */
    public function join(Request $request, Lesson $lesson, CourseProgressService $progress): JsonResponse
    {
        $course = $lesson->loadMissing('course')->course;
        Gate::authorize('learn', $course);

        if ($lesson->type !== LessonType::Live) {
            return response()->json(['message' => 'Only live lessons can be joined.'], 422);
        }

        if (! $lesson->isJoinableAt(now())) {
            return response()->json([
                'message' => 'This live lesson is not open yet or has already ended.',
                'opens_at' => $lesson->joinOpensAt()?->utc()->toIso8601ZuluString(),
                'ends_at' => $lesson->endsAt()?->utc()->toIso8601ZuluString(),
            ], 409);
        }

        $user = $request->user();
        $attendance = LessonAttendance::query()->firstOrCreate(
            ['lesson_id' => $lesson->id, 'user_id' => $user->id],
            ['joined_at' => now()],
        );

        if (! $course->isTaughtBy($user)) {
            $progress->recalculate($course, $user);
        }

        return response()->json(['data' => [
            'meeting_url' => $lesson->meeting_url,
            'joined_at' => $attendance->joined_at?->utc()->toIso8601ZuluString(),
        ]]);
    }

    public function progress(LessonProgressRequest $request, Lesson $lesson, CourseProgressService $progress): JsonResponse
    {
        $course = $lesson->loadMissing('course')->course;
        Gate::authorize('learn', $course);

        if ($lesson->type === LessonType::Live) {
            return response()->json(['message' => 'Progress is tracked for recorded and reading lessons.'], 422);
        }

        $user = $request->user();
        $record = LessonProgress::query()->firstOrNew(['lesson_id' => $lesson->id, 'user_id' => $user->id]);
        $record->watched_seconds = max((int) $record->watched_seconds, (int) $request->validated('watched_seconds'));

        if ($request->boolean('completed') && $record->completed_at === null) {
            $record->completed_at = now();
        }

        $record->save();
        $percent = $progress->recalculate($course, $user);

        return response()->json(['data' => [
            'watched_seconds' => $record->watched_seconds,
            'completed_at' => $record->completed_at?->utc()->toIso8601ZuluString(),
            'course_progress_percent' => $percent,
        ]]);
    }

    private function assertModuleBelongs(Course $course, mixed $moduleId): void
    {
        if ($moduleId !== null && ! $course->modules()->whereKey($moduleId)->exists()) {
            throw ValidationException::withMessages(['module_id' => 'The module does not belong to this course.']);
        }
    }
}
