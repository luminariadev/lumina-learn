<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Material;
use Illuminate\Http\Request;

/** @mixin Material */
class MaterialResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'title' => $this->title,
            'original_name' => $this->original_name,
            'mime' => $this->mime,
            'size_bytes' => $this->size_bytes,
            'download_count' => $this->download_count,
            'lesson_id' => $this->whenLoaded('lesson', fn () => $this->lesson?->uuid),
            'download_url' => '/api/v1/materials/'.$this->uuid.'/download',
            'created_at' => $this->ts($this->created_at),
        ];
    }
}
