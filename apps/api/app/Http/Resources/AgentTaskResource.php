<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\AgentTask;
use Illuminate\Http\Request;

/** @mixin AgentTask */
class AgentTaskResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'external_id' => $this->external_id,
            'origin' => $this->origin,
            'title' => $this->title,
            'course' => $this->course,
            'kind' => $this->kind,
            'priority' => $this->priority,
            'status' => $this->status,
            'deadline_raw' => $this->deadline_raw,
            'deadline_utc' => $this->ts($this->deadline_utc),
            'summary' => $this->summary,
            'subtasks' => $this->subtasks ?? [],
            'subtasks_done' => $this->subtasks_done ?? [],
            'deliverables' => $this->deliverables ?? [],
            'google_calendar_url' => $this->google_calendar_url,
            'extractor' => $this->extractor,
            'received_at' => $this->ts($this->received_at),
            'assignment_id' => $this->whenLoaded('assignment', fn () => $this->assignment?->uuid),
        ];
    }
}
