<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Course;
use Illuminate\Http\Request;

/** @mixin Course */
class CourseResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $myEnrollment = $this->relationLoaded('enrollments')
            ? $this->enrollments->firstWhere('user_id', $viewer?->id)
            : null;
        $pendingRequest = $this->relationLoaded('enrollmentRequests')
            ? $this->enrollmentRequests->first()
            : null;

        return [
            'id' => $this->uuid,
            'slug' => $this->slug,
            'code' => $this->code,
            'title' => $this->title,
            'unit_label' => $this->unit_label,
            'description' => $this->description,
            'category' => $this->category,
            'level' => $this->level->value,
            'theme' => $this->theme->value,
            'cover_url' => $this->cover_url,
            'price_cents' => $this->price_cents,
            'enrollment_mode' => $this->enrollment_mode->value,
            'status' => $this->status->value,
            'starts_on' => $this->starts_on?->toDateString(),
            'ends_on' => $this->ends_on?->toDateString(),
            'instructor' => UserResource::make($this->whenLoaded('instructor')),
            'members_count' => $this->whenCounted('enrollments'),
            'lessons_count' => $this->whenCounted('lessons'),
            'assignments_count' => $this->whenCounted('assignments'),
            'modules' => ModuleResource::collection($this->whenLoaded('modules')),
            'is_enrolled' => $this->when($this->relationLoaded('enrollments'), fn () => $myEnrollment !== null && $myEnrollment->status->value !== 'dropped'),
            'progress_percent' => $this->when($this->relationLoaded('enrollments'), fn () => $myEnrollment?->progress_percent),
            'pending_request' => $this->when($this->relationLoaded('enrollmentRequests'), fn () => $pendingRequest !== null),
            'can_manage' => $viewer !== null && ($viewer->isAdmin() || $this->instructor_id === $viewer->id),
            'created_at' => $this->ts($this->created_at),
        ];
    }
}
