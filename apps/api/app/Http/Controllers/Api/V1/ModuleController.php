<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ModuleRequest;
use App\Http\Resources\ModuleResource;
use App\Models\Course;
use App\Models\CourseModule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class ModuleController extends Controller
{
    public function index(Course $course): AnonymousResourceCollection
    {
        Gate::authorize('learn', $course);

        return ModuleResource::collection($course->modules()->get());
    }

    public function store(ModuleRequest $request, Course $course): JsonResponse
    {
        Gate::authorize('manage', $course);

        $module = $course->modules()->create([
            'title' => $request->validated('title'),
            'position' => $request->validated('position') ?? ((int) $course->modules()->max('position') + 1),
        ]);

        return ModuleResource::make($module)->response()->setStatusCode(201);
    }

    public function update(ModuleRequest $request, CourseModule $module): ModuleResource
    {
        Gate::authorize('manage', $module->loadMissing('course')->course);

        $module->fill($request->validated())->save();

        return ModuleResource::make($module);
    }

    public function destroy(CourseModule $module): Response
    {
        Gate::authorize('manage', $module->loadMissing('course')->course);

        $module->delete();

        return response()->noContent();
    }
}
