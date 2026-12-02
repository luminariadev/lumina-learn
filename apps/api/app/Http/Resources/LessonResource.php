<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\LessonType;
use App\Models\Lesson;
use Illuminate\Http\Request;

/**
 * meeting_url is never listed; it is only returned by POST /lessons/{lesson}/join inside the join window.
 *
 * @mixin Lesson
 */
class LessonResource extends ApiResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $progress = $this->relationLoaded('progress') ? $this->progress->firstWhere('user_id', $viewer?->id) : null;

        return [
            'id' => $this->uuid,
            'title' => $this->title,
            'description' => $this->description,
            'type' => $this->type->value,
            'status' => $this->status->value,
            'scheduled_at' => $this->ts($this->scheduled_at),
            'ends_at' => $this->ts($this->endsAt()),
            'join_opens_at' => $this->when($this->type === LessonType::Live, fn () => $this->ts($this->joinOpensAt())),
            'is_joinable' => $this->when($this->type === LessonType::Live, fn () => $this->isJoinableAt(now())),
            'duration_minutes' => $this->duration_minutes,
            'video_url' => $this->when($this->type !== LessonType::Live, $this->video_url),
            'thumbnail_url' => $this->thumbnail_url,
            'position' => $this->position,
            'module_id' => $this->module_id,
            'published_at' => $this->ts($this->published_at),
            'course' => $this->whenLoaded('course', fn () => [
                'id' => $this->course->uuid,
                'slug' => $this->course->slug,
                'title' => $this->course->title,
                'theme' => $this->course->theme->value,
                'instructor' => $this->course->relationLoaded('instructor') ? $this->course->instructor->name : null,
                'members_count' => $this->course->enrollments_count ?? null,
            ]),
            'materials_count' => $this->whenCounted('materials'),
            'materials' => MaterialResource::collection($this->whenLoaded('materials')),
            'attended' => $this->when($this->relationLoaded('attendances'), fn () => $this->attendances->contains('user_id', $viewer?->id)),
            'my_progress' => $this->when($this->relationLoaded('progress'), fn () => $progress === null ? null : [
                'watched_seconds' => $progress->watched_seconds,
                'completed_at' => $this->ts($progress->completed_at),
            ]),
        ];
    }
}
