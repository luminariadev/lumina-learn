<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Submission;
use Illuminate\Http\Request;

/** @mixin Submission */
class SubmissionResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        $hasFile = $this->file_path !== null;

        return [
            'id' => $this->uuid,
            'status' => $this->status->value,
            'body' => $this->body,
            'original_name' => $this->original_name,
            'has_file' => $hasFile,
            'download_url' => $hasFile ? '/api/v1/submissions/'.$this->uuid.'/download' : null,
            'submitted_at' => $this->ts($this->submitted_at),
            'score' => $this->score === null ? null : (float) $this->score,
            'feedback' => $this->feedback,
            'graded_at' => $this->ts($this->graded_at),
            'user' => UserResource::make($this->whenLoaded('user')),
            'assignment' => $this->whenLoaded('assignment', fn () => [
                'id' => $this->assignment->uuid,
                'title' => $this->assignment->title,
                'max_score' => $this->assignment->max_score,
                'course_slug' => $this->assignment->relationLoaded('course') ? $this->assignment->course?->slug : null,
                'course_title' => $this->assignment->relationLoaded('course') ? $this->assignment->course?->title : null,
            ]),
        ];
    }
}
