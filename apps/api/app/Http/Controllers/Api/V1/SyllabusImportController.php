<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\AssignmentKind;
use App\Enums\AssignmentPriority;
use App\Enums\AssignmentSource;
use App\Enums\AssignmentStatus;
use App\Enums\SyllabusImportStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\AssignmentRequest;
use App\Http\Requests\SyllabusImportRequest;
use App\Http\Resources\AssignmentResource;
use App\Http\Resources\SyllabusImportResource;
use App\Jobs\ExtractSyllabusJob;
use App\Models\Assignment;
use App\Models\Course;
use App\Models\SyllabusImport;
use App\Services\AssignmentPublisher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

/**
 * Syllabus/RPS upload -> academic-core extraction in lumina-engine -> reviewed assignment (PRD F1, 5.7).
 */
class SyllabusImportController extends Controller
{
    public function store(SyllabusImportRequest $request, Course $course): JsonResponse
    {
        Gate::authorize('manage', $course);

        $file = $request->file('file');
        $hash = hash_file('sha256', $file->getRealPath());

        $existing = SyllabusImport::query()->where('course_id', $course->id)->where('content_hash', $hash)->first();
        if ($existing !== null) {
            return SyllabusImportResource::make($existing->load(['course', 'assignment']))
                ->additional(['meta' => ['duplicate' => true]])
                ->response()
                ->setStatusCode(200);
        }

        $path = $file->storeAs(
            'syllabus/'.$course->uuid,
            Str::uuid7().'.'.strtolower($file->getClientOriginalExtension()),
            'local',
        );

        $import = SyllabusImport::query()->create([
            'course_id' => $course->id,
            'uploaded_by' => $request->user()->id,
            'disk' => 'local',
            'path' => $path,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'mime' => $file->getClientMimeType(),
            'size_bytes' => $file->getSize(),
            'content_hash' => $hash,
            'status' => SyllabusImportStatus::Queued,
        ]);

        ExtractSyllabusJob::dispatch($import);

        return SyllabusImportResource::make($import->fresh(['course', 'assignment']))
            ->additional(['meta' => ['duplicate' => false]])
            ->response()
            ->setStatusCode(202);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['course' => ['nullable', 'string', 'max:160']]);
        $user = $request->user();

        $imports = SyllabusImport::query()
            ->with(['course', 'assignment'])
            ->when(! $user->isAdmin(), fn ($q) => $q->whereHas('course', fn ($c) => $c->where('instructor_id', $user->id)))
            ->when($filters['course'] ?? null, fn ($q, string $slug) => $q->whereHas('course', fn ($c) => $c->where('slug', $slug)))
            ->latest()
            ->paginate(20);

        return SyllabusImportResource::collection($imports);
    }

    public function show(SyllabusImport $import): SyllabusImportResource
    {
        Gate::authorize('manage', $import->loadMissing('course')->course);

        return SyllabusImportResource::make($import->load('assignment'));
    }

    public function retry(SyllabusImport $import): JsonResponse
    {
        Gate::authorize('manage', $import->loadMissing('course')->course);

        if (! in_array($import->status, [SyllabusImportStatus::Failed, SyllabusImportStatus::Extracted], true)) {
            return response()->json(['message' => 'Only failed or extracted imports can be retried.'], 409);
        }

        $import->forceFill(['status' => SyllabusImportStatus::Queued, 'error' => null])->save();
        ExtractSyllabusJob::dispatch($import);

        return SyllabusImportResource::make($import->fresh(['course', 'assignment']))->response()->setStatusCode(202);
    }

    /**
     * Publishes the reviewed extraction as an assignment. The request body carries the lecturer's edits.
     */
    public function publish(AssignmentRequest $request, SyllabusImport $import, AssignmentPublisher $publisher): JsonResponse
    {
        $course = $import->loadMissing('course')->course;
        Gate::authorize('manage', $course);

        if ($import->status !== SyllabusImportStatus::Extracted) {
            return response()->json(['message' => 'Only extracted imports can be published.'], 409);
        }

        $data = $request->validated();
        $extraction = $import->extraction ?? [];

        $assignment = DB::transaction(function () use ($data, $extraction, $import, $course, $request): Assignment {
            $assignment = Assignment::query()->create([
                ...collect($data)->except(['lesson_id', 'status'])->all(),
                'kind' => $data['kind'] ?? AssignmentKind::parseLoose($extraction['kind'] ?? null),
                'priority' => $data['priority'] ?? AssignmentPriority::parseLoose($extraction['priority'] ?? null),
                'course_id' => $course->id,
                'status' => AssignmentStatus::Draft,
                'source' => AssignmentSource::AiExtraction,
                'extractor' => (string) ($extraction['extractor'] ?? 'heuristic'),
                'syllabus_import_id' => $import->id,
                'created_by' => $request->user()->id,
            ]);

            $import->forceFill(['status' => SyllabusImportStatus::Published, 'assignment_id' => $assignment->id])->save();

            return $assignment;
        });

        if (($data['status'] ?? AssignmentStatus::Published->value) === AssignmentStatus::Published->value) {
            $publisher->publish($assignment);
        }

        return AssignmentResource::make($assignment->load('course'))->response()->setStatusCode(201);
    }
}
