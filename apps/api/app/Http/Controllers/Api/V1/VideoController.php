<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\VideoRequest;
use App\Http\Resources\VideoResource;
use App\Models\Course;
use App\Models\User;
use App\Models\Video;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class VideoController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'category' => ['nullable', 'string', 'max:60'],
            'q' => ['nullable', 'string', 'max:100'],
            'course' => ['nullable', 'string', 'max:160'],
        ]);

        $videos = Video::query()
            ->published()
            ->with('course')
            ->when($filters['category'] ?? null, fn (Builder $q, string $c) => $q->where('category', $c))
            ->when($filters['q'] ?? null, fn (Builder $q, string $t) => $q->where('title', 'ilike', '%'.addcslashes($t, '%_\\').'%'))
            ->when($filters['course'] ?? null, fn (Builder $q, string $slug) => $q->whereHas('course', fn ($c) => $c->where('slug', $slug)))
            ->orderByDesc('published_at')
            ->paginate(24)
            ->withQueryString();

        return VideoResource::collection($videos);
    }

    public function categories(): JsonResponse
    {
        return response()->json([
            'data' => Video::query()->published()->distinct()->orderBy('category')->pluck('category'),
        ]);
    }

    public function store(VideoRequest $request): JsonResponse
    {
        $data = $request->validated();
        $courseId = $this->authorizedCourseId($request->user(), $data['course'] ?? null);

        $video = Video::query()->create([
            ...collect($data)->except(['course', 'published'])->all(),
            'course_id' => $courseId,
            'created_by' => $request->user()->id,
            'published_at' => ($data['published'] ?? true) ? now() : null,
        ]);

        return VideoResource::make($video->load('course'))->response()->setStatusCode(201);
    }

    public function update(VideoRequest $request, Video $video): VideoResource
    {
        $this->authorizeVideo($request->user(), $video);
        $data = $request->validated();

        if (array_key_exists('course', $data)) {
            $video->course_id = $this->authorizedCourseId($request->user(), $data['course']);
        }

        if (array_key_exists('published', $data)) {
            $video->published_at = $data['published'] ? ($video->published_at ?? now()) : null;
        }

        $video->fill(collect($data)->except(['course', 'published'])->all())->save();

        return VideoResource::make($video->load('course'));
    }

    public function destroy(Request $request, Video $video): Response
    {
        $this->authorizeVideo($request->user(), $video);

        $video->delete();

        return response()->noContent();
    }

    private function authorizedCourseId(User $user, ?string $slug): ?int
    {
        if ($slug === null) {
            return null;
        }

        $course = Course::query()->where('slug', $slug)->firstOrFail();
        Gate::forUser($user)->authorize('manage', $course);

        return $course->id;
    }

    private function authorizeVideo(User $user, Video $video): void
    {
        $video->loadMissing('course');

        $allowed = $user->isAdmin()
            || $video->created_by === $user->id
            || ($video->course !== null && $video->course->isTaughtBy($user));

        abort_unless($allowed, 403, 'You cannot manage this video.');
    }
}
