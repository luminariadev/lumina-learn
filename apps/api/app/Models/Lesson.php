<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\LessonStatus;
use App\Enums\LessonType;
use App\Models\Concerns\HasPublicUuid;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\LessonFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lesson extends Model
{
    /** @use HasFactory<LessonFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'course_id', 'module_id', 'title', 'description', 'type', 'scheduled_at', 'duration_minutes',
        'meeting_url', 'video_url', 'thumbnail_url', 'status', 'position', 'published_at',
    ];

    protected $attributes = [
        'status' => 'scheduled',
        'duration_minutes' => 60,
        'position' => 0,
    ];

    protected function casts(): array
    {
        return [
            'type' => LessonType::class,
            'status' => LessonStatus::class,
            'scheduled_at' => 'immutable_datetime',
            'published_at' => 'immutable_datetime',
            'duration_minutes' => 'integer',
            'position' => 'integer',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function module(): BelongsTo
    {
        return $this->belongsTo(CourseModule::class, 'module_id');
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(LessonAttendance::class);
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LessonProgress::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(Material::class);
    }

    public function endsAt(): ?CarbonImmutable
    {
        return $this->scheduled_at?->addMinutes($this->duration_minutes);
    }

    public function joinOpensAt(): ?CarbonImmutable
    {
        return $this->scheduled_at?->subMinutes((int) config('lumina.live_join_window_minutes', 15));
    }

    /**
     * Live lessons can be joined from the window opening until the scheduled end.
     */
    public function isJoinableAt(CarbonInterface $now): bool
    {
        if ($this->type !== LessonType::Live || $this->status === LessonStatus::Cancelled || $this->scheduled_at === null) {
            return false;
        }

        return $now->greaterThanOrEqualTo($this->joinOpensAt()) && $now->lessThanOrEqualTo($this->endsAt());
    }
}
