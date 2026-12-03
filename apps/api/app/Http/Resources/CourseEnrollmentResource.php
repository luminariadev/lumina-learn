<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\CourseEnrollment;
use Illuminate\Http\Request;

/** @mixin CourseEnrollment */
class CourseEnrollmentResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'progress_percent' => $this->progress_percent,
            'enrolled_at' => $this->ts($this->enrolled_at),
            'completed_at' => $this->ts($this->completed_at),
            'user' => UserResource::make($this->whenLoaded('user')),
        ];
    }
}
