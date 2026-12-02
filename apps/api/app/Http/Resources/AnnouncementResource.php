<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Announcement;
use Illuminate\Http\Request;

/** @mixin Announcement */
class AnnouncementResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->uuid,
            'title' => $this->title,
            'body' => $this->body,
            'pinned' => $this->pinned,
            'published_at' => $this->ts($this->published_at),
            'author' => $this->whenLoaded('author', fn () => $this->author?->name),
        ];
    }
}
