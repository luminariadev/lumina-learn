<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AssignmentKind;
use App\Enums\AssignmentPriority;
use App\Enums\AssignmentSource;
use App\Enums\AssignmentStatus;
use App\Models\Concerns\HasPublicUuid;
use Carbon\CarbonInterface;
use Database\Factories\AssignmentFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Assignment extends Model
{
    /** @use HasFactory<AssignmentFactory> */
    use HasFactory, HasPublicUuid;

    protected $fillable = [
        'course_id', 'lesson_id', 'title', 'kind', 'priority', 'summary', 'instructions', 'due_at',
        'estimated_hours', 'max_score', 'allow_late', 'subtasks', 'deliverables', 'status', 'source',
        'extractor', 'syllabus_import_id', 'created_by', 'published_at',
    ];

    protected $attributes = [
        'kind' => 'assignment',
        'priority' => 'medium',
        'estimated_hours' => 2,
        'max_score' => 100,
        'allow_late' => true,
        'status' => 'draft',
        'source' => 'manual',
        'extractor' => 'manual',
        'subtasks' => '[]',
        'deliverables' => '[]',
    ];

    protected function casts(): array
    {
        return [
            'kind' => AssignmentKind::class,
            'priority' => AssignmentPriority::class,
            'status' => AssignmentStatus::class,
            'source' => AssignmentSource::class,
            'due_at' => 'immutable_datetime',
            'published_at' => 'immutable_datetime',
            'estimated_hours' => 'integer',
            'max_score' => 'integer',
            'allow_late' => 'boolean',
            'subtasks' => 'array',
            'deliverables' => 'array',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function syllabusImport(): BelongsTo
    {
        return $this->belongsTo(SyllabusImport::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    /**
     * Submission of the user given to `withMySubmission()`.
     */
    public function mySubmission(): HasOne
    {
        return $this->hasOne(Submission::class);
    }

    /**
     * @param  Builder<Assignment>  $query
     */
    public function scopeVisible(Builder $query): void
    {
        $query->whereIn('status', [AssignmentStatus::Published->value, AssignmentStatus::Closed->value]);
    }

    /**
     * @param  Builder<Assignment>  $query
     */
    public function scopeWithMySubmission(Builder $query, User $user): void
    {
        $query->with(['mySubmission' => fn ($q) => $q->where('user_id', $user->id)]);
    }

    public function isOverdueAt(CarbonInterface $now): bool
    {
        return $this->due_at !== null && $now->greaterThan($this->due_at);
    }

    public function acceptsSubmissionsAt(CarbonInterface $now): bool
    {
        if ($this->status !== AssignmentStatus::Published) {
            return false;
        }

        return $this->allow_late || ! $this->isOverdueAt($now);
    }
}
