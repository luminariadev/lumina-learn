<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\CourseModule;
use Illuminate\Http\Request;

/** @mixin CourseModule */
class ModuleResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'position' => $this->position,
            'lessons' => LessonResource::collection($this->whenLoaded('lessons')),
        ];
    }
}
