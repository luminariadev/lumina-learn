<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\SyllabusImport;
use Illuminate\Http\Request;

/** @mixin SyllabusImport */
class SyllabusImportResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'original_name' => $this->original_name,
            'mime' => $this->mime,
            'size_bytes' => $this->size_bytes,
            'content_hash' => $this->content_hash,
            'status' => $this->status->value,
            'extraction' => $this->extraction,
            'document' => $this->document_meta,
            'error' => $this->error,
            'attempts' => $this->attempts,
            'processed_at' => $this->ts($this->processed_at),
            'created_at' => $this->ts($this->created_at),
            'course' => $this->whenLoaded('course', fn () => [
                'id' => $this->course->uuid,
                'slug' => $this->course->slug,
                'title' => $this->course->title,
            ]),
            'assignment_id' => $this->whenLoaded('assignment', fn () => $this->assignment?->uuid),
        ];
    }
}
