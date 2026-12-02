<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\AssignmentStatus;
use App\Models\Assignment;
use Illuminate\Http\Request;

/** @mixin Assignment */
class AssignmentResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        $mine = $this->relationLoaded('mySubmission') ? $this->mySubmission : null;

        return [
            'id' => $this->uuid,
            'title' => $this->title,
            'kind' => $this->kind->value,
            'kind_label' => $this->kind->label(),
            'priority' => $this->priority->value,
            'summary' => $this->summary,
            'instructions' => $this->instructions,
            'due_at' => $this->ts($this->due_at),
            'is_overdue' => $this->isOverdueAt(now()),
            'estimated_hours' => $this->estimated_hours,
            'max_score' => $this->max_score,
            'allow_late' => $this->allow_late,
            'subtasks' => array_values($this->subtasks ?? []),
            'deliverables' => array_values($this->deliverables ?? []),
            'status' => $this->status->value,
            'source' => $this->source->value,
            'extractor' => $this->extractor,
            'published_at' => $this->ts($this->published_at),
            'created_at' => $this->ts($this->created_at),
            'course' => $this->whenLoaded('course', fn () => [
                'id' => $this->course->uuid,
                'slug' => $this->course->slug,
                'code' => $this->course->code,
                'title' => $this->course->title,
                'theme' => $this->course->theme->value,
            ]),
            'submissions_count' => $this->whenCounted('submissions'),
            'my_submission' => $this->when($this->relationLoaded('mySubmission'), fn () => $mine === null ? null : SubmissionResource::make($mine)),
            // Status academic-agent will show for this student (PRD 5.1).
            'agent_status' => $this->when($this->relationLoaded('mySubmission'), fn () => match (true) {
                $this->status === AssignmentStatus::Closed => 'ARCHIVED',
                $mine === null => 'PENDING',
                default => $mine->status->agentStatus(),
            }),
        ];
    }
}
