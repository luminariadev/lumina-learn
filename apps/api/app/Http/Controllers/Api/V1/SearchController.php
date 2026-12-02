<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\CourseStatus;
use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\Video;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);
        $term = '%'.addcslashes($data['q'], '%_\\').'%';
        $user = $request->user();
        $courseIds = $user->memberCourseIds();

        $courses = Course::query()
            ->where(fn ($q) => $q->where('status', CourseStatus::Published->value)->orWhereIn('id', $courseIds))
            ->where(fn ($q) => $q->where('title', 'ilike', $term)->orWhere('code', 'ilike', $term))
            ->limit(5)
            ->get(['uuid', 'slug', 'code', 'title', 'theme']);

        $lessons = Lesson::query()
            ->whereIn('course_id', $courseIds)
            ->whereNotNull('published_at')
            ->where('title', 'ilike', $term)
            ->with('course:id,slug,title')
            ->limit(5)
            ->get();

        $assignments = Assignment::query()
            ->whereIn('course_id', $courseIds)
            ->visible()
            ->where('title', 'ilike', $term)
            ->with('course:id,slug,title')
            ->limit(5)
            ->get();

        $videos = Video::query()
            ->published()
            ->where('title', 'ilike', $term)
            ->limit(5)
            ->get(['uuid', 'title', 'category']);

        return response()->json(['data' => [
            'courses' => $courses->map(fn (Course $c) => ['id' => $c->uuid, 'slug' => $c->slug, 'code' => $c->code, 'title' => $c->title, 'theme' => $c->theme->value]),
            'lessons' => $lessons->map(fn (Lesson $l) => ['id' => $l->uuid, 'title' => $l->title, 'type' => $l->type->value, 'course' => $l->course->title, 'course_slug' => $l->course->slug]),
            'assignments' => $assignments->map(fn (Assignment $a) => ['id' => $a->uuid, 'title' => $a->title, 'kind' => $a->kind->value, 'course' => $a->course->title]),
            'videos' => $videos->map(fn (Video $v) => ['id' => $v->uuid, 'title' => $v->title, 'category' => $v->category]),
        ]]);
    }
}
