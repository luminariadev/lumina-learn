<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\AssignmentSource;
use App\Enums\AssignmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\AssignmentRequest;
use App\Http\Resources\AssignmentResource;
use App\Models\Assignment;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\ReminderDispatch;
use App\Services\AssignmentPublisher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AssignmentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:draft,published,closed'],
            'course' => ['nullable', 'string', 'max:160'],
            'due' => ['nullable', 'in:upcoming,overdue,all'],
        ]);
        $user = $request->user();
        $taughtIds = $user->taughtCourses()->pluck('id')->all();

        $query = Assignment::query()
            ->when(! $user->isAdmin(), fn (Builder $q) => $q
                ->whereIn('course_id', $user->memberCourseIds())
                ->where(fn (Builder $v) => $v
                    ->whereIn('status', [AssignmentStatus::Published->value, AssignmentStatus::Closed->value])
                    ->orWhereIn('course_id', $taughtIds)))
            ->when($filters['status'] ?? null, fn (Builder $q, string $s) => $q->where('status', $s))
            ->when($filters['course'] ?? null, fn (Builder $q, string $slug) => $q->whereHas('course', fn ($c) => $c->where('slug', $slug)))
            ->with('course')
            ->withMySubmission($user)
            ->withCount('submissions');

        match ($filters['due'] ?? 'all') {
            'upcoming' => $query->where('due_at', '>=', now())->orderBy('due_at'),
            'overdue' => $query->where('due_at', '<', now())->orderByDesc('due_at'),
            default => $query->orderByRaw('due_at asc nulls last'),
        };

        return AssignmentResource::collection($query->paginate(20)->withQueryString());
    }

    public function store(AssignmentRequest $request, Course $course, AssignmentPublisher $publisher): JsonResponse
    {
        Gate::authorize('manage', $course);
        $data = $request->validated();

        $assignment = Assignment::query()->create([
            ...collect($data)->except(['lesson_id', 'status'])->all(),
            'course_id' => $course->id,
            'lesson_id' => $this->lessonId($course, $data['lesson_id'] ?? null),
            'status' => AssignmentStatus::Draft,
            'source' => AssignmentSource::Manual,
            'extractor' => 'manual',
            'created_by' => $request->user()->id,
        ]);

        if (($data['status'] ?? 'draft') === AssignmentStatus::Published->value) {
            $publisher->publish($assignment);
        }

        return AssignmentResource::make($assignment->load('course'))->response()->setStatusCode(201);
    }

    public function show(Request $request, Assignment $assignment): AssignmentResource
    {
        Gate::authorize('view', $assignment);

        return AssignmentResource::make(
            $assignment->load(['course', 'mySubmission' => fn ($q) => $q->where('user_id', $request->user()->id)])
                ->loadCount('submissions')
        );
    }

    public function update(AssignmentRequest $request, Assignment $assignment): AssignmentResource
    {
        Gate::authorize('manage', $assignment);
        $data = $request->validated();
        $previousDue = $assignment->due_at;

        if (array_key_exists('lesson_id', $data)) {
            $assignment->lesson_id = $this->lessonId($assignment->course, $data['lesson_id']);
        }

        $assignment->fill(collect($data)->except('lesson_id')->all())->save();

        // A shifted deadline re-arms reminders, mirroring academic-agent clear_task_reminders.
        if ($previousDue?->getTimestamp() !== $assignment->due_at?->getTimestamp()) {
            ReminderDispatch::query()->where('assignment_id', $assignment->id)->delete();
        }

        return AssignmentResource::make($assignment->load('course'));
    }

    public function destroy(Assignment $assignment): Response
    {
        Gate::authorize('manage', $assignment);

        $assignment->delete();

        return response()->noContent();
    }

    public function publish(Assignment $assignment, AssignmentPublisher $publisher): AssignmentResource
    {
        Gate::authorize('manage', $assignment);

        return AssignmentResource::make($publisher->publish($assignment)->load('course'));
    }

    public function close(Assignment $assignment): AssignmentResource
    {
        Gate::authorize('manage', $assignment);

        $assignment->forceFill(['status' => AssignmentStatus::Closed])->save();

        return AssignmentResource::make($assignment->load('course'));
    }

    private function lessonId(Course $course, ?string $lessonUuid): ?int
    {
        if ($lessonUuid === null) {
            return null;
        }

        $id = Lesson::query()->where('course_id', $course->id)->where('uuid', $lessonUuid)->value('id');

        if ($id === null) {
            throw ValidationException::withMessages(['lesson_id' => 'The lesson does not belong to this course.']);
        }

        return (int) $id;
    }
}
