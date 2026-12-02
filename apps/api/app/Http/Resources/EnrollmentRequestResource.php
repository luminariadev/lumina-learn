<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\EnrollmentRequest;
use Illuminate\Http\Request;

/** @mixin EnrollmentRequest */
class EnrollmentRequestResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'package' => $this->package->value,
            'note' => $this->note,
            'status' => $this->status->value,
            'created_at' => $this->ts($this->created_at),
            'decided_at' => $this->ts($this->decided_at),
            'course' => $this->whenLoaded('course', fn () => [
                'id' => $this->course->uuid,
                'slug' => $this->course->slug,
                'title' => $this->course->title,
            ]),
            'user' => UserResource::make($this->whenLoaded('user')),
        ];
    }
}
