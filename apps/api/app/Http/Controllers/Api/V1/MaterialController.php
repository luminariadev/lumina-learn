<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\MaterialRequest;
use App\Http\Resources\MaterialResource;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Material;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MaterialController extends Controller
{
    public function index(Course $course): AnonymousResourceCollection
    {
        Gate::authorize('learn', $course);

        return MaterialResource::collection($course->materials()->with('lesson')->latest()->get());
    }

    public function store(MaterialRequest $request, Course $course): JsonResponse
    {
        Gate::authorize('manage', $course);

        $lessonId = null;
        if ($request->filled('lesson_id')) {
            $lessonId = Lesson::query()->where('course_id', $course->id)->where('uuid', $request->validated('lesson_id'))->value('id');
            if ($lessonId === null) {
                throw ValidationException::withMessages(['lesson_id' => 'The lesson does not belong to this course.']);
            }
        }

        $file = $request->file('file');
        $path = $file->storeAs(
            'materials/'.$course->uuid,
            Str::uuid7().'.'.strtolower($file->getClientOriginalExtension()),
            'local',
        );

        $material = Material::query()->create([
            'course_id' => $course->id,
            'lesson_id' => $lessonId,
            'uploaded_by' => $request->user()->id,
            'title' => $request->validated('title'),
            'disk' => 'local',
            'path' => $path,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'mime' => $file->getClientMimeType(),
            'size_bytes' => $file->getSize(),
        ]);

        return MaterialResource::make($material->load('lesson'))->response()->setStatusCode(201);
    }

    public function download(Material $material): StreamedResponse
    {
        Gate::authorize('learn', $material->loadMissing('course')->course);

        abort_unless(Storage::disk($material->disk)->exists($material->path), 404, 'The file is no longer available.');

        $material->increment('download_count');

        return Storage::disk($material->disk)->download($material->path, $material->original_name);
    }

    public function destroy(Material $material): Response
    {
        Gate::authorize('manage', $material->loadMissing('course')->course);

        Storage::disk($material->disk)->delete($material->path);
        $material->delete();

        return response()->noContent();
    }
}
