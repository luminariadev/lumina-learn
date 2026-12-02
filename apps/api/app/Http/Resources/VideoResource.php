<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Video;
use Illuminate\Http\Request;

/** @mixin Video */
class VideoResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'title' => $this->title,
            'description' => $this->description,
            'category' => $this->category,
            'duration_seconds' => $this->duration_seconds,
            'video_url' => $this->video_url,
            'thumbnail_url' => $this->thumbnail_url,
            'published_at' => $this->ts($this->published_at),
            'course' => $this->whenLoaded('course', fn () => $this->course === null ? null : [
                'id' => $this->course->uuid,
                'slug' => $this->course->slug,
                'title' => $this->course->title,
                'theme' => $this->course->theme->value,
            ]),
        ];
    }
}
