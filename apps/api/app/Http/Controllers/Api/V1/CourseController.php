<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentRequestStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CourseRequest;
use App\Http\Resources\CourseResource;
use App\Models\Course;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class CourseController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:60'],
            'level' => ['nullable', 'string', 'max:20'],
            'mine' => ['nullable', 'boolean'],
        ]);
        $user = $request->user();

        $query = $this->withViewerState(Course::query(), $user)
            ->when($filters['q'] ?? null, function (Builder $q, string $term): void {
                $like = '%'.addcslashes($term, '%_\\').'%';
                $q->where(fn (Builder $w) => $w->where('title', 'ilike', $like)->orWhere('code', 'ilike', $like));
            })
            ->when($filters['category'] ?? null, fn (Builder $q, string $c) => $q->where('category', $c))
            ->when($filters['level'] ?? null, fn (Builder $q, string $l) => $q->where('level', $l));

        if ($request->boolean('mine')) {
            $query->forMember($user);
        } else {
            $query->where(fn (Builder $q) => $q
                ->where('status', CourseStatus::Published->value)
                ->orWhere('instructor_id', $user->id));
        }

        return CourseResource::collection($query->orderBy('title')->paginate(12)->withQueryString());
    }

    public function classroom(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $courses = $this->withViewerState(Course::query(), $user)
            ->when(! $user->isAdmin(), fn (Builder $q) => $q->forMember($user))
            ->orderBy('title')
            ->get();

        return CourseResource::collection($courses);
    }

    public function store(CourseRequest $request): JsonResponse
    {
        Gate::authorize('create', Course::class);

        $data = $request->validated();
        $course = Course::query()->create([
            ...$data,
            'slug' => $this->uniqueSlug($data['title']),
            'instructor_id' => $request->user()->id,
            'status' => $data['status'] ?? CourseStatus::Draft->value,
        ]);

        return CourseResource::make($course->load('instructor'))->response()->setStatusCode(201);
    }

    public function show(Request $request, Course $course): CourseResource
    {
        Gate::authorize('view', $course);
        $user = $request->user();
        $canManage = Gate::allows('manage', $course);

        $course->load([
            'instructor',
            'modules.lessons' => fn ($q) => $q
                ->when(! $canManage, fn ($l) => $l->whereNotNull('published_at'))
                ->with(['progress' => fn ($p) => $p->where('user_id', $user->id)]),
            'enrollments' => fn ($q) => $q->where('user_id', $user->id),
            'enrollmentRequests' => fn ($q) => $q->where('user_id', $user->id)->where('status', EnrollmentRequestStatus::Pending->value),
        ])->loadCount(['enrollments', 'lessons', 'assignments']);

        return CourseResource::make($course);
    }

    public function update(CourseRequest $request, Course $course): CourseResource
    {
        Gate::authorize('update', $course);

        $course->fill($request->validated())->save();

        return CourseResource::make($course->load('instructor'));
    }

    public function destroy(Course $course): Response|JsonResponse
    {
        Gate::authorize('delete', $course);

        if ($course->enrollments()->exists()) {
            return response()->json(['message' => 'This course has enrolled students. Archive it instead.'], 409);
        }

        $course->delete();

        return response()->noContent();
    }

    /**
     * @param  Builder<Course>  $query
     * @return Builder<Course>
     */
    private function withViewerState(Builder $query, User $user): Builder
    {
        return $query
            ->with([
                'instructor',
                'enrollments' => fn ($q) => $q->where('user_id', $user->id),
                'enrollmentRequests' => fn ($q) => $q->where('user_id', $user->id)->where('status', EnrollmentRequestStatus::Pending->value),
            ])
            ->withCount(['enrollments', 'lessons']);
    }

    private function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'course';
        $slug = $base;
        $i = 2;

        while (Course::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}
