<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnnouncementRequest;
use App\Http\Resources\AnnouncementResource;
use App\Models\Course;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class AnnouncementController extends Controller
{
    public function index(Course $course): AnonymousResourceCollection
    {
        Gate::authorize('learn', $course);

        return AnnouncementResource::collection(
            $course->announcements()
                ->with('author')
                ->whereNotNull('published_at')
                ->orderByDesc('pinned')
                ->orderByDesc('published_at')
                ->get()
        );
    }

    public function store(AnnouncementRequest $request, Course $course): JsonResponse
    {
        Gate::authorize('manage', $course);

        $announcement = $course->announcements()->create([
            ...$request->validated(),
            'author_id' => $request->user()->id,
            'published_at' => now(),
        ]);

        return AnnouncementResource::make($announcement->load('author'))->response()->setStatusCode(201);
    }
}
