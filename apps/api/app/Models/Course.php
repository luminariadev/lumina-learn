<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CourseLevel;
use App\Enums\CourseStatus;
use App\Enums\CourseTheme;
use App\Enums\EnrollmentMode;
use App\Enums\EnrollmentStatus;
use App\Models\Concerns\HasPublicUuid;
use Database\Factories\CourseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Course extends Model
{
    /** @use HasFactory<CourseFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'code', 'slug', 'title', 'unit_label', 'description', 'category', 'level', 'theme',
        'cover_url', 'instructor_id', 'price_cents', 'enrollment_mode', 'status', 'starts_on', 'ends_on',
    ];

    /** Mirrors the column defaults so freshly created models serialize correctly. */
    protected $attributes = [
        'level' => 'beginner',
        'theme' => 'indigo',
        'price_cents' => 0,
        'enrollment_mode' => 'request',
        'status' => 'draft',
    ];

    protected function casts(): array
    {
        return [
            'level' => CourseLevel::class,
            'theme' => CourseTheme::class,
            'status' => CourseStatus::class,
            'enrollment_mode' => EnrollmentMode::class,
            'price_cents' => 'integer',
            'starts_on' => 'immutable_date',
            'ends_on' => 'immutable_date',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function instructor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'instructor_id');
    }

    public function modules(): HasMany
    {
        return $this->hasMany(CourseModule::class)->orderBy('position');
    }

    public function lessons(): HasMany
    {
        return $this->hasMany(Lesson::class);
    }

    public function materials(): HasMany
    {
        return $this->hasMany(Material::class);
    }

    public function videos(): HasMany
    {
        return $this->hasMany(Video::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(Assignment::class);
    }

    public function announcements(): HasMany
    {
        return $this->hasMany(Announcement::class);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(CourseEnrollment::class);
    }

    public function enrollmentRequests(): HasMany
    {
        return $this->hasMany(EnrollmentRequest::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'course_enrollments')
            ->withPivot(['status', 'progress_percent', 'enrolled_at'])
            ->withTimestamps();
    }

    /**
     * @param  Builder<Course>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->where('status', CourseStatus::Published->value);
    }

    /**
     * Courses a user teaches or is actively enrolled in.
     *
     * @param  Builder<Course>  $query
     */
    public function scopeForMember(Builder $query, User $user): void
    {
        $query->where(function (Builder $q) use ($user): void {
            $q->where('instructor_id', $user->id)
                ->orWhereHas('enrollments', fn (Builder $e) => $e
                    ->where('user_id', $user->id)
                    ->where('status', '!=', EnrollmentStatus::Dropped->value));
        });
    }

    public function isFree(): bool
    {
        return $this->price_cents === 0;
    }

    public function isTaughtBy(User $user): bool
    {
        return $this->instructor_id === $user->id;
    }

    public function hasActiveStudent(User $user): bool
    {
        return $this->enrollments()
            ->where('user_id', $user->id)
            ->where('status', '!=', EnrollmentStatus::Dropped->value)
            ->exists();
    }
}
